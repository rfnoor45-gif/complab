import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../data/modules_repository.dart';
import 'lab_widgets.dart';

/// Node positions (0..1 square) and links for each topology. Purely schematic; the text beside it is from the book.
({List<Offset> nodes, List<(int, int)> links}) layout(String id) {
  switch (id) {
    case 'bus':
      return (nodes: [for (var i = 0; i < 5; i++) Offset(0.1 + i * 0.2, 0.7)], links: [for (var i = 0; i < 4; i++) (i, i + 1)]);
    case 'ring':
      final n = [for (var i = 0; i < 6; i++) Offset(0.5 + 0.36 * math.cos(i * math.pi / 3), 0.5 + 0.36 * math.sin(i * math.pi / 3))];
      return (nodes: n, links: [for (var i = 0; i < 6; i++) (i, (i + 1) % 6)]);
    case 'star':
      final n = <Offset>[for (var i = 0; i < 6; i++) Offset(0.5 + 0.38 * math.cos(i * math.pi / 3), 0.5 + 0.38 * math.sin(i * math.pi / 3))];
      n.add(const Offset(0.5, 0.5));
      return (nodes: n, links: [for (var i = 0; i < 6; i++) (i, 6)]);
    case 'tree':
      return (
        nodes: const [Offset(0.5, 0.12), Offset(0.28, 0.45), Offset(0.72, 0.45), Offset(0.15, 0.82), Offset(0.42, 0.82), Offset(0.58, 0.82), Offset(0.85, 0.82)],
        links: const [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (2, 6)],
      );
    default: // mesh
      final n = [for (var i = 0; i < 5; i++) Offset(0.5 + 0.38 * math.cos(i * 2 * math.pi / 5 - math.pi / 2), 0.5 + 0.38 * math.sin(i * 2 * math.pi / 5 - math.pi / 2))];
      return (nodes: n, links: [for (var i = 0; i < 5; i++) for (var j = i + 1; j < 5; j++) (i, j)]);
  }
}

class _TopoPainter extends CustomPainter {
  _TopoPainter(this.id, this.effect);
  final String id;
  final String? effect; // null | all_down | one_isolated | rerouted
  @override
  void paint(Canvas canvas, Size size) {
    final l = layout(id);
    Offset p(int i) => Offset(l.nodes[i].dx * size.width, l.nodes[i].dy * size.height);
    final down = effect == 'all_down';
    final okColor = down ? Colors.redAccent : const Color(0xFF20C5F4);
    final line = Paint()..strokeWidth = 2.5..color = okColor;
    if (id == 'bus') {
      canvas.drawLine(Offset(0.05 * size.width, 0.7 * size.height), Offset(0.95 * size.width, 0.7 * size.height), line..strokeWidth = 4);
    }
    for (final (a, b) in l.links) {
      if (id == 'bus') continue;
      final cut = (effect == 'one_isolated' && (a == 0 || b == 0) && id == 'star') || (effect == 'rerouted' && a == 0 && b == 1);
      final paint = Paint()..strokeWidth = 2.5..color = cut ? Colors.redAccent : (down ? Colors.redAccent : (effect == 'rerouted' ? Colors.greenAccent : okColor));
      if (cut) {
        canvas.drawLine(p(a), Offset.lerp(p(a), p(b), 0.45)!, paint);
        canvas.drawLine(Offset.lerp(p(a), p(b), 0.55)!, p(b), paint);
      } else {
        canvas.drawLine(p(a), p(b), paint);
      }
    }
    for (var i = 0; i < l.nodes.length; i++) {
      final isHub = id == 'star' && i == 6;
      final isolated = effect == 'one_isolated' && i == 0;
      canvas.drawCircle(p(i), isHub ? 16 : 12, Paint()..color = (down || isolated) ? Colors.redAccent : (isHub ? const Color(0xFFFBBF24) : const Color(0xFF1E3A4F)));
      canvas.drawCircle(p(i), isHub ? 16 : 12, Paint()..style = PaintingStyle.stroke..strokeWidth = 2..color = Colors.white70);
    }
  }

  @override
  bool shouldRepaint(_TopoPainter o) => o.id != id || o.effect != effect;
}

class TopologyLab extends StatefulWidget {
  const TopologyLab({super.key, required this.module});
  final LabModule module;
  @override
  State<TopologyLab> createState() => _TopologyLabState();
}

class _TopologyLabState extends State<TopologyLab> {
  int t = 0;
  int? scenario;

  @override
  Widget build(BuildContext context) {
    final tops = (widget.module.raw['topologies'] as List).cast<Map<String, dynamic>>();
    final top = tops[t];
    final scs = (top['scenarios'] as List).cast<Map<String, dynamic>>();
    final sc = scenario == null ? null : scs[scenario!];
    List<String> ids(String k) => (top[k] as List).cast<String>();
    Widget section(String title, List<String> claimIds) => claimIds.isEmpty
        ? const SizedBox.shrink()
        : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const SizedBox(height: 10),
            Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
            for (final id in claimIds) ClaimTile(widget.module.claim(id)),
          ]);
    return ListView(padding: const EdgeInsets.all(16), children: [
      Text(widget.module.intro, style: const TextStyle(height: 1.6)),
      CaveatBox(widget.module.caveat),
      Wrap(spacing: 8, children: [for (var k = 0; k < tops.length; k++) ChoiceChip(label: Text(tops[k]['ar'] as String), selected: t == k, onSelected: (_) => setState(() { t = k; scenario = null; }))]),
      const SizedBox(height: 10),
      Text('${top['ar']} — ${top['en']}', style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 8),
      AspectRatio(aspectRatio: 1.5, child: CustomPaint(painter: _TopoPainter(top['id'] as String, sc?['effect'] as String?))),
      const Text('رسم توضيحي مبسّط من إعدادنا، وليس نسخة من أشكال الكتاب.', style: TextStyle(fontSize: 12)),
      if (scs.isNotEmpty) ...[
        const SizedBox(height: 8),
        Wrap(spacing: 8, children: [
          for (var k = 0; k < scs.length; k++) FilterChip(label: Text(scs[k]['label'] as String), selected: scenario == k, onSelected: (v) => setState(() => scenario = v ? k : null)),
        ]),
        if (sc != null) ClaimTile(widget.module.claim(sc['claim'] as String?)),
      ],
      section('الوصف', ids('desc')),
      section('المزايا', ids('adv')),
      section('العيوب', ids('dis')),
    ]);
  }
}
