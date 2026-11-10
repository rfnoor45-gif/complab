import 'package:flutter/material.dart';
import '../../data/modules_repository.dart';
import '../widgets/common.dart';
import 'cpu_lab.dart';
import 'gate_explorer.dart';
import 'topology_lab.dart';
import 'osi_lab.dart';

class LabPage extends StatelessWidget {
  const LabPage({super.key, required this.moduleId});
  final String moduleId;
  @override
  Widget build(BuildContext context) => Async<LabModule?>(
    future: ModulesRepository.instance.byId(moduleId),
    builder: (c, m) {
      if (m == null) return Scaffold(appBar: AppBar(), body: const Center(child: Text('المختبر غير موجود.')));
      final body = switch (m.kind) {
        'cpu_cycle' => CpuLab(module: m),
        'logic_gates' => GateExplorerView(module: m), // interactive explorer (WebView, assets/logic/gatex.js)
        'topologies' => TopologyLab(module: m),
        'osi' => OsiLab(module: m),
        _ => const Center(child: Text('نوع مختبر غير مدعوم.')),
      };
      return Scaffold(appBar: AppBar(title: Text(m.title)), body: body);
    },
  );
}
