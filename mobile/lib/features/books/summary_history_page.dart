import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// «سجل الملخصات»: every summary the student created, saved automatically by the Edge Function in `book_summaries` (RLS: own rows only).
/// The list comes from `rpc('list_my_summaries')` (migration 0009: book, subject, chapter, extract, dates; Arabic-normalised search). Opening one reads the stored
/// row by id — no model call — and deleting removes only the student's own row. Because the rows belong to the account, they survive sign-out / sign-in.
/// NOTE: written without a Flutter SDK available; it has not been compiled or run.
SupabaseClient get _c => Supabase.instance.client;

class _Row {
  _Row(this.id, this.bookTitle, this.subjectName, this.chapterTitle, this.snippet, this.createdAt, this.updatedAt, {this.title = '', this.pageFrom, this.pageTo});
  final String id, bookTitle, subjectName, chapterTitle, snippet, title;
  final int? pageFrom, pageTo;
  final DateTime createdAt, updatedAt;
  factory _Row.from(Map<String, dynamic> r) => _Row(
    '${r['id']}', '${r['book_title'] ?? ''}', '${r['subject_name'] ?? ''}', '${r['chapter_title'] ?? ''}', '${r['snippet'] ?? ''}',
    DateTime.tryParse('${r['created_at']}')?.toLocal() ?? DateTime.now(), DateTime.tryParse('${r['updated_at']}')?.toLocal() ?? DateTime.now(),
    title: '${r['title'] ?? ''}', pageFrom: r['page_from'] as int?, pageTo: r['page_to'] as int?);
}

String _date(DateTime d) => '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')}';
String _chapter(String t) => t.replaceFirst(RegExp(r'^\d+\.\s*'), '');

class SummaryHistoryPage extends StatefulWidget {
  const SummaryHistoryPage({super.key});
  @override
  State<SummaryHistoryPage> createState() => _SummaryHistoryPageState();
}

class _SummaryHistoryPageState extends State<SummaryHistoryPage> {
  List<_Row>? rows;
  int total = 0; // number of all saved summaries (rows.length is the search result)
  String q = '';
  String? error;
  String? confirming;
  Timer? _t;
  int _seq = 0; // only the latest request may draw (fast typing)

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final my = ++_seq;
    setState(() => error = null);
    try {
      final res = await _c.rpc('list_my_summaries', params: {'q': q.trim().isEmpty ? null : q.trim(), 'lim': 200});
      final list = [for (final r in res as List) _Row.from((r as Map).cast<String, dynamic>())];
      var all = total;
      if (q.trim().isEmpty) {
        all = list.length;
      } else if (total == 0) {
        final r2 = await _c.rpc('list_my_summaries', params: {'q': null, 'lim': 200});
        all = (r2 as List).length;
      }
      if (!mounted || my != _seq) return;
      setState(() { rows = list; total = all; });
    } catch (_) {
      if (mounted && my == _seq) setState(() => error = 'تعذّر تحميل سجل الملخصات. تحقق من الإنترنت.');
    }
  }

  void _onQuery(String v) {
    q = v;
    confirming = null;
    _t?.cancel();
    _t = Timer(const Duration(milliseconds: 300), _load);
  }

  Future<void> _delete(String id) async {
    try {
      // RLS lets a student delete only their own rows; `select()` returns what was really removed so a silent no-op is never reported as success.
      final gone = await _c.from('book_summaries').delete().eq('id', id).select('id');
      if ((gone as List).isEmpty) throw StateError('not_deleted');
      if (!mounted) return;
      setState(() { rows = rows?.where((r) => r.id != id).toList(); total = total > 0 ? total - 1 : 0; confirming = null; });
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('حُذف الملخص')));
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('تعذّر حذف الملخص الآن.')));
    }
  }

  Widget _card(_Row r) {
    final conf = confirming == r.id;
    final upd = r.updatedAt.difference(r.createdAt).inMinutes.abs() > 1;
    return Card(child: Column(children: [
      ListTile(
        leading: const Icon(Icons.menu_book),
        title: Text(_chapter(r.title.isNotEmpty ? r.title : r.chapterTitle).isEmpty ? 'ملخص' : _chapter(r.title.isNotEmpty ? r.title : r.chapterTitle), style: const TextStyle(fontWeight: FontWeight.w800)),
        subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(r.bookTitle + (r.subjectName.isNotEmpty && r.subjectName != r.bookTitle ? ' · ${r.subjectName}' : '') + (r.pageFrom != null ? ' · ص ${r.pageFrom}${r.pageTo != r.pageFrom ? '–${r.pageTo}' : ''}' : ''), style: const TextStyle(fontSize: 12)),
          Text('أُنشئ ${_date(r.createdAt)}${upd ? ' · حُدّث ${_date(r.updatedAt)}' : ''}', style: const TextStyle(fontSize: 11)),
          if (r.snippet.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(r.snippet, maxLines: 2, overflow: TextOverflow.ellipsis)),
        ]),
        isThreeLine: true,
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => SavedSummaryPage(id: r.id))),
      ),
      Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 8), child: conf
        ? Row(children: [
            const Expanded(child: Text('حذف هذا الملخص نهائياً؟')),
            TextButton(onPressed: () => setState(() => confirming = null), child: const Text('إلغاء')),
            FilledButton(style: FilledButton.styleFrom(backgroundColor: Theme.of(context).colorScheme.error), onPressed: () => _delete(r.id), child: const Text('نعم، احذف')),
          ])
        : Align(alignment: AlignmentDirectional.centerEnd, child: TextButton.icon(onPressed: () => setState(() => confirming = r.id), icon: const Icon(Icons.delete_outline), label: const Text('حذف')))),
    ]));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('سجل الملخصات')),
    body: Column(children: [
      Padding(padding: const EdgeInsets.fromLTRB(16, 12, 16, 4), child: TextField(
        onChanged: _onQuery,
        textInputAction: TextInputAction.search,
        decoration: InputDecoration(
          prefixIcon: const Icon(Icons.search), hintText: 'ابحث في الملخصات (الكتاب، الفصل، أي كلمة)…', border: const OutlineInputBorder(),
          helperText: rows == null || total == 0 ? null : (q.trim().isEmpty ? '$total ملخص محفوظ' : '${rows!.length} من $total'),
        ),
      )),
      Expanded(child: error != null
          ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(error!), const SizedBox(height: 8), FilledButton(onPressed: _load, child: const Text('إعادة المحاولة'))]))
          : rows == null
              ? const Center(child: CircularProgressIndicator())
              : rows!.isEmpty
                  ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(total == 0 ? 'لا توجد ملخصات محفوظة بعد.\nاختر «تلخيص» من صفحة الكتب لإنشاء أول ملخص، وسيظهر هنا تلقائياً.' : 'لا نتائج لـ «$q». جرّب كلمة أخرى.', textAlign: TextAlign.center)))
                  : ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 24), children: [for (final r in rows!) _card(r)])),
    ]),
  );
}

