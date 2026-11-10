import 'package:flutter/material.dart';
import '../../data/curriculum_repository.dart';
import '../../data/models.dart';
import '../../data/progress_store.dart';
import '../widgets/common.dart';

class QuizPage extends StatefulWidget {
  const QuizPage({super.key, required this.subjectId});
  final String subjectId;
  @override
  State<QuizPage> createState() => _QuizPageState();
}

class _QuizPageState extends State<QuizPage> {
  late final Future<List<QuizQuestion>> qs = CurriculumRepository.create().getQuestions(subjectId: widget.subjectId);
  int i = 0, correct = 0;
  int? picked;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('اختبار')),
    body: Async<List<QuizQuestion>>(
      future: qs,
      builder: (c, list) {
        if (list.isEmpty) return const Center(child: Text('لا توجد أسئلة لهذه المادة بعد.'));
        if (i >= list.length) {
          return Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text('النتيجة: $correct من ${list.length}', style: Theme.of(c).textTheme.headlineSmall),
            const SizedBox(height: 16),
            FilledButton(onPressed: () => setState(() { i = 0; correct = 0; picked = null; }), child: const Text('إعادة الاختبار')),
          ])));
        }
        final q = list[i];
        final answered = picked != null;
        return ListView(padding: const EdgeInsets.all(16), children: [
          LinearProgressIndicator(value: i / list.length),
          const SizedBox(height: 6),
          Text('السؤال ${i + 1} من ${list.length}', style: const TextStyle(fontSize: 12)),
          const SizedBox(height: 12),
          Text(q.stem, style: const TextStyle(fontSize: 17, height: 1.7)),
          const SizedBox(height: 12),
          for (var k = 0; k < q.options.length; k++)
            Card(
              color: !answered ? null : k == q.answer ? const Color(0xFF14532D) : k == picked ? const Color(0xFF7F1D1D) : null,
              child: ListTile(
                title: Text(q.options[k]),
                onTap: answered ? null : () async {
                  setState(() { picked = k; if (k == q.answer) correct++; });
                  await ProgressStore.instance.recordAnswer(q.id, k, k == q.answer);
                },
              ),
            ),
          if (answered) ...[
            const SizedBox(height: 8),
            Text(picked == q.answer ? 'إجابة صحيحة  (+10 XP عند أول إجابة صحيحة لهذا السؤال)' : 'إجابة خاطئة', style: const TextStyle(fontWeight: FontWeight.bold)),
            if (q.explanation.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(q.explanation, style: const TextStyle(height: 1.6))),
            const SizedBox(height: 8),
            SourceChip('${q.sourceBook} — ص ${q.page}'),
            const SizedBox(height: 12),
            FilledButton(onPressed: () => setState(() { i++; picked = null; }), child: Text(i + 1 >= list.length ? 'عرض النتيجة' : 'السؤال التالي')),
          ],
        ]);
      },
    ),
  );
}
