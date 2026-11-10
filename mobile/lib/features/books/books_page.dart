import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/app_state.dart';
import 'summary_page.dart';
import 'summary_history_page.dart';

/// «الكتب» tab: only the books of the student's stage (Row Level Security on `books` = the grade saved on the student's profile, so a
/// student cannot read another stage's books even by calling the API). Open a book, flip pages, jump to a chapter, search inside it,
/// and the last page read is remembered per book on the device.
/// NOTE: written without a Flutter SDK available; it has not been compiled or run.
SupabaseClient get _c => Supabase.instance.client;

class _Book {
  _Book(this.id, this.title, this.pageCount, this.cover, this.subjectId);
  final String id;
  final String subjectId;
  final String title;
  final int pageCount;
  final String? cover;
}

class _Page {
  _Page(this.no, this.pdfPage, this.imagePath, this.body);
  final int no;
  final int pdfPage;
  final String? imagePath;
  final String body;
}

class _Outline {
  _Outline(this.level, this.title, this.start);
  final int level;
  final String title;
  final int start;
}

class _Progress {
  static Future<int?> get(String bookId) async {
    try { return (await SharedPreferences.getInstance()).getInt('book_pos_$bookId'); } catch (_) { return null; }
  }
  static Future<void> set(String bookId, int pageNo) async {
    try { await (await SharedPreferences.getInstance()).setInt('book_pos_$bookId', pageNo); } catch (_) {}
  }
}

Future<String?> _signed(String? path) async {
  if (path == null || path.isEmpty) return null;
  try { return await _c.storage.from('books').createSignedUrl(path, 3600); } catch (_) { return null; }
}

class BooksTab extends StatefulWidget {
  const BooksTab({super.key});
  @override
  State<BooksTab> createState() => _BooksTabState();
}

class _BooksTabState extends State<BooksTab> {
  late Future<List<_Book>> future = _load();

  Future<List<_Book>> _load() async {
    final rows = await _c.from('books').select('id,title,page_count,cover_path,subject_id').eq('is_active', true).order('title');
    return (rows as List).map((r) => _Book(r['id'] as String, r['title'] as String, (r['page_count'] as int?) ?? 0, r['cover_path'] as String?, '${r['subject_id']}')).toList();
  }

  @override
  Widget build(BuildContext context) {
    if (!AppState.supabaseConfigured || _c.auth.currentUser == null) {
      return const Center(child: Padding(padding: EdgeInsets.all(24), child: Text('سجّل الدخول لعرض كتب مرحلتك الدراسية.', textAlign: TextAlign.center)));
    }
    return FutureBuilder<List<_Book>>(
      future: future,
      builder: (c, s) {
        if (s.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
        if (s.hasError) return Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [const Text('تعذّر تحميل الكتب. تحقق من الإنترنت.'), TextButton(onPressed: () => setState(() => future = _load()), child: const Text('إعادة المحاولة'))])));
        final books = s.data!;
        if (books.isEmpty) return const Center(child: Padding(padding: EdgeInsets.all(24), child: Text('لا توجد كتب لمرحلتك بعد. تأكد من اختيار المرحلة في ملفك الشخصي.', textAlign: TextAlign.center)));
        return ListView(padding: const EdgeInsets.all(16), children: [
          const Text('كتب مرحلتك', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => SummaryPickerPage(books: [for (final b in books) SummaryBook(b.id, b.subjectId, b.title)]))),
            icon: const Icon(Icons.summarize_outlined),
            label: const Text('تلخيص فصل من كتاب'),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SummaryHistoryPage())),
            icon: const Icon(Icons.history),
            label: const Text('سجل الملخصات'),
          ),
          const SizedBox(height: 12),
          for (final b in books) _card(b),
        ]);
      },
    );
  }

  Widget _card(_Book b) => Card(
    margin: const EdgeInsets.only(bottom: 12),
    child: InkWell(
      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => BookReaderPage(bookId: b.id, title: b.title))).then((_) => setState(() {})),
      child: Padding(padding: const EdgeInsets.all(12), child: Row(children: [
        SizedBox(width: 64, height: 90, child: FutureBuilder<String?>(future: _signed(b.cover), builder: (_, s) => s.data == null ? const Icon(Icons.menu_book, size: 36) : ClipRRect(borderRadius: BorderRadius.circular(6), child: Image.network(s.data!, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.menu_book, size: 36))))),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(b.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
          const SizedBox(height: 4),
          Text('${b.pageCount} صفحة', style: const TextStyle(fontSize: 12)),
          const SizedBox(height: 6),
          FutureBuilder<int?>(future: _Progress.get(b.id), builder: (_, s) => Text(s.data == null ? 'ابدأ القراءة ›' : 'تابع من صفحة ${s.data} ›', style: const TextStyle(fontSize: 12, color: Colors.cyanAccent))),
        ])),
      ])),
    ),
  );
}

