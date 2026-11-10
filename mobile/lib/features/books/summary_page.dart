import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../data/assistant_client.dart';

/// «تلخيص»: book → chapter → structured summary. The Edge Function (`mode: "summarize"`) reads EVERY page of the chapter from the student's
/// stage book (map → reduce), streams the answer, and stores it per student (`book_summaries`, RLS) so reopening needs no new model call.
/// NOTE: written without a Flutter SDK available; it has not been compiled or run.
SupabaseClient get _c => Supabase.instance.client;

class SummaryBook {
  SummaryBook(this.id, this.subjectId, this.title);
  final String id;
  final String subjectId;
  final String title;
}

class _Chapter {
  _Chapter(this.index, this.title, this.pageStart);
  final int index;
  final String title;
  final int pageStart;
}

/// Step 1 + 2: choose the book (only the stage's books are readable by RLS), then the chapter.
class SummaryPickerPage extends StatefulWidget {
  const SummaryPickerPage({super.key, required this.books});
  final List<SummaryBook> books;
  @override
  State<SummaryPickerPage> createState() => _SummaryPickerPageState();
}

class _SummaryPickerPageState extends State<SummaryPickerPage> {
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('تلخيص الفصول')),
    body: ListView(padding: const EdgeInsets.all(16), children: [
      const Text('الخطوة ١ من ٣ — اختر المادة', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
      const SizedBox(height: 4),
      const Text('يقرأ المساعد الفصل كاملاً من كتاب مرحلتك ثم يلخّصه بأقسام واضحة وأرقام صفحات.'),
      const SizedBox(height: 12),
      for (final b in widget.books)
        Card(child: ListTile(
          leading: const Icon(Icons.menu_book),
          title: Text(b.title),
          trailing: const Icon(Icons.chevron_left),
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => SummaryChaptersPage(book: b))),
        )),
    ]),
  );
}

class SummaryChaptersPage extends StatefulWidget {
  const SummaryChaptersPage({super.key, required this.book});
  final SummaryBook book;
  @override
  State<SummaryChaptersPage> createState() => _SummaryChaptersPageState();
}

class _SummaryChaptersPageState extends State<SummaryChaptersPage> {
  List<_Chapter>? chapters;
  Set<int> saved = {};
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { error = null; chapters = null; });
    try {
      // Same ordering the server uses: level-1 outline rows by sort_order → chapter_index = position in this list.
      final ol = await _c.from('book_outline').select('level,title,page_start').eq('book_id', widget.book.id).eq('level', 1).order('sort_order');
      var i = 0;
      final chs = [for (final r in ol as List) _Chapter(i++, '${r['title']}', (r['page_start'] as int?) ?? 0)];
      // only CHAPTER summaries mark a chapter as saved (a page-range summary has its own scope 'pg:a-b', migration 0010)
      final sv = await _c.from('book_summaries').select('scope_key').eq('book_id', widget.book.id).like('scope_key', 'ch:%');
      if (!mounted) return;
      setState(() { chapters = chs.isEmpty ? [_Chapter(0, 'الكتاب كاملاً', 0)] : chs; saved = {for (final r in sv as List) int.tryParse('${r['scope_key']}'.substring(3)) ?? -1}; });
    } catch (_) {
      if (mounted) setState(() => error = 'تعذّر تحميل فصول الكتاب. تحقق من الإنترنت.');
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.book.title)),
    body: error != null
        ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(error!), const SizedBox(height: 8), FilledButton(onPressed: _load, child: const Text('إعادة المحاولة'))]))
        : chapters == null
            ? const Center(child: CircularProgressIndicator())
            : ListView(padding: const EdgeInsets.all(16), children: [
                const Text('الخطوة ٢ من ٣ — اختر الفصل أو نطاق صفحات', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                const SizedBox(height: 10),
                _RangeCard(book: widget.book, onDone: _load),
                const SizedBox(height: 10),
                for (final ch in chapters!)
                  Card(child: ListTile(
                    leading: CircleAvatar(child: Text('${ch.index + 1}')),
                    title: Text(ch.title.replaceFirst(RegExp(r'^\d+\.\s*'), '')),
                    subtitle: ch.pageStart > 0 ? Text('من ص ${ch.pageStart}') : null,
                    trailing: saved.contains(ch.index) ? const Chip(label: Text('ملخص محفوظ')) : const Icon(Icons.chevron_left),
                    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => SummaryViewPage(book: widget.book, chapter: ch.index, title: ch.title))).then((_) => _load()),
                  )),
              ]),
  );
}

