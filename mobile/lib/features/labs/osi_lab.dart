import 'package:flutter/material.dart';
import '../../data/modules_repository.dart';
import 'lab_widgets.dart';

class OsiLab extends StatefulWidget {
  const OsiLab({super.key, required this.module});
  final LabModule module;
  @override
  State<OsiLab> createState() => _OsiLabState();
}

class _OsiLabState extends State<OsiLab> {
  bool sending = true;
  int step = -1; // index into the traversal order, -1 = not started

  @override
  Widget build(BuildContext context) {
    final layers = (widget.module.raw['layers'] as List).cast<Map<String, dynamic>>(); // 7..1
    final order = sending ? layers : layers.reversed.toList();
    return ListView(padding: const EdgeInsets.all(16), children: [
      Text(widget.module.intro, style: const TextStyle(height: 1.6)),
      CaveatBox(widget.module.caveat),
      SegmentedButton<bool>(
        segments: const [ButtonSegment(value: true, label: Text('الإرسال')), ButtonSegment(value: false, label: Text('الاستقبال'))],
        selected: {sending},
        onSelectionChanged: (v) => setState(() { sending = v.first; step = -1; }),
      ),
      const SizedBox(height: 12),
      for (var i = 0; i < layers.length; i++)
        AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          margin: const EdgeInsets.symmetric(vertical: 3),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: _at(layers, order, i) ? const Color(0xFF16435A) : const Color(0xFF122235),
            border: Border.all(color: _at(layers, order, i) ? const Color(0xFF20C5F4) : Colors.white24),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(children: [
            CircleAvatar(radius: 14, child: Text('${layers[i]['n']}')),
            const SizedBox(width: 10),
            Expanded(child: Text('${layers[i]['ar']}  •  ${layers[i]['en']}')),
          ]),
        ),
      const SizedBox(height: 10),
      Row(children: [
        FilledButton(onPressed: step + 1 >= order.length ? null : () => setState(() => step++), child: Text(step < 0 ? 'ابدأ' : 'الطبقة التالية')),
        const SizedBox(width: 8),
        OutlinedButton(onPressed: () => setState(() => step = -1), child: const Text('إعادة')),
      ]),
      const SizedBox(height: 10),
      ClaimTile(widget.module.claim('osi_encap')),
      const Divider(height: 28),
      for (final id in ['osi_def', 'osi_theory', 'osi_order', 'osi_service', 'osi_groups', 'osi_benefit']) ClaimTile(widget.module.claim(id)),
    ]);
  }

  bool _at(List<Map<String, dynamic>> layers, List<Map<String, dynamic>> order, int i) => step >= 0 && order[step]['n'] == layers[i]['n'];
}