class BookReaderPage extends StatefulWidget {
  const BookReaderPage({super.key, required this.bookId, required this.title});
  final String bookId;
  final String title;
  @override
  State<BookReaderPage> createState() => _BookReaderPageState();
}

class _BookReaderPageState extends State<BookReaderPage> {
  List<_Outline> outline = [];
  List<int> pageNos = []; // printed page numbers available, ascending
  int index = 0;
  _Page? page;
  String? imageUrl;
  bool loading = true;
  String? error;
  bool textMode = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    try {
      final nos = await _c.from('book_pages').select('page_no').eq('book_id', widget.bookId).order('page_no');
      pageNos = (nos as List).map((r) => r['page_no'] as int).toList();
      final ol = await _c.from('book_outline').select('level,title,page_start').eq('book_id', widget.bookId).order('sort_order');
      outline = (ol as List).map((r) => _Outline(r['level'] as int, r['title'] as String, r['page_start'] as int)).toList();
      final last = await _Progress.get(widget.bookId);
      final i = last == null ? 0 : pageNos.indexOf(last);
      await _show(i < 0 ? 0 : i);
    } catch (_) {
      error = 'تعذّر فتح الكتاب. تحقق من الإنترنت.';
    }
    if (mounted) setState(() => loading = false);
  }

  Future<void> _show(int i) async {
    if (pageNos.isEmpty) return;
    i = i.clamp(0, pageNos.length - 1);
    final r = await _c.from('book_pages').select('page_no,pdf_page,image_path,body').eq('book_id', widget.bookId).eq('page_no', pageNos[i]).single();
    final p = _Page(r['page_no'] as int, r['pdf_page'] as int, r['image_path'] as String?, (r['body'] as String?) ?? '');
    final url = await _signed(p.imagePath);
    if (!mounted) return;
    setState(() { index = i; page = p; imageUrl = url; });
    await _Progress.set(widget.bookId, p.no);
  }

  void _go(int pageNo) {
    final i = pageNos.indexOf(pageNo);
    if (i >= 0) _show(i);
  }

  Future<void> _search() async {
    final q = TextEditingController();
    List<Map<String, dynamic>> hits = [];
    bool busy = false;
    await showModalBottomSheet(context: context, isScrollControlled: true, builder: (ctx) => StatefulBuilder(builder: (ctx, set) => Padding(
      padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
      child: SizedBox(height: MediaQuery.of(ctx).size.height * 0.6, child: Column(children: [
        TextField(controller: q, autofocus: true, textInputAction: TextInputAction.search, decoration: const InputDecoration(hintText: 'ابحث في هذا الكتاب', prefixIcon: Icon(Icons.search)), onSubmitted: (v) async {
          if (v.trim().isEmpty) return;
          set(() => busy = true);
          try {
            final r = await _c.rpc('search_book', params: {'p_book': widget.bookId, 'p_query': v.trim(), 'p_limit': 30});
            hits = (r as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
          } catch (_) { hits = []; }
          set(() => busy = false);
        }),
        if (busy) const LinearProgressIndicator(),
        Expanded(child: hits.isEmpty ? const Center(child: Text('اكتب كلمة واضغط بحث.')) : ListView(children: [
          for (final h in hits) ListTile(
            title: Text('صفحة ${h['page_no']}', style: const TextStyle(fontWeight: FontWeight.w700)),
            subtitle: Text(('${h['snippet']}').replaceAll(RegExp(r'</?b>'), ''), maxLines: 2, overflow: TextOverflow.ellipsis),
            onTap: () { Navigator.pop(ctx); _go(h['page_no'] as int); },
          ),
        ])),
      ])),
    )));
  }

  Future<void> _chapters() async {
    await showModalBottomSheet(context: context, builder: (ctx) => outline.isEmpty
        ? const Padding(padding: EdgeInsets.all(24), child: Text('لا توجد فهرسة لهذا الكتاب.'))
        : ListView(children: [for (final o in outline) ListTile(contentPadding: EdgeInsetsDirectional.only(start: 16.0 + 14 * (o.level - 1), end: 16), dense: true, title: Text(o.title), trailing: Text('ص ${o.start}'), onTap: () { Navigator.pop(ctx); _go(o.start); })]));
  }

  Future<void> _jump() async {
    final t = TextEditingController();
    final v = await showDialog<String>(context: context, builder: (ctx) => AlertDialog(
      title: const Text('الانتقال إلى صفحة'),
      content: TextField(controller: t, keyboardType: TextInputType.number, autofocus: true, decoration: InputDecoration(hintText: '${pageNos.first} – ${pageNos.last}')),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('إلغاء')), FilledButton(onPressed: () => Navigator.pop(ctx, t.text), child: const Text('اذهب'))],
    ));
    final n = int.tryParse((v ?? '').trim());
    if (n != null) _go(n);
  }

  @override
  Widget build(BuildContext context) {
    final total = pageNos.isEmpty ? 0 : pageNos.last;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title, style: const TextStyle(fontSize: 15)), actions: [
        IconButton(tooltip: 'الفصول والدروس', icon: const Icon(Icons.list), onPressed: loading ? null : _chapters),
        IconButton(tooltip: 'بحث', icon: const Icon(Icons.search), onPressed: loading ? null : _search),
        IconButton(tooltip: textMode ? 'عرض الصفحة' : 'عرض النص', icon: Icon(textMode ? Icons.image_outlined : Icons.notes), onPressed: () => setState(() => textMode = !textMode)),
      ]),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : error != null
              ? Center(child: Text(error!))
              : page == null
                  ? const Center(child: Text('لا توجد صفحات مفهرسة في هذا الكتاب بعد.'))
                  : Column(children: [
                      Expanded(child: textMode
                          ? SingleChildScrollView(padding: const EdgeInsets.all(16), child: SelectableText(page!.body.isEmpty ? 'لا يوجد نص لهذه الصفحة.' : page!.body, style: const TextStyle(height: 1.9, fontSize: 16)))
                          : imageUrl == null
                              ? const Center(child: Text('تعذّر تحميل صورة الصفحة. جرّب عرض النص.'))
                              : InteractiveViewer(minScale: 1, maxScale: 4, child: Center(child: Image.network(imageUrl!, fit: BoxFit.contain, errorBuilder: (_, __, ___) => const Text('تعذّر تحميل صورة الصفحة.'))))),
                      LinearProgressIndicator(value: pageNos.length <= 1 ? 1 : index / (pageNos.length - 1), minHeight: 3),
                      SafeArea(child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                        IconButton(tooltip: 'التالية', icon: const Icon(Icons.chevron_left), onPressed: index < pageNos.length - 1 ? () => _show(index + 1) : null),
                        TextButton(onPressed: _jump, child: Text('صفحة ${page!.no} / $total')),
                        IconButton(tooltip: 'السابقة', icon: const Icon(Icons.chevron_right), onPressed: index > 0 ? () => _show(index - 1) : null),
                      ])),
                    ]),
    );
  }
}