/// Step 3: the summary. Saved → shown at once; otherwise generated with a progress line and live text; «إعادة التوليد» regenerates.
class SummaryViewPage extends StatefulWidget {
  const SummaryViewPage({super.key, required this.book, required this.chapter, required this.title, this.pageFrom, this.pageTo, this.pageRequest});
  final SummaryBook book;
  final int chapter; // -1 for a page range
  final String title;
  /// a manual page range (printed pages) — or the student's own words («لخص الصفحات من 7 إلى 12»), understood by the server (pagerange.js)
  final int? pageFrom, pageTo;
  final String? pageRequest;
  @override
  State<SummaryViewPage> createState() => _SummaryViewPageState();
}

class _SummaryViewPageState extends State<SummaryViewPage> {
  String text = '';
  bool busy = false;
  String? error;
  String phase = 'read'; // read | map→«تحليل المحتوى» | write→«إنشاء الملخص» | save→«حفظ الملخص»
  String detail = '';
  int pct = 0; // real percentage: starts at 0, only moves forward, 100 only after the save event
  bool determinate = false;
  bool single = false;
  Timer? _watch;
  DateTime _lastEvent = DateTime.now();
  static const _stages = [('read', 'قراءة الفصل'), ('map', 'تحليل المحتوى'), ('write', 'إنشاء الملخص'), ('save', 'حفظ الملخص')];
  Map<String, dynamic>? meta;
  String? shownTitle;
  StreamSubscription<Map<String, dynamic>>? _sub;

  @override
  void initState() {
    super.initState();
    _run(false);
  }

  @override
  void dispose() {
    _sub?.cancel();
    _watch?.cancel();
    super.dispose();
  }

  Map<String, dynamic>? _resume; // state handed back by the server in a «continue» event (nothing is redone on the next request)
  int _rounds = 0;

  void _run(bool regenerate) {
    _resume = null;
    _rounds = 0;
    setState(() { busy = true; error = null; if (regenerate) text = ''; phase = 'read'; detail = 'جارٍ فتح الفصل'; pct = 0; determinate = true; single = false; });
    _request(regenerate);
  }

  /// One request to the Edge Function. A request is cut by the server after ~70 s with {t:'continue', state}; we then send the next request with that state,
  /// so a long chapter finishes without any restart and the percentage keeps climbing (it never goes back).
  void _request(bool regenerate) {
    _sub?.cancel();
    _watch?.cancel();
    _lastEvent = DateTime.now();
    final started = DateTime.now();
    // Watchdog: never stay stuck. 90 s without any event (progress events arrive several times a second), or 12 minutes in total → a clear failure with a retry button.
    _watch = Timer.periodic(const Duration(seconds: 5), (_) {
      if (!mounted || !busy) return;
      final stalled = DateTime.now().difference(_lastEvent) > const Duration(seconds: 90) || DateTime.now().difference(started) > const Duration(minutes: 12);
      if (stalled) { _sub?.cancel(); _watch?.cancel(); setState(() { busy = false; error = 'استغرق التلخيص وقتاً أطول من المعتاد وتوقّف. اضغط «إعادة المحاولة».'; }); }
    });
    var finished = false;
    var continuing = false;
    _sub = AssistantClient.ask({
      'mode': 'summarize',
      'subject_id': widget.book.subjectId,
      if (widget.chapter >= 0) 'chapter_index': widget.chapter,
      if (widget.pageFrom != null && widget.pageTo != null) ...{'page_from': widget.pageFrom, 'page_to': widget.pageTo},
      if (widget.pageRequest != null && widget.pageFrom == null) 'page_request': widget.pageRequest,
      'regenerate': regenerate && _rounds == 0,
      if (_resume != null) 'state': _resume,
    }).listen((ev) {
      if (!mounted) return;
      switch (ev['t']) {
        case 'progress':
          _lastEvent = DateTime.now();
          if (ev['single'] == true) single = true;
          final ph = '${ev['phase']}';
          final total = ((ev['total'] as num?) ?? 1).toDouble().clamp(1, 1e9), done = ((ev['done'] as num?) ?? 0).toDouble();
          final f = (((ev['frac'] as num?) ?? done).toDouble().clamp(0, total)) / total; // fractional progress inside the current unit (streamed characters)
          final wBase = single ? 6.0 : 66.0; // same mapping as `progressView` in summarize.ts
          double v;
          var d = '';
          switch (ph) {
            case 'read': v = 6; d = ev['label'] == null ? '' : 'الصفحات ${ev['label']}';
            case 'map': v = 6 + 52 * f; d = 'الجزء ${(done + 1) > total ? total.toInt() : done.toInt() + 1} من ${total.toInt()}';
            case 'merge': v = 58 + 8 * f; d = 'دمج الملاحظات';
            case 'write': v = wBase + (94 - wBase) * f; d = 'الجزء ${(done + 1) > total ? total.toInt() : done.toInt() + 1} من ${total.toInt()}';
            default: v = done >= total ? 100 : 96; d = done >= total ? 'اكتمل' : 'جارٍ الحفظ';
          }
          // 100 only comes from the save step; everything before it is capped at 99, and the value never goes backwards
          final target = (ph == 'save' && done >= total) ? 100 : v.round().clamp(0, 99);
          setState(() {
            phase = ph == 'merge' ? 'map' : ph;
            detail = d;
            determinate = true;
            if (target > pct) pct = target;
          });
        case 'text':
          _lastEvent = DateTime.now();
          setState(() { text = '${ev['text'] ?? ''}'; });
        case 'continue':
          _lastEvent = DateTime.now();
          continuing = true;
          _resume = (ev['state'] as Map?)?.cast<String, dynamic>();
          if (++_rounds > 12 || _resume == null) {
            finished = true;
            _watch?.cancel();
            setState(() { error = 'تعذّر إكمال التلخيص (الفصل طويل جداً). أعد المحاولة.'; busy = false; });
          } else {
            Future<void>.microtask(() { if (mounted && busy) _request(regenerate); });
          }
        case 'done':
          finished = true;
          _watch?.cancel();
          // 100 % only now: the server sends «done» after the row was written AND read back. The summary is already in «سجل الملخصات».
          setState(() { text = '${ev['answer'] ?? text}'; meta = (ev['meta'] as Map?)?.cast<String, dynamic>(); if ('${ev['title'] ?? ''}'.isNotEmpty) shownTitle = '${ev['title']}'; phase = 'save'; pct = 100; determinate = true; detail = 'اكتمل وحُفظ في سجل الملخصات'; });
          Future<void>.delayed(const Duration(milliseconds: 600), () { if (mounted) setState(() => busy = false); });
        case 'error':
          finished = true;
          _watch?.cancel();
          setState(() { error = '${ev['answer'] ?? 'تعذّر إكمال التلخيص.'}'; busy = false; });
      }
    }, onDone: () {
      if (continuing) return; // the next request is already on its way
      if (mounted && !finished) setState(() { busy = false; error = 'انقطع الاتصال قبل اكتمال الملخص. أعد المحاولة.'; });
    });
  }

