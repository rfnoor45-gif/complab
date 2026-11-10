import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../../data/modules_repository.dart';

/// «مختبر البوابات المنطقية»: the interactive one-gate explorer (assets/logic/gatex.js — the same file the web preview runs):
/// tap the inputs, watch the signal go through the gate (also «داخل البوابة»: switches / the basic gates it is made of), live truth table,
/// signal tracing and «اكتشف البوابة المجهولة». Replaces the earlier chips-only screen (logic_lab.dart is kept but no longer routed).
/// NOTE: written without a Flutter SDK available; it has not been compiled or run.
class GateExplorerView extends StatefulWidget {
  const GateExplorerView({super.key, required this.module});
  final LabModule module;
  @override
  State<GateExplorerView> createState() => _GateExplorerViewState();
}

class _GateExplorerViewState extends State<GateExplorerView> {
  late final WebViewController controller;
  String? error;

  @override
  void initState() {
    super.initState();
    controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF050A14))
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) => controller.runJavaScript('startGateExplorer(${jsonEncode(jsonEncode(widget.module.raw))})'),
        onWebResourceError: (e) => setState(() => error = e.description),
      ))
      ..loadFlutterAsset('assets/logic/viewer.html');
  }

  @override
  Widget build(BuildContext context) => error != null
      ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('تعذّر فتح المختبر: $error')))
      : WebViewWidget(controller: controller);
}
