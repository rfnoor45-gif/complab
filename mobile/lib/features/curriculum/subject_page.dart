import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../core/app_state.dart';
import '../../data/curriculum_repository.dart';
import '../../data/models.dart';
import '../../data/modules_repository.dart';
import '../../data/models3d_repository.dart';
import '../../data/progress_store.dart';
import '../widgets/common.dart';

class _SubjectData {
  _SubjectData(this.subject, this.chapters, this.lessons, this.labs, this.questions, this.labs3d);
  final Subject? subject;
  final List<Chapter> chapters;
  final List<Lesson> lessons;
  final List<LabModule> labs;
  final int questions;
  final List<Model3d> labs3d;
}

class SubjectPage extends StatefulWidget {
  const SubjectPage({super.key, required this.subjectId});
  final String subjectId;
  @override
  State<SubjectPage> createState() => _SubjectPageState();
}

class _SubjectPageState extends State<SubjectPage> {
  late Future<_SubjectData> data = _load();

  Future<_SubjectData> _load() async {
    final r = CurriculumRepository.create();
    final s = await r.getSubject(widget.subjectId);
    final chapters = await r.getChapters(widget.subjectId);
    final lessons = await r.getLessons(widget.subjectId);
    final labs = s == null ? <LabModule>[] : await ModulesRepository.instance.forSubjectSlug(s.slug);
    final qs = await r.getQuestions(subjectId: widget.subjectId);
    final labs3d = s == null ? <Model3d>[] : await Models3dRepository.instance.forBook(s.slug);
    return _SubjectData(s, chapters, lessons, labs, qs.length, labs3d);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('المادة')),
    body: Async<_SubjectData>(
      future: data,
      builder: (c, d) {
        final prog = ProgressStore.instance;
        // lessons without a chapter are listed last
        final byChapter = <String?, List<Lesson>>{};
        for (final l in d.lessons) {
          (byChapter[l.chapterId] ??= []).add(l);
        }
        return ListView(padding: const EdgeInsets.all(16), children: [
          Text(d.subject?.name ?? '', style: Theme.of(c).textTheme.titleLarge),
          if ((d.subject?.description ?? '').isNotEmpty) Text(d.subject!.description),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            FilledButton.icon(onPressed: () => context.push('/assistant/${widget.subjectId}'), icon: const Icon(Icons.chat_bubble_outline), label: const Text('اسأل المساعد')),
            if (d.questions > 0) OutlinedButton.icon(onPressed: () => context.push('/quiz/${widget.subjectId}').then((_) => setState(() {})), icon: const Icon(Icons.quiz_outlined), label: Text('اختبار (${d.questions})')),
          ]),
          if (d.labs.isNotEmpty) ...[
            const SizedBox(height: 16),
            const Text('مختبرات تفاعلية', style: TextStyle(fontWeight: FontWeight.bold)),
            for (final m in d.labs) Card(child: ListTile(leading: const Icon(Icons.science_outlined), title: Text(m.title), trailing: const Icon(Icons.chevron_left), onTap: () => context.push('/lab/${m.id}'))),
          ],
          if (d.labs3d.isNotEmpty) ...[
            const SizedBox(height: 16),
            const Text('مختبر ثلاثي الأبعاد', style: TextStyle(fontWeight: FontWeight.bold)),
            for (final m in d.labs3d) Card(child: ListTile(leading: const Icon(Icons.view_in_ar_outlined), title: Text(m.title), subtitle: const Text('تفكيك وتجميع وتحديد الأجزاء'), trailing: const Icon(Icons.chevron_left), onTap: () => context.push('/lab3d/${m.id}'))),
          ],
          const SizedBox(height: 16),
          const Text('الفصول والدروس', style: TextStyle(fontWeight: FontWeight.bold)),
          for (final ch in d.chapters)
            if ((byChapter[ch.id] ?? []).isNotEmpty)
              ExpansionTile(
                title: Text('الفصل ${ch.number}: ${ch.title}'),
                children: [
                  for (final l in byChapter[ch.id]!)
                    ListTile(
                      dense: true,
                      leading: Icon(prog.lessonPercent(l.id) >= 100 ? Icons.check_circle : Icons.article_outlined, color: prog.lessonPercent(l.id) >= 100 ? Colors.greenAccent : null),
                      title: Text(l.title),
                      subtitle: l.pagesLabel.isEmpty ? null : Text(l.pagesLabel),
                      onTap: () => context.push('/lesson/${l.id}').then((_) => setState(() {})),
                    ),
                ],
              ),
          if (d.lessons.isEmpty) const Padding(padding: EdgeInsets.all(16), child: Text('لا توجد دروس منشورة لهذه المادة بعد.')),
          if (!AppState.supabaseConfigured) const SizedBox(height: 1),
        ]);
      },
    ),
  );
}
