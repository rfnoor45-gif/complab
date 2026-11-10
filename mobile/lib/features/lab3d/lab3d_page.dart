import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/app_state.dart';
import '../../data/assistant_client.dart';
import '../../data/curriculum_repository.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../../data/models3d_repository.dart';
import '../../data/models.dart';

/// Hosts the shared Learn3D engine (assets/3d/*.js) in a WebView. The page only passes the model id and
/// the verified info JSON; rendering, teardown, selection and the info panel are all in the engine.
class Lab3dPage extends StatefulWidget {
  const Lab3dPage({super.key, required this.modelId});
  final String modelId;
  @override
  State<Lab3dPage> createState() => _Lab3dPageState();
}

class _Lab3dPageState extends State<Lab3dPage> {
  late final WebViewController controller;
  Model3d? model;
  String? error;

  @override
  void initState() {
    super.initState();
    controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF0D1716))
      ..addJavaScriptChannel('Tutor', onMessageReceived: (m) => _tutor(m.message))
      ..addJavaScriptChannel('Store', onMessageReceived: (m) => _store(m.message))
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) => _start(),
        onWebResourceError: (e) => setState(() => error = e.description),
      ));
    controller.loadFlutterAsset('assets/3d/viewer.html');
  }

  Future<void> _start() async {
    final repo = Models3dRepository.instance;
    final m = await repo.byId(widget.modelId);
    if (m == null) {
      setState(() => error = 'المختبر غير موجود.');
      return;
    }
    setState(() => model = m);
    final json = await repo.rawJson();
    // jsonEncode-style quoting so the JSON string is a safe JS string literal
    final lit = _jsString(json);
    final withTutor = AppState.supabaseConfigured && _signedIn();
    final bookTitle = await _bookTitle();
    if (withTutor) await _pushStudent();
    await controller.runJavaScript('startLab($lit, ${_jsString(widget.modelId)}, $withTutor, ${_jsString(bookTitle)})');
  }

  bool _signedIn() {
    try {
      return Supabase.instance.client.auth.currentUser != null;
    } catch (_) {
      return false;
    }
  }

  /// Subject (= the selected book) that grounds the tutor: found through the model's book slug.
  Future<Subject?> _subject() async {
    final repo = CurriculumRepository.create();
    for (final g in await repo.getGrades()) {
      for (final s in await repo.getSubjects(g.id)) {
        if (s.slug == model?.bookSlug) return s;
      }
    }
    return null;
  }

  Future<String> _bookTitle() async => (await _subject())?.name ?? '';

  /// Bridge: the lab asks the *Technical Lab Assistant* (mode "lab"): general technical knowledge, not tied to the books, separate history.
  /// (Book-bound answers belong to the Academic Assistant tab.) It explains; it cannot drive the lab (no tool loop on the server yet).
  Future<void> _tutor(String raw) async {
    final req = jsonDecode(raw) as Map<String, dynamic>;
    final rid = _jsString(req['rid'] as String);
    Future<void> reply(String text, [String? err]) =>
        controller.runJavaScript('tutorReply($rid, ${_jsString(text)}, ${err == null ? 'null' : _jsString(err)})');
    // Streamed: partial text is pushed to the page as it arrives so the lab chat fills in live instead of waiting for the whole answer.
    String last = '';
    String? answer;
    String? error;
    try {
      await for (final ev in AssistantClient.ask({
        'mode': 'lab',
        'question': req['question'],
        'context': req['context'],
        'history': req['history'],
        if (req['conversation_id'] is String) 'conversation_id': req['conversation_id'],
      })) {
        switch (ev['t']) {
          case 'text':
            last = '${ev['text'] ?? ''}';
            unawaited(controller.runJavaScript('tutorPartial($rid, ${_jsString(last)})'));
          case 'done':
            answer = ev['answer'] as String? ?? last;
          case 'error':
            error = '${ev['answer'] ?? 'تعذّر إكمال الطلب'}';
        }
      }
      if (answer != null) return reply(answer);
      if (error != null) return reply('', error);
      if (last.isNotEmpty) return reply(last);
      await reply('', 'انقطع الاتصال قبل اكتمال الرد');
    } catch (e) {
      await reply('', '$e');
    }
  }

  /// The student's name and id reach the page so the lab assistant can greet them naturally and keep their chats separate.
  Future<void> _pushStudent() async {
    try {
      final db = Supabase.instance.client;
      final u = db.auth.currentUser;
      if (u == null) return;
      final p = await db.from('profiles').select('full_name,display_name').eq('id', u.id).maybeSingle();
      final name = (p?['full_name'] ?? p?['display_name'] ?? '') as String;
      await controller.runJavaScript('window.__uid=${_jsString(u.id)};window.__studentName=${_jsString(name)};');
    } catch (_) {/* the assistant simply does not use a name */}
  }

  /// Chat history bridge (kinds: lab -> mode "tech", study -> mode "study"). RLS (conversations_self_all / messages_self_all) limits every
  /// query to the signed-in student's own rows, so one student can never read or delete another student's chats.
  /// Messages are written by the Edge Function (saveTurn) together with the model call, so there is deliberately no "append" here.
  Future<void> _store(String raw) async {
    final req = jsonDecode(raw) as Map<String, dynamic>;
    final rid = _jsString(req['rid'] as String);
    final op = req['op'] as String;
    final a = (req['args'] as Map?)?.cast<String, dynamic>() ?? {};
    Future<void> ok(Object? v) => controller.runJavaScript('storeReply($rid, ${v == null ? 'null' : _jsString(jsonEncode(v))}, null)');
    Future<void> fail(Object e) => controller.runJavaScript('storeReply($rid, null, ${_jsString('$e')})');
    String mode(Object? k) => k == 'lab' ? 'tech' : 'study';
    int ms(Object? t) => DateTime.tryParse('$t')?.millisecondsSinceEpoch ?? 0;
    try {
      final db = Supabase.instance.client;
      final uid = db.auth.currentUser?.id;
      if (uid == null) return fail('not signed in');
      switch (op) {
        case 'list':
          final rows = await db.from('ai_conversations').select('id,mode,title,updated_at,scope,ai_messages(count)').eq('mode', mode(a['kind'])).order('updated_at', ascending: false).limit(60);
          return ok([for (final r in rows) {'id': r['id'], 'kind': a['kind'], 'title': r['title'] ?? 'محادثة', 'updated': ms(r['updated_at']), 'count': ((r['ai_messages'] as List?)?.firstOrNull as Map?)?['count'] ?? 0, 'scope': r['scope']}]);
        case 'get':
          final c = await db.from('ai_conversations').select('id,mode,title,scope').eq('id', a['id'] as String).maybeSingle();
          if (c == null) return ok(null);
          final ms0 = await db.from('ai_messages').select('id,role,body,citations,meta,created_at').eq('conversation_id', a['id'] as String).order('created_at');
          return ok({'id': c['id'], 'kind': c['mode'] == 'tech' ? 'lab' : 'study', 'title': c['title'], 'scope': c['scope'], 'messages': [for (final m in ms0) {'id': m['id'], 'role': m['role'], 'text': m['body'], 'ts': ms(m['created_at']), 'meta': _metaFor(m['meta'], m['citations'])}]});
        case 'create':
          final row = await db.from('ai_conversations').insert({'user_id': uid, 'mode': mode(a['kind']), 'title': a['title'], 'scope': a['scope']}).select('id,title,scope').single();
          return ok({'id': row['id'], 'kind': a['kind'], 'title': row['title'], 'scope': row['scope']});
        case 'rename':
          await db.from('ai_conversations').update({'title': a['title']}).eq('id', a['id'] as String);
          return ok(null);
        case 'remove':
          await db.from('ai_conversations').delete().eq('id', a['id'] as String);
          return ok(null);
        default:
          return fail('unknown op');
      }
    } catch (e) {
      return fail(e);
    }
  }

  /// stored meta ({basis,label,sources}) + citations -> the shape chatui.js renders
  Map<String, dynamic>? _metaFor(Object? meta, Object? citations) {
    final m = (meta is Map ? Map<String, dynamic>.from(meta) : <String, dynamic>{});
    final cites = <String>[];
    if (citations is List) {
      for (final c in citations) {
        if (c is Map) cites.add('${c['book'] ?? ''}${c['chapter'] != null ? ' — ${c['chapter']}' : ''}${c['section'] != null ? ' — ${c['section']}' : ''} — ص ${c['pages'] ?? ''}');
      }
    }
    if (cites.isNotEmpty) m['cites'] = cites;
    return m.isEmpty ? null : m;
  }

  String _jsString(String s) => "'${s.replaceAll(r'\', r'\\').replaceAll("'", r"\'").replaceAll('\n', r'\n').replaceAll('\r', '')}'";

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(model?.title ?? 'مختبر ثلاثي الأبعاد')),
    body: error != null ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('تعذّر فتح المختبر: $error'))) : WebViewWidget(controller: controller),
  );
}
