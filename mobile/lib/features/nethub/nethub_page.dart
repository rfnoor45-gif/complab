import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../../core/app_state.dart';
import '../netlab/lab_bridge.dart';

/// «مختبر الشبكات والاتصالات»: one interactive scene per topic of the stage's networking book. The scenes (assets/net/nethub.js) and the
/// logic behind them (assets/net/nethub_logic.js) are the same files the web preview runs; this page hosts them in a WebView and bridges the
/// assistant + chat history (LabBridge). The «open the full simulator» button posts the slug back through the Nav channel.
/// [slug]: comm-networks-g1 (stage 1), computer-networks-g2 (stage 2) or internet-lab-g3 (stage 3). The hub's stage chips switch between them inside the WebView.
class NetHubPage extends StatefulWidget {
  const NetHubPage({super.key, required this.slug});
  final String slug;
  @override
  State<NetHubPage> createState() => _NetHubPageState();
}

class _NetHubPageState extends State<NetHubPage> {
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
      ..addJavaScriptChannel('Nav', onMessageReceived: (m) {
        final s = m.message;
        if (mounted && RegExp(r'^[a-z0-9\-]+$').hasMatch(s)) context.push('/netlab/$s');
      })
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) => _start(),
        onWebResourceError: (e) => setState(() => error = e.description),
      ));
    controller.loadFlutterAsset('assets/net/viewer.html');
  }

  Future<void> _start() async {
    final withTutor = AppState.supabaseConfigured && bridge.signedIn();
    if (withTutor) await bridge.pushStudent();
    await controller.runJavaScript('startNetHub(${LabBridge.jsString(widget.slug)}, $withTutor)');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('مختبر الشبكات والاتصالات')),
    body: error != null
        ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('تعذّر فتح المختبر: $error')))
        : WebViewWidget(controller: controller),
  );
}
