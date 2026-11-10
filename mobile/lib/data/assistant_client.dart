import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/app_state.dart';

/// Streaming client for the `study-assistant` Edge Function (server-sent events).
/// Events: {t:'meta',basis,label} → {t:'text',text:<whole visible answer so far>}* → {t:'done',...result} | {t:'error',status,answer}.
/// A connection failure before the first event is retried once; a stalled stream times out. The caller shows the error with a retry button.
/// NOTE: written without a Flutter SDK available; not compiled or run.
class AssistantClient {
  static const _firstByte = Duration(seconds: 45);
  static const _idle = Duration(seconds: 40);

  static Stream<Map<String, dynamic>> ask(Map<String, dynamic> body) async* {
    final session = Supabase.instance.client.auth.currentSession;
    if (session == null) {
      yield {'t': 'error', 'status': 'auth', 'answer': 'انتهت الجلسة. سجّل الدخول من جديد.'};
      return;
    }
    for (var attempt = 0; attempt < 2; attempt++) {
      final client = http.Client();
      var gotAny = false;
      try {
        final req = http.Request('POST', Uri.parse('${AppState.supabaseUrl}/functions/v1/study-assistant'))
          ..headers.addAll({'content-type': 'application/json', 'authorization': 'Bearer ${session.accessToken}', 'apikey': Supabase.instance.client.rest.headers['apikey'] ?? ''})
          ..body = jsonEncode({...body, 'stream': true});
        final resp = await client.send(req).timeout(_firstByte);
        if (resp.statusCode != 200) {
          final text = await resp.stream.bytesToString();
          Map<String, dynamic> j = {};
          try { j = jsonDecode(text) as Map<String, dynamic>; } catch (_) {}
          if (resp.statusCode >= 500 && resp.statusCode != 503 && attempt == 0) { await Future<void>.delayed(const Duration(milliseconds: 600)); continue; }
          yield {'t': 'error', 'status': 'http_${resp.statusCode}', 'answer': switch (resp.statusCode) {
            401 => 'انتهت الجلسة. سجّل الدخول من جديد.',
            403 => 'هذا الكتاب لا ينتمي إلى مرحلتك الدراسية المحددة.',
            503 => (j['answer'] as String?) ?? 'خدمة المساعد غير مفعّلة بعد على الخادم.',
            _ => 'تعذّر إكمال الطلب الآن. حاول لاحقاً.',
          }};
          return;
        }
        var buf = '';
        await for (final chunk in resp.stream.transform(utf8.decoder).timeout(_idle)) {
          buf += chunk;
          int i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            final ev = buf.substring(0, i);
            buf = buf.substring(i + 2);
            final line = ev.split('\n').firstWhere((l) => l.startsWith('data:'), orElse: () => '');
            if (line.isEmpty) continue;
            try {
              gotAny = true;
              yield jsonDecode(line.substring(5)) as Map<String, dynamic>;
            } catch (_) {}
          }
        }
        return;
      } on TimeoutException {
        if (gotAny || attempt == 1) { yield {'t': 'error', 'status': 'timeout', 'answer': 'تأخّر الرد. أعد المحاولة.'}; return; }
      } catch (_) {
        if (gotAny || attempt == 1) { yield {'t': 'error', 'status': 'network', 'answer': 'تعذّر الاتصال بالمساعد. تحقق من الإنترنت وأعد المحاولة.'}; return; }
        await Future<void>.delayed(const Duration(milliseconds: 600));
      } finally {
        client.close();
      }
    }
  }
}
