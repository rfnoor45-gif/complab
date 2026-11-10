import 'dart:async';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/app_state.dart';
import '../../data/assistant_client.dart';
import '../../data/curriculum_repository.dart';
import '../../data/profile_repository.dart';
import '../../data/stage_store.dart';
import '../widgets/common.dart';

class _Msg {
  _Msg({required this.user, required this.text, this.citations = const [], this.status = 'answered', this.label, this.sources = const []});
  final bool user;
  String text;
  final List<Map<String, dynamic>> citations;
  final String status; // answered | general | external | abstained | not_configured | error
  final String? label; // honest label for answers that are NOT from the student's book
  final List<Map<String, dynamic>> sources;
}

class _Conv {
  _Conv(this.id, this.title, this.updatedAt);
  final String id;
  final String title;
  final DateTime updatedAt;
}

/// Study assistant as a real chat: bubbles, typing indicator, per-student history saved by the server (Edge Function `study-assistant`
/// stores each turn under the student's own conversation, protected by RLS), the student's first name in the greeting, and follow-ups
/// that keep the earlier context (the conversation id is sent back with every question).
/// Answer order is decided on the server: the student's official book → other books of the same stage (labelled) → trusted external
/// sources / general knowledge (clearly labelled, never a made-up page number). The app only displays what the server returns.
/// NOTE: written without a Flutter SDK available; it has not been compiled or run.
class AssistantPage extends StatefulWidget {
  /// The assistant is a full chat for the student's whole stage. [subjectId] is only set when a caller pins a book («اسأل المساعد» from a subject page);
  /// otherwise the server picks the best-matching book of the stage for every question (Edge Function: academic mode with `grade_id`).
  const AssistantPage({super.key, this.subjectId});
  final String? subjectId;
  @override
  State<AssistantPage> createState() => _AssistantPageState();
}

class _AssistantPageState extends State<AssistantPage> {
  final controller = TextEditingController();
  final scroll = ScrollController();
  final messages = <_Msg>[];
  final history = <_Conv>[];
  String? convId;
  bool sending = false;
  bool loadingHistory = false;
  String? subjectName;
  String? pinnedGradeId;
  String? get _gradeId => pinnedGradeId ?? StageStore.instance.gradeId;

  SupabaseClient get _c => Supabase.instance.client;

  bool get signedIn {
    if (!AppState.supabaseConfigured) return false;
    try {
      return _c.auth.currentUser != null;
    } catch (_) {
      return false;
    }
  }

  String get firstName {
    final n = (ProfileRepository.instance.cached?.fullName ?? '').trim();
    return n.isEmpty ? '' : n.split(RegExp(r'\s+')).first;
  }

  @override
  void initState() {
    super.initState();
    if (signedIn) _boot();
  }

  Future<void> _boot() async {
    final sid = widget.subjectId;
    if (sid != null) {
      try {
        final s = await CurriculumRepository.create().getSubject(sid);
        subjectName = s?.name;
        pinnedGradeId = s?.gradeId;
      } catch (_) {}
    }
    await _loadHistory();
    // Open directly on the chat: resume the most recent conversation, otherwise start empty (no menus, no pickers).
    if (history.isNotEmpty) await _open(history.first.id);
    if (mounted) setState(() {});
  }

  Future<void> _loadHistory() async {
    setState(() => loadingHistory = true);
    try {
      // history of the whole stage chat (not per subject): the same student keeps one list of conversations
      final rows = await _c.from('ai_conversations').select('id,title,updated_at').eq('mode', 'study').order('updated_at', ascending: false).limit(40);
      history
        ..clear()
        ..addAll((rows as List).map((r) => _Conv(r['id'] as String, (r['title'] as String?)?.trim().isNotEmpty == true ? r['title'] as String : 'محادثة', DateTime.tryParse('${r['updated_at']}') ?? DateTime.now())));
    } catch (_) {/* offline: the chat still works, only the list is unavailable */}
    if (mounted) setState(() => loadingHistory = false);
  }

