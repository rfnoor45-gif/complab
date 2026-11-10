import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../core/theme.dart';
import '../../data/curriculum_repository.dart';
import '../../data/models.dart';
import '../../data/stage_store.dart';
import '../widgets/common.dart';
import '../widgets/cyber.dart';

/// Stage selection. The stages listed are exactly the grades in the curriculum database (no invented ones).
/// Choosing one saves it and opens that stage's library.
class StagePage extends StatelessWidget {
  const StagePage({super.key});

  static const _accents = [Cyber.cyan, Cyber.blue, Cyber.violet];

  Future<void> _choose(BuildContext context, Grade g) async {
    await StageStore.instance.select(g.id);
    if (context.mounted) context.go('/');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: CyberBackdrop(
      child: SafeArea(
        child: Async<List<Grade>>(
          future: CurriculumRepository.create().getGrades(),
          builder: (c, grades) => ListView(padding: const EdgeInsets.fromLTRB(18, 22, 18, 24), children: [
            const Text('STEP 01 / SELECT STAGE', style: TextStyle(fontSize: 11, letterSpacing: 2, color: Cyber.cyan, fontFamily: 'monospace')),
            const SizedBox(height: 4),
            const Text('اختر مرحلتك الدراسية', style: TextStyle(fontSize: 25, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            const Text('هذه هي الصفوف الموجودة فعلاً في منهج «الحاسوب وتقنية المعلومات». اختيارك يُحفظ، وتُفتح لك مكتبة هذه المرحلة فقط.', style: TextStyle(color: Cyber.muted, height: 1.7, fontSize: 13)),
            const SizedBox(height: 16),
            for (var i = 0; i < grades.length; i++) _card(context, grades[i], _accents[i % _accents.length], i + 1),
            const SizedBox(height: 8),
            const Text('لا توجد في قاعدة المنهج مراحل متوسطة أو إعدادية؛ المعروض هو ما هو متوفر من الكتب فقط.', style: TextStyle(color: Cyber.muted, fontSize: 12)),
          ]),
        ),
      ),
    ),
  );

  Widget _card(BuildContext context, Grade g, Color accent, int n) {
    final selected = StageStore.instance.gradeId == g.id;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        borderRadius: BorderRadius.circular(22),
        onTap: () => _choose(context, g),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: selected ? accent : accent.withOpacity(.45), width: selected ? 2 : 1),
            gradient: LinearGradient(begin: Alignment.topRight, end: Alignment.bottomLeft, colors: [accent.withOpacity(.22), Cyber.bg]),
          ),
          child: Row(children: [
            Text(n.toString().padLeft(2, '0'), style: TextStyle(fontSize: 38, fontWeight: FontWeight.w800, color: accent, fontFamily: 'monospace')),
            const SizedBox(width: 16),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(g.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              FutureBuilder<List<Subject>>(
                future: CurriculumRepository.create().getSubjects(g.id),
                builder: (c, snap) => Text(snap.hasData ? '${snap.data!.length} ${snap.data!.length == 1 ? 'كتاب' : 'كتب'}' : '…', style: const TextStyle(color: Cyber.muted, fontSize: 12.5)),
              ),
            ])),
            selected
                ? Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3), decoration: BoxDecoration(color: accent, borderRadius: BorderRadius.circular(12)), child: const Text('مرحلتك الحالية', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.black)))
                : Icon(Icons.chevron_left, color: accent, size: 28),
          ]),
        ),
      ),
    );
  }
}
