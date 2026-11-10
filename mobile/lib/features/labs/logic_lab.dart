import 'package:flutter/material.dart';
import '../../data/modules_repository.dart';
import 'lab_widgets.dart';
import 'logic_sim.dart';

class LogicLab extends StatefulWidget {
  const LogicLab({super.key, required this.module});
  final LabModule module;
  @override
  State<LogicLab> createState() => _LogicLabState();
}

class _LogicLabState extends State<LogicLab> {
  int g = 0;
  final inputs = [false, false];

  @override
  Widget build(BuildContext context) {
    final gates = (widget.module.raw['gates'] as List).cast<Map<String, dynamic>>();
    final gate = gates[g];
    final n = gate['inputs'] as int;
    final id = gate['id'] as String;
    final ins = inputs.sublist(0, n);
    final out = evalGate(id, ins);
    final table = truthTable(id, n);
    return ListView(padding: const EdgeInsets.all(16), children: [
      Text(widget.module.intro, style: const TextStyle(height: 1.6)),
      CaveatBox(widget.module.caveat),
      Wrap(spacing: 8, children: [
        for (var k = 0; k < gates.length; k++) ChoiceChip(label: Text(gates[k]['name'] as String), selected: g == k, onSelected: (_) => setState(() => g = k)),
      ]),
      const SizedBox(height: 12),
      Text('${gate['name']} — ${gate['ar']}', style: Theme.of(context).textTheme.titleMedium),
      ClaimTile(widget.module.claim(gate['claim'] as String?)),
      const SizedBox(height: 8),
      Row(children: [
        for (var i = 0; i < n; i++) Padding(
          padding: const EdgeInsetsDirectional.only(end: 8),
          child: FilterChip(label: Text('${String.fromCharCode(65 + i)} = ${inputs[i] ? 1 : 0}'), selected: inputs[i], onSelected: (v) => setState(() => inputs[i] = v)),
        ),
        const Icon(Icons.arrow_back),
        const SizedBox(width: 8),
        Container(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8), decoration: BoxDecoration(color: out ? const Color(0xFF14532D) : const Color(0xFF1F2937), borderRadius: BorderRadius.circular(10)), child: Text('Y = ${out ? 1 : 0}', style: const TextStyle(fontWeight: FontWeight.bold))),
      ]),
      const SizedBox(height: 14),
      const Text('جدول الصدق', style: TextStyle(fontWeight: FontWeight.bold)),
      const Text('محسوب برمجياً من تعريف البوابة، وقد تحقّقنا من مطابقته لوصف الكتاب نصاً.', style: TextStyle(fontSize: 12)),
      const SizedBox(height: 6),
      Table(border: TableBorder.all(color: Colors.white24), children: [
        TableRow(decoration: const BoxDecoration(color: Color(0xFF16435A)), children: [
          for (var i = 0; i < n; i++) _cell(String.fromCharCode(65 + i), bold: true),
          _cell('Y', bold: true),
        ]),
        for (final r in table)
          TableRow(
            decoration: BoxDecoration(color: _same(r.inputs, ins) ? const Color(0xFF1E3A4F) : null),
            children: [for (final v in r.inputs) _cell(v ? '1' : '0'), _cell(r.out ? '1' : '0')],
          ),
      ]),
      if (gate['ic_claim'] != null) ...[
        const SizedBox(height: 14),
        const Text('التنفيذ العملي', style: TextStyle(fontWeight: FontWeight.bold)),
        ClaimTile(widget.module.claim(gate['ic_claim'] as String?)),
      ],
    ]);
  }

  bool _same(List<bool> a, List<bool> b) {
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  Widget _cell(String t, {bool bold = false}) => Padding(padding: const EdgeInsets.all(8), child: Text(t, textAlign: TextAlign.center, style: TextStyle(fontWeight: bold ? FontWeight.bold : null)));
}