  /// Splits the Markdown on "## heading" lines into collapsible sections.
  List<Widget> _sections() {
    final parts = text.split(RegExp(r'^##\s+', multiLine: true));
    if (parts.length <= 1) return [SelectableText(text, style: const TextStyle(height: 1.8))];
    return [
      for (var i = 1; i < parts.length; i++)
        Card(child: ExpansionTile(
          initiallyExpanded: i <= 3,
          title: Text(parts[i].split('\n').first.trim(), style: const TextStyle(fontWeight: FontWeight.w800)),
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          children: [SelectableText(parts[i].substring(parts[i].indexOf('\n') < 0 ? parts[i].length : parts[i].indexOf('\n') + 1).trim(), style: const TextStyle(height: 1.85))],
        )),
    ];
  }

  /// Real progress: percentage + the four stage labels (the current one highlighted) + a detail line. The bar is indeterminate only while no measurable event exists yet.
  Widget _progressBlock() {
    final cur = _stages.indexWhere((e) => e.$1 == phase);
    final cs = Theme.of(context).colorScheme;
    return Padding(padding: const EdgeInsets.only(bottom: 10), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Text('$pct%', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
        const SizedBox(width: 10),
        Expanded(child: Text(_stages[cur < 0 ? 0 : cur].$2 + (detail.isEmpty ? '' : ' · $detail'), style: const TextStyle(fontSize: 13))),
      ]),
      const SizedBox(height: 6),
      ClipRRect(borderRadius: BorderRadius.circular(6), child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: pct / 100), duration: const Duration(milliseconds: 350), curve: Curves.easeOut,
        builder: (_, v, __) => LinearProgressIndicator(minHeight: 8, value: v),
      )),
      const SizedBox(height: 8),
      Row(children: [for (var i = 0; i < _stages.length; i++) Expanded(child: Text(_stages[i].$2, textAlign: TextAlign.center, style: TextStyle(fontSize: 11, fontWeight: i == cur ? FontWeight.w800 : FontWeight.w400, color: i < cur ? cs.primary : i == cur ? cs.onSurface : cs.onSurface.withOpacity(0.45))))]),
    ]));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.chapter < 0 ? 'ملخص صفحات' : 'ملخص الفصل')),
    body: ListView(padding: const EdgeInsets.all(16), children: [
      Text(widget.book.title, style: const TextStyle(fontSize: 12)),
      Text(shownTitle ?? widget.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
      const SizedBox(height: 10),
      if (busy) ...[_progressBlock()],
      if (error != null) Card(color: Theme.of(context).colorScheme.errorContainer, child: Padding(padding: const EdgeInsets.all(12), child: Text(error!))),
      ..._sections(),
      if (meta != null && !busy) Padding(padding: const EdgeInsets.only(top: 8), child: Text('قرأ المساعد ${meta!['chunks']} أجزاء (${meta!['chars']} حرفاً) من ${meta!['label']}', style: const TextStyle(fontSize: 12))),
      if (meta != null && !busy && ((meta!['warnings'] as List?) ?? []).isNotEmpty) Text((meta!['warnings'] as List).join('\n'), style: const TextStyle(fontSize: 12, color: Colors.orange)),
      const SizedBox(height: 12),
      Row(children: [
        if (busy) Expanded(child: OutlinedButton(onPressed: () { _sub?.cancel(); setState(() { busy = false; error = 'أُوقف التلخيص.'; }); }, child: const Text('إيقاف')))
        else ...[
          Expanded(child: FilledButton(onPressed: () => _run(true), child: Text(error != null ? 'إعادة المحاولة' : 'إعادة التوليد'))),
        ],
      ]),
    ]),
  );
}

