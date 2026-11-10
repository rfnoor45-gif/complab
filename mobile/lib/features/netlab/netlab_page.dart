import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../../core/app_state.dart';
import 'lab_bridge.dart';

/// Interactive networking lab. The simulation (assets/net/netsim.js) and the workspace UI (assets/net/netlab.js) are the same files the web preview
/// runs; this page only hosts them in a WebView and bridges the assistant + chat history to Supabase (LabBridge).
/// [slug] selects what the stage's networking book teaches (devices / protocols / features): comm-networks-g1, computer-networks-g2, internet-lab-g3.
class NetLabPage extends StatefulWidget {
  const NetLabPage({super.key, required this.slug});
  final String slug;
  @override
  State<NetLabPage> createState() => _NetLabPageState();
}

class _NetLabPageState extends State<NetLabPage> {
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
    controller.loadFlutterAsset('assets/net/viewer.html');
  }

  Future<void> _start() async {
    final withTutor = AppState.supabaseConfigured && bridge.signedIn();
    if (withTutor) await bridge.pushStudent();
    await controller.runJavaScript('startNetLab(${LabBridge.jsString(widget.slug)}, $withTutor)');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('مختبر الشبكات')),
    body: error != null
        ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('تعذّر فتح المختبر: $error')))
        : WebViewWidget(controller: controller),
  );
}
