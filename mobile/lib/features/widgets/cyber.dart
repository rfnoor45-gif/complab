import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../core/theme.dart';

/// Page background: deep gradient with a faint engineering grid and two soft glows (no blur: cheap on mid-range Android).
class CyberBackdrop extends StatelessWidget {
  const CyberBackdrop({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Stack(children: [
    Positioned.fill(child: CustomPaint(painter: _GridPainter())),
    child,
  ]);
}

class _GridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = Cyber.bg);
    canvas.drawCircle(Offset(size.width * .9, 0), size.width * .8,
        Paint()..shader = const RadialGradient(colors: [Color(0x2422D3EE), Color(0x0022D3EE)]).createShader(Rect.fromCircle(center: Offset(size.width * .9, 0), radius: size.width * .8)));
    canvas.drawCircle(Offset(0, size.height), size.width * .8,
        Paint()..shader = const RadialGradient(colors: [Color(0x228B5CF6), Color(0x008B5CF6)]).createShader(Rect.fromCircle(center: Offset(0, size.height), radius: size.width * .8)));
    final p = Paint()..color = const Color(0x0F4CC9FF)..strokeWidth = 1;
    for (double x = 0; x < size.width; x += 36) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), p);
    }
    for (double y = 0; y < size.height; y += 36) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// Circular progress used for rank (XP) and subject progress.
class ProgressRing extends StatelessWidget {
  const ProgressRing({super.key, required this.progress, this.size = 48, this.stroke = 4, this.color = Cyber.cyan, this.child});
  final double progress;
  final double size, stroke;
  final Color color;
  final Widget? child;
  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: CustomPaint(painter: _RingPainter(progress.clamp(0, 1).toDouble(), stroke, color), child: Center(child: child)),
  );
}

class _RingPainter extends CustomPainter {
  _RingPainter(this.p, this.w, this.color);
  final double p, w;
  final Color color;
  @override
  void paint(Canvas canvas, Size s) {
    final rect = Rect.fromLTWH(w / 2, w / 2, s.width - w, s.height - w);
    canvas.drawArc(rect, 0, math.pi * 2, false, Paint()..style = PaintingStyle.stroke..strokeWidth = w..color = const Color(0x478197B5));
    if (p > 0) {
      canvas.drawArc(rect, -math.pi / 2, math.pi * 2 * p, false, Paint()..style = PaintingStyle.stroke..strokeWidth = w..strokeCap = StrokeCap.round..color = color);
    }
  }

  @override
  bool shouldRepaint(covariant _RingPainter o) => o.p != p || o.color != color || o.w != w;
}

/// Entry card to a laboratory: gradient + one glow, icon, tags. Replaces plain list tiles for "go and experiment" actions.
class PortalCard extends StatelessWidget {
  const PortalCard({super.key, required this.title, required this.subtitle, required this.icon, required this.tags, required this.onTap, this.accent = Cyber.cyan, this.done = false});
  final String title, subtitle;
  final IconData icon;
  final List<String> tags;
  final VoidCallback onTap;
  final Color accent;
  final bool done;
  @override
  Widget build(BuildContext context) => SizedBox(
    width: 164,
    height: 208,
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: onTap,
        child: Ink(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: Cyber.line2),
            gradient: LinearGradient(begin: Alignment.topRight, end: Alignment.bottomLeft, colors: [accent.withOpacity(.22), Cyber.bg2]),
            boxShadow: [BoxShadow(color: accent.withOpacity(.12), blurRadius: 22)],
          ),
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(icon, size: 44, color: accent),
              const Spacer(),
              if (done) const Icon(Icons.check_circle, color: Cyber.ok, size: 20),
            ]),
            const Spacer(),
            Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700, height: 1.3)),
            const SizedBox(height: 2),
            Text(subtitle, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, color: Cyber.muted)),
            const SizedBox(height: 8),
            Wrap(spacing: 5, children: [for (final t in tags) _Tag(t, accent)]),
          ]),
        ),
      ),
    ),
  );
}

class _Tag extends StatelessWidget {
  const _Tag(this.t, this.c);
  final String t;
  final Color c;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
    decoration: BoxDecoration(borderRadius: BorderRadius.circular(10), border: Border.all(color: c.withOpacity(.5))),
    child: Text(t, style: TextStyle(fontSize: 10, color: c, fontFamily: 'monospace')),
  );
}

/// Wide call-to-action used inside lessons to enter the 3D lab mapped to that lesson.
class LabBanner extends StatelessWidget {
  const LabBanner({super.key, required this.title, required this.onTap});
  final String title;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: InkWell(
      borderRadius: BorderRadius.circular(20),
      onTap: onTap,
      child: Ink(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: Cyber.line2),
          gradient: const LinearGradient(begin: Alignment.topRight, end: Alignment.bottomLeft, colors: [Color(0x4022D3EE), Cyber.bg2]),
          boxShadow: const [BoxShadow(color: Color(0x2222D3EE), blurRadius: 26)],
        ),
        child: Row(children: [
          const Icon(Icons.view_in_ar_outlined, size: 40, color: Cyber.cyan),
          const SizedBox(width: 14),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('◈ مجسّم تفاعلي مرتبط بهذا الدرس', style: TextStyle(fontSize: 11.5, color: Cyber.cyan, fontFamily: 'monospace')),
            const SizedBox(height: 2),
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const Text('فكّك، حدّد الأجزاء، شغّل المحاكاة واسأل المعلّم', style: TextStyle(fontSize: 12, color: Cyber.muted)),
          ])),
          const Icon(Icons.chevron_left, color: Cyber.cyan),
        ]),
      ),
    ),
  );
}
