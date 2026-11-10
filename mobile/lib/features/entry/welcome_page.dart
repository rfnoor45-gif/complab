import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../core/theme.dart';
import '../../data/developer_repository.dart';
import '../../data/stage_store.dart';

/// First screen: dark cinematic entry (perspective lab floor + drifting nodes), no dashboard.
class WelcomePage extends StatefulWidget {
  const WelcomePage({super.key});
  @override
  State<WelcomePage> createState() => _WelcomePageState();
}

class _WelcomePageState extends State<WelcomePage> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(seconds: 18))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.of(context).disableAnimations;
    if (reduce && _c.isAnimating) _c.stop();
    final hasStage = StageStore.instance.gradeId != null;
    return Scaffold(
      backgroundColor: Cyber.bg,
      body: Stack(children: [
        Positioned.fill(child: AnimatedBuilder(animation: _c, builder: (_, __) => CustomPaint(painter: _EntryPainter(_c.value)))),
        Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.center, end: Alignment.bottomCenter, colors: [Colors.transparent, Cyber.bg.withOpacity(.94)])))),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 14, 22, 24),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: const [
                Icon(Icons.circle, size: 8, color: Color(0xFF34D399)),
                SizedBox(width: 8),
                Text('SYSTEM ONLINE', style: TextStyle(fontSize: 10, letterSpacing: 2, color: Cyber.muted, fontFamily: 'monospace')),
              ]),
              const Spacer(),
              const Text('IMMERSIVE · COMPUTER LAB', style: TextStyle(fontSize: 11, letterSpacing: 2, color: Cyber.cyan, fontFamily: 'monospace')),
              const SizedBox(height: 6),
              ShaderMask(
                shaderCallback: (r) => const LinearGradient(colors: [Colors.white, Color(0xFF7DD3FC), Color(0xFF60A5FA)]).createShader(r),
                child: const Text('مختبر الحاسوب', style: TextStyle(fontSize: 46, fontWeight: FontWeight.w800, height: 1.15, color: Colors.white)),
              ),
              const SizedBox(height: 10),
              const Text('فكّك الأجهزة بيدك، المس كل قطعة، وشاهد كيف تعمل — بمجسّمات حقيقية وشرح تقني دقيق، مرتبطاً بكتابك المدرسي.', style: TextStyle(fontSize: 15.5, height: 1.9, color: Color(0xFFB6C8E2))),
              const SizedBox(height: 22),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))),
                  onPressed: () => context.go(hasStage ? '/' : '/stages'),
                  child: Text(hasStage ? 'متابعة ›' : 'ادخل المختبر ›', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                ),
              ),
              const SizedBox(height: 11),
              // Credit: shown once, here on the start screen (single source: assets/content/developer.json). Not repeated on other pages.
              Center(
                child: FutureBuilder<DeveloperInfo>(
                  future: DeveloperInfo.load(),
                  builder: (c, s) => Text(s.data?.credit ?? 'تصميم وتطوير : محمد عذال',
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: .2, color: Cyber.cyan)),
                ),
              ),
              const SizedBox(height: 8),
              const Center(child: Text('التعليم المهني · الحاسوب وتقنية المعلومات', style: TextStyle(fontSize: 11.5, color: Cyber.muted))),
            ]),
          ),
        ),
      ]),
    );
  }
}

class _EntryPainter extends CustomPainter {
  _EntryPainter(this.t);
  final double t;
  static final _rnd = math.Random(7);
  static final _nodes = List.generate(30, (_) => Offset(_rnd.nextDouble(), _rnd.nextDouble() * .62));

  @override
  void paint(Canvas canvas, Size s) {
    final hy = s.height * .58, vx = s.width / 2;
    final grid = Paint()..strokeWidth = 1;
    for (var i = -14; i <= 14; i++) {
      grid.color = Color.fromRGBO(34, 211, 238, math.max(0, .16 - i.abs() * .008));
      canvas.drawLine(Offset(vx + i * 14, hy), Offset(vx + i * s.width * .14, s.height), grid);
    }
    for (var k = 0; k < 12; k++) {
      final f = ((k + t * 12) % 12) / 12;
      grid.color = Color.fromRGBO(59, 130, 246, .05 + f * .16);
      final y = hy + (s.height - hy) * f * f;
      canvas.drawLine(Offset(0, y), Offset(s.width, y), grid);
    }
    final pts = [for (var i = 0; i < _nodes.length; i++) Offset(((_nodes[i].dx + t * (i.isEven ? 1 : -1) * .05) % 1) * s.width, (_nodes[i].dy + math.sin(t * math.pi * 2 + i) * .01) * s.height)];
    final link = Paint()..strokeWidth = 1;
    for (var i = 0; i < pts.length; i++) {
      for (var j = i + 1; j < pts.length; j++) {
        final d = (pts[i] - pts[j]).distance;
        if (d < 110) {
          link.color = Color.fromRGBO(34, 211, 238, .14 * (1 - d / 110));
          canvas.drawLine(pts[i], pts[j], link);
        }
      }
      canvas.drawCircle(pts[i], 1.4, Paint()..color = const Color(0xB37DD3FC));
    }
  }

  @override
  bool shouldRepaint(covariant _EntryPainter old) => old.t != t;
}
