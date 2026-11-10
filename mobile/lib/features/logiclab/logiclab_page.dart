import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:webview_flutter/webview_flutter.dart';
import '../../core/app_state.dart';
import '../netlab/lab_bridge.dart';

/// Logic-circuit editor + simulator. The engine (assets/logic/logicsim.js), the exercises (logicex.js) and the editor UI (logiclab.js)
/// are the same files the web preview runs; this page only hosts them in a WebView and bridges the assistant + chat history (LabBridge).
/// The editor's own state (circuit, exercise progress) is stored by the page itself in the WebView's localStorage.
class LogicLabPage extends StatefulWidget {
  const LogicLabPage({super.key});
  @override
  State<LogicLabPage> createState() => _LogicLabPageState();
}

class _LogicLabPageState extends State<LogicLabPage> {
  late final WebViewController controller;
  late final LabBridge bridge;
  String? error;

  @override
  void initState() {
    super.initState();
    controller = WebViewController();
    bridge = LabBridge(controller);
    controller
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF050A14))
      ..addJavaScriptChannel('Tutor', onMessageReceived: (m) => bridge.tutor(m.message))
      ..addJavaScriptChannel('Store', onMessageReceived: (m) => bridge.store(m.message))
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) => _start(),
        onWebResourceError: (e) => setState(() => error = e.description),
      ));
    controller.loadFlutterAsset('assets/logic/viewer.html');
  }

  /// The `logic_gates` module record carries the book's gate descriptions with page numbers; the editor shows them when a gate is selected.
  Future<String> _moduleJson() async {
    try {
      final j = jsonDecode(await rootBundle.loadString('assets/content/modules.json')) as Map<String, dynamic>;
      final m = (j['modules'] as List).cast<Map<String, dynamic>>().firstWhere((x) => x['kind'] == 'logic_gates', orElse: () => <String, dynamic>{});
      return jsonEncode(m);
    } catch (_) {
      return '{}';
    }
  }

  Future<void> _start() async {
    final withTutor = AppState.supabaseConfigured && bridge.signedIn();
    if (withTutor) await bridge.pushStudent();
    final mod = await _moduleJson();
    await controller.runJavaScript('startLogicLab(${LabBridge.jsString(mod)}, $withTutor)');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('محرر الدوائر المنطقية')),
    body: error != null
        ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('تعذّر فتح المحرر: $error')))
        : WebViewWidget(controller: controller),
  );
}
