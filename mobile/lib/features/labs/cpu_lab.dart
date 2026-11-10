import 'package:flutter/material.dart';
import '../../data/modules_repository.dart';
import 'cpu_sim.dart';
import 'lab_widgets.dart';

class CpuLab extends StatefulWidget {
  const CpuLab({super.key, required this.module});
  final LabModule module;
  @override
  State<CpuLab> createState() => _CpuLabState();
}

class _CpuLabState extends State<CpuLab> {
  late CpuState s = _fresh();
  CpuState _fresh() {
    final sim = widget.module.raw['sim'] as Map<String, dynamic>;
    return CpuState.initial(pc: sim['pc'] as int, a: sim['a'] as int, b: sim['b'] as int);
  }

  @override
  Widget build(BuildContext context) {
    final steps = (widget.module.raw['steps'] as List).cast<Map<String, dynamic>>();
    final current = s.phase == 0 ? null : steps[s.phase - 1];
    final active = s.phase == 0 ? <String>[] : CpuState.activeFor(s.phase - 1);
    Widget reg(String n, String v) => AnimatedContainer(
      duration: const Duration(milliseconds: 250),
      width: 100,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: active.contains(n) ? const Color(0xFF16435A) : const Color(0xFF122235),
        border: Border.all(color: active.contains(n) ? const Color(0xFF20C5F4) : Colors.white24, width: active.contains(n) ? 2 : 1),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(children: [Text(n, style: const TextStyle(fontWeight: FontWeight.bold)), const SizedBox(height: 4), Text(v, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 13))]),
    );
    return ListView(padding: const EdgeInsets.all(16), children: [
      Text(widget.module.intro, style: const TextStyle(height: 1.6)),
      CaveatBox(widget.module.caveat),
      Text('التعليمة: ${(widget.module.raw['sim'] as Map)['instruction']}', textDirection: TextDirection.ltr),
      const SizedBox(height: 10),
      Wrap(spacing: 8, runSpacing: 8, alignment: WrapAlignment.center, children: [
        reg('PC', '${s.pc}'),
        reg('MAR', s.mar?.toString() ?? '—'),
        reg('MBR', s.mbr ?? '—'),
        reg('IR', s.ir ?? '—'),
        reg('A', '${s.a}'),
        reg('B', '${s.b}'),
        reg('CU', 'وحدة التحكم'),
        reg('ALU', 'وحدة الحساب'),
        reg('MEM', 'الذاكرة'),
      ]),
      const SizedBox(height: 14),
      Row(children: [
        FilledButton.icon(onPressed: s.finished ? null : () => setState(() => s = s.step()), icon: const Icon(Icons.skip_next), label: Text(s.finished ? 'انتهت الدورة' : 'الطور التالي')),
        const SizedBox(width: 8),
        OutlinedButton(onPressed: () => setState(() => s = _fresh()), child: const Text('إعادة')),
      ]),
      const SizedBox(height: 12),
      if (current != null) ...[
        Text('${current['phase']} — ${current['label']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        for (final id in (current['claims'] as List).cast<String>()) ClaimTile(widget.module.claim(id)),
      ] else
        const Text('اضغط «الطور التالي» لبدء دورة الجلب.'),
      const Divider(height: 32),
      const Text('أساس الدورتين', style: TextStyle(fontWeight: FontWeight.bold)),
      ClaimTile(widget.module.claim('cy_two')),
    ]);
  }
}