  Future<void> _open(String id) async {
    try {
      final rows = await _c.from('ai_messages').select('role,body,citations,meta').eq('conversation_id', id).order('created_at');
      final out = <_Msg>[];
      for (final r in rows as List) {
        final meta = (r['meta'] as Map?)?.cast<String, dynamic>() ?? {};
        final cites = ((r['citations'] as List?) ?? []).whereType<Map>().map((m) => Map<String, dynamic>.from(m)).toList();
        out.add(_Msg(
          user: r['role'] == 'user',
          text: r['body'] as String? ?? '',
          citations: cites,
          status: meta['basis'] == 'general' ? 'general' : meta['basis'] == 'external' ? 'external' : 'answered',
          label: meta['label'] as String?,
          sources: ((meta['sources'] as List?) ?? []).whereType<Map>().map((m) => Map<String, dynamic>.from(m)).toList(),
        ));
      }
      if (!mounted) return;
      setState(() {
        convId = id;
        messages
          ..clear()
          ..addAll(out);
      });
      _toBottom();
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('تعذّر فتح المحادثة. تحقق من الإنترنت.')));
    }
  }

  void _newChat() {
    setState(() {
      convId = null;
      messages.clear();
    });
  }

  Future<void> _delete(_Conv c) async {
    try {
      await _c.from('ai_conversations').delete().eq('id', c.id);
      if (convId == c.id) _newChat();
      await _loadHistory();
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('تعذّر حذف المحادثة الآن.')));
    }
  }

  void _toBottom() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (scroll.hasClients) scroll.animateTo(scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
  });

  String? lastQuestion; // for the retry button

  /// Streaming send: the user bubble appears at once, a live bubble grows as the server streams the answer, errors show a retry button.
  /// Only the last few turns are sent (the server also keeps its own history), so the request stays small however long the chat is.
  Future<void> send([String? preset]) async {
    final q = (preset ?? controller.text).trim();
    if (q.isEmpty || sending) return;
    final prior = messages.where((m) => m.status != 'error').toList();
    final hist = [
      for (final m in prior.skip(prior.length > 8 ? prior.length - 8 : 0)) {'role': m.user ? 'user' : 'assistant', 'content': m.text.length > 1200 ? m.text.substring(0, 1200) : m.text},
    ];
    final live = _Msg(user: false, text: '');
    setState(() {
      messages.add(_Msg(user: true, text: q));
      controller.clear();
      sending = true;
      lastQuestion = q;
    });
    _toBottom();
    var liveAdded = false;
    _Msg? finalMsg;
    try {
      await for (final ev in AssistantClient.ask({
        'question': q,
        if (widget.subjectId != null) 'subject_id': widget.subjectId,
        if (_gradeId != null) 'grade_id': _gradeId,
        if (convId != null) 'conversation_id': convId,
        'history': hist,
      })) {
        if (!mounted) return;
        switch (ev['t']) {
          case 'text':
            live.text = '${ev['text'] ?? ''}';
            if (!liveAdded) { liveAdded = true; setState(() => messages.add(live)); } else { setState(() {}); }
            _toBottom();
          case 'done':
            if (ev['conversation_id'] is String) convId = ev['conversation_id'] as String;
            finalMsg = _parse(ev);
          case 'error':
            finalMsg = _Msg(user: false, text: '${ev['answer'] ?? 'تعذّر إكمال الطلب الآن.'}', status: (ev['status'] == 'not_configured') ? 'not_configured' : 'error');
        }
      }
      finalMsg ??= live.text.isNotEmpty ? live : _Msg(user: false, text: 'انقطع الاتصال قبل اكتمال الرد. أعد المحاولة.', status: 'error');
      unawaited(_loadHistory());
    } catch (_) {
      finalMsg = _Msg(user: false, text: 'تعذّر الاتصال بالمساعد. تحقق من الإنترنت وأعد المحاولة.', status: 'error');
    }
    if (!mounted) return;
    setState(() {
      if (liveAdded) {
        final i = messages.indexOf(live);
        if (i >= 0) { messages[i] = finalMsg!; } else { messages.add(finalMsg!); }
      } else {
        messages.add(finalMsg!);
      }
      sending = false;
    });
    _toBottom();
  }

  void _retry() {
    final q = lastQuestion;
    if (q == null || sending) return;
    // drop the failed answer and the question it belonged to, then ask again
    setState(() {
      if (messages.isNotEmpty && messages.last.status == 'error') messages.removeLast();
      if (messages.isNotEmpty && messages.last.user) messages.removeLast();
    });
    send(q);
  }

  _Msg _parse(dynamic d) {
    if (d is! Map || d['answer'] is! String) return _Msg(user: false, text: 'وصل رد غير متوقع من الخادم.', status: 'error');
    final status = d['status'] as String? ?? 'answered';
    final cites = status == 'answered' ? ((d['citations'] as List?) ?? []).whereType<Map>().map((m) => Map<String, dynamic>.from(m)).toList() : <Map<String, dynamic>>[];
    // An answer presented as coming from the book must carry at least one citation; otherwise it is not shown as such.
    if (status == 'answered' && d['basis'] != 'general' && cites.isEmpty && d['mode'] != 'lab') {
      return _Msg(user: false, text: 'لم يصل مصدر مع الإجابة، لذلك لن أعرضها.', status: 'error');
    }
    return _Msg(
      user: false,
      text: d['answer'] as String,
      citations: cites,
      status: status,
      label: d['label'] as String?,
      sources: ((d['sources'] as List?) ?? []).whereType<Map>().map((m) => Map<String, dynamic>.from(m)).toList(),
    );
  }

  @override
  void dispose() {
    controller.dispose();
    scroll.dispose();
    super.dispose();
  }

  Widget _bubble(_Msg m) {
    final cs = Theme.of(context).colorScheme;
    final notBook = m.status == 'general' || m.status == 'external';
    return Align(
      alignment: m.user ? AlignmentDirectional.centerStart : AlignmentDirectional.centerEnd,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 5),
        padding: const EdgeInsets.all(13),
        constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.86),
        decoration: BoxDecoration(
          color: m.user ? const Color(0xFF16435A) : const Color(0xFF17283A),
          borderRadius: BorderRadius.circular(14),
          border: notBook ? Border.all(color: cs.tertiary.withOpacity(0.6)) : null,
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (m.label != null && notBook) Padding(padding: const EdgeInsets.only(bottom: 6), child: Text(m.label!, style: TextStyle(fontSize: 12, color: cs.tertiary))),
          SelectableText(m.text, style: const TextStyle(height: 1.75)),
          if (m.status == 'error' && !sending) Padding(padding: const EdgeInsets.only(top: 8), child: OutlinedButton.icon(onPressed: _retry, icon: const Icon(Icons.refresh, size: 18), label: const Text('إعادة المحاولة'))),
          for (final c in m.citations) Padding(padding: const EdgeInsets.only(top: 6), child: SourceChip('${c['book']} — ${c['chapter'] ?? ''} — ص ${c['pages']}')),
          for (final s in m.sources) Padding(padding: const EdgeInsets.only(top: 6), child: SourceChip('${s['title'] ?? s['url'] ?? 'مصدر خارجي'}')),
        ]),
      ),
    );
  }

  Widget _typing() => Align(
    alignment: AlignmentDirectional.centerEnd,
    child: Container(
      margin: const EdgeInsets.symmetric(vertical: 5),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: const Color(0xFF17283A), borderRadius: BorderRadius.circular(14)),
      child: const Row(mainAxisSize: MainAxisSize.min, children: [
        SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
        SizedBox(width: 10),
        Text('المساعد يكتب…', style: TextStyle(fontSize: 12)),
      ]),
    ),
  );

  /// Small suggestion chips that follow the conversation (mirror of `topic.ts` suggestionsFor, reduced to the same domains by keyword).
  List<String> get _suggestions {
    final last = messages.lastWhere((m) => m.user, orElse: () => _Msg(user: true, text: '')).text;
    bool has(String re) => RegExp(re).hasMatch(last);
    if (has('اللوحة الأم|معالج|رام|ذاكرة|قرص|مبرد|مزود')) return ['ما وظيفتها؟', 'ما أنواعها؟', 'أعطني مثالاً'];
    if (has('شبكة|راوتر|موجه|IP|بروتوكول|سويج|هب')) return ['اشرح بمثال', 'ما الفرق بينهما؟', 'كيف أختبرها؟'];
    if (has('بوابة|منطق|AND|OR|NOT|جدول الحقيقة')) return ['اعرض جدول الحقيقة', 'أعطني مثالاً', 'ما استخداماتها؟'];
    if (last.isEmpty) return ['ما هي كتبي؟', 'اشرح لي موضوعاً', 'ما فصول الكتاب؟'];
    return ['اشرح أكثر', 'أعطني مثالاً', 'لخّص ذلك'];
  }

  Widget _chips() => Padding(
    padding: const EdgeInsets.fromLTRB(12, 0, 12, 4),
    child: SizedBox(height: 34, child: ListView(scrollDirection: Axis.horizontal, children: [
      for (final s in _suggestions) Padding(padding: const EdgeInsetsDirectional.only(end: 6), child: ActionChip(visualDensity: VisualDensity.compact, label: Text(s, style: const TextStyle(fontSize: 12)), onPressed: sending ? null : () => send(s))),
    ])),
  );

  Widget _empty() {
    final hello = firstName.isEmpty ? 'أهلاً بك!' : 'أهلاً $firstName!';
    return Center(child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [
      const Icon(Icons.school_outlined, size: 44),
      const SizedBox(height: 10),
      Text(hello, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
      const SizedBox(height: 8),
      Text('اسألني عن أي موضوع في كتب مرحلتك${subjectName == null ? '' : ' (الكتاب المحدد: «$subjectName»)'}. أجيبك من الكتب أولاً مع ذكر الصفحة، وإن لم أجده أخبرك بوضوح ولا أخمّن.', textAlign: TextAlign.center, style: const TextStyle(height: 1.7)),
    ])));
  }

  Widget _drawer() => Drawer(
    child: SafeArea(child: Column(children: [
      ListTile(title: const Text('محادثاتي', style: TextStyle(fontWeight: FontWeight.w800)), trailing: TextButton.icon(onPressed: () { Navigator.pop(context); _newChat(); }, icon: const Icon(Icons.add), label: const Text('جديدة'))),
      const Divider(height: 1),
      Expanded(child: loadingHistory && history.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : history.isEmpty
              ? const Center(child: Text('لا توجد محادثات سابقة بعد.'))
              : ListView(children: [
                  for (final c in history) ListTile(
                    selected: c.id == convId,
                    title: Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                    subtitle: Text('${c.updatedAt.toLocal().year}/${c.updatedAt.toLocal().month}/${c.updatedAt.toLocal().day}'),
                    onTap: () { Navigator.pop(context); _open(c.id); },
                    trailing: IconButton(icon: const Icon(Icons.delete_outline), tooltip: 'حذف المحادثة', onPressed: () => _delete(c)),
                  ),
                ])),
    ])),
  );

  @override
  Widget build(BuildContext context) {
    if (!AppState.supabaseConfigured || !signedIn) {
      return Scaffold(
        appBar: AppBar(title: const Text('المساعد الدراسي')),
        body: Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(AppState.supabaseConfigured ? 'سجّل الدخول لاستخدام المساعد وحفظ محادثاتك. يجيب من كتبك أولاً مع ذكر الكتاب والفصل والصفحة.' : 'المساعد يحتاج ربط التطبيق بخادم Supabase (ملف .env) وتفعيل الدالة study-assistant.', textAlign: TextAlign.center),
          if (AppState.supabaseConfigured) Padding(padding: const EdgeInsets.only(top: 12), child: FilledButton(onPressed: () => context.push('/auth').then((_) { if (signedIn) _boot(); setState(() {}); }), child: const Text('تسجيل الدخول'))),
        ]))),
      );
    }
    return Scaffold(
      resizeToAvoidBottomInset: true,
      appBar: AppBar(
        title: const Text('المساعد الدراسي'),
        actions: [IconButton(tooltip: 'محادثة جديدة', icon: const Icon(Icons.add_comment_outlined), onPressed: _newChat)],
      ),
      endDrawer: _drawer(),
      body: Column(children: [
        Expanded(child: messages.isEmpty
            ? _empty()
            : ListView.builder(
                controller: scroll,
                padding: const EdgeInsets.all(14),
                itemCount: messages.length + (sending && !(messages.isNotEmpty && !messages.last.user && messages.last.status == 'answered' && messages.last.text.isNotEmpty) ? 1 : 0),
                itemBuilder: (_, i) => i == messages.length ? _typing() : _bubble(messages[i]),
              )),
        // keyboard open → the chips disappear so the messages keep the room; the input stays right above the keyboard (Scaffold resizes with viewInsets)
        if (MediaQuery.of(context).viewInsets.bottom == 0 && !sending) _chips(),
        SafeArea(child: Padding(
          padding: const EdgeInsets.all(10),
          child: Row(children: [
            Builder(builder: (ctx) => IconButton(tooltip: 'سجل المحادثات', icon: const Icon(Icons.history), onPressed: () { _loadHistory(); Scaffold.of(ctx).openEndDrawer(); })),
            Expanded(child: TextField(controller: controller, maxLength: 1000, minLines: 1, maxLines: 4, textInputAction: TextInputAction.send, decoration: const InputDecoration(hintText: 'اكتب سؤالك…', counterText: ''), onSubmitted: (_) => send())),
            const SizedBox(width: 8),
            IconButton.filled(onPressed: sending ? null : () => send(), icon: const Icon(Icons.send)),
          ]),
        )),
      ]),
    );
  }
}