/// «لخص الصفحات من 7 إلى 12»: the student writes the request in their own words (typos and Arabic digits are fine — the server's pagerange.js understands it)
/// or types the two page numbers. Each range is saved as its own summary (scope 'pg:from-to').
class _RangeCard extends StatefulWidget {
  const _RangeCard({required this.book, required this.onDone});
  final SummaryBook book;
  final VoidCallback onDone;
  @override
  State<_RangeCard> createState() => _RangeCardState();
}

class _RangeCardState extends State<_RangeCard> {
  final _cmd = TextEditingController(), _from = TextEditingController(), _to = TextEditingController();
  String? msg;

  @override
  void dispose() { _cmd.dispose(); _from.dispose(); _to.dispose(); super.dispose(); }

  static int? _num(String s) => int.tryParse(s.trim().replaceAllMapped(RegExp('[٠-٩]'), (m) => '${m[0]!.codeUnitAt(0) - 0x660}'));

  void _go() {
    final a = _num(_from.text), b = _num(_to.text);
    if (a != null || b != null) {
      var f = a ?? b!, t = b ?? a!;
      if (f > t) { final x = f; f = t; t = x; }
      if (f < 1 || t - f + 1 > 60) { setState(() => msg = 'النطاق غير صالح (من صفحة 1، والحد الأقصى 60 صفحة).'); return; }
      setState(() => msg = null);
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => SummaryViewPage(book: widget.book, chapter: -1, title: f == t ? 'الصفحة $f' : 'الصفحات $f–$t', pageFrom: f, pageTo: t))).then((_) => widget.onDone());
      return;
    }
    final q = _cmd.text.trim();
    if (q.isEmpty) { setState(() => msg = 'اكتب طلبك، مثل: لخص الصفحات من 7 إلى 12، أو أدخل رقمي الصفحتين.'); return; }
    setState(() => msg = null);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => SummaryViewPage(book: widget.book, chapter: -1, title: q, pageRequest: q))).then((_) => widget.onDone());
  }

  @override
  Widget build(BuildContext context) => Card(child: Padding(padding: const EdgeInsets.all(12), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    const Text('اكتب طلبك أو حدّد الصفحات', style: TextStyle(fontWeight: FontWeight.w700)),
    const SizedBox(height: 8),
    TextField(controller: _cmd, textInputAction: TextInputAction.go, onSubmitted: (_) => _go(), decoration: const InputDecoration(hintText: 'مثال: لخص الصفحات من 7 إلى 12', border: OutlineInputBorder())),
    const SizedBox(height: 8),
    Row(children: [
      Expanded(child: TextField(controller: _from, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'من صفحة', border: OutlineInputBorder()))),
      const SizedBox(width: 8),
      Expanded(child: TextField(controller: _to, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'إلى صفحة', border: OutlineInputBorder()))),
      const SizedBox(width: 8),
      FilledButton(onPressed: _go, child: const Text('لخّص')),
    ]),
    if (msg != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(msg!, style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 12))),
  ])));
}