/// Opens one stored summary by id: a plain table read (RLS), so nothing is processed again.
class SavedSummaryPage extends StatefulWidget {
  const SavedSummaryPage({super.key, required this.id});
  final String id;
  @override
  State<SavedSummaryPage> createState() => _SavedSummaryPageState();
}

class _SavedSummaryPageState extends State<SavedSummaryPage> {
  Map<String, dynamic>? row;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { error = null; row = null; });
    try {
      final r = await _c.from('book_summaries').select('body,chapter_title,title,page_from,page_to,book_title,subject_name,created_at,updated_at').eq('id', widget.id).maybeSingle();
      if (!mounted) return;
      if (r == null) { setState(() => error = 'هذا الملخص لم يعد موجوداً.'); return; }
      setState(() => row = r);
    } catch (_) {
      if (mounted) setState(() => error = 'تعذّر فتح الملخص. تحقق من الإنترنت.');
    }
  }

  List<Widget> _sections(String text) {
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

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('ملخص محفوظ')),
    body: error != null
        ? Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(error!), const SizedBox(height: 8), FilledButton(onPressed: _load, child: const Text('إعادة المحاولة'))]))
        : row == null
            ? const Center(child: CircularProgressIndicator())
            : ListView(padding: const EdgeInsets.all(16), children: [
                Text('${row!['book_title'] ?? ''}', style: const TextStyle(fontSize: 12)),
                Text(_chapter('${(row!['title'] ?? '').toString().isNotEmpty ? row!['title'] : row!['chapter_title'] ?? ''}'), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                if (row!['page_from'] != null) Text('ص ${row!['page_from']}–${row!['page_to']}${'${row!['chapter_title'] ?? ''}'.isNotEmpty ? ' · من فصل: ${_chapter('${row!['chapter_title']}')}' : ''}', style: const TextStyle(fontSize: 12)),
                Text('أُنشئ ${_date(DateTime.tryParse('${row!['created_at']}')?.toLocal() ?? DateTime.now())}', style: const TextStyle(fontSize: 11)),
                const SizedBox(height: 10),
                ..._sections('${row!['body'] ?? ''}'),
              ]),
  );
}
