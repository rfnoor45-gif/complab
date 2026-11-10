import 'package:flutter/material.dart';
import '../../data/curriculum_repository.dart';
import '../../data/lesson_reader.dart';
import 'package:go_router/go_router.dart';
import '../../data/models.dart';
import '../../data/models3d_repository.dart';
import '../../data/progress_store.dart';
import '../widgets/common.dart';
import '../widgets/cyber.dart';

class LessonPage extends StatefulWidget {
  const LessonPage({super.key, required this.lessonId});
  final String lessonId;
  @override
  State<LessonPage> createState() => _LessonPageState();
}

class _LessonPageState extends State<LessonPage> {
  final reader = LessonReader();
  final scroll = ScrollController();
  late final Future<(Lesson?, List<LessonBlock>)> data = _load();
  List<Model3d> labs3d = const [];
  bool done = false;

  Future<(Lesson?, List<LessonBlock>)> _load() async {
    final r = CurriculumRepository.create();
    final l = await r.getLesson(widget.lessonId);
    final b = await r.getBlocks(widget.lessonId);
    if (b.isNotEmpty) ProgressStore.instance.setLesson(widget.lessonId, 10);
    if (l != null) {
      final s = await r.getSubject(l.subjectId);
      final found = s == null ? <Model3d>[] : await Models3dRepository.instance.forLesson(s.slug, l.pageStart, l.pageEnd);
      if (mounted) setState(() => labs3d = found);
    }
    return (l, b);
  }

  @override
  void initState() {
    super.initState();
    scroll.addListener(() {
      if (!scroll.hasClients || scroll.position.maxScrollExtent <= 0) return;
      final pct = (scroll.offset / scroll.position.maxScrollExtent * 90).clamp(0, 90).toDouble();
      ProgressStore.instance.setLesson(widget.lessonId, pct);
    });
  }

  @override
  void dispose() {
    reader.dispose();
    scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('الدرس')),
    body: Async<(Lesson?, List<LessonBlock>)>(
      future: data,
      builder: (c, d) {
        final lesson = d.$1;
        final blocks = d.$2;
        return Column(children: [
          Expanded(child: ListView(controller: scroll, padding: const EdgeInsets.all(16), children: [
            Text(lesson?.title ?? '', style: Theme.of(c).textTheme.titleLarge),
            if ((lesson?.pagesLabel ?? '').isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Align(alignment: AlignmentDirectional.centerStart, child: SourceChip('من الكتاب المدرسي — ${lesson!.pagesLabel}'))),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(color: const Color(0xFF3A2E10), borderRadius: BorderRadius.circular(12)),
              child: const Text('هذا النص مستخرج آلياً من صفحات الكتاب (OCR) وقد يحتوي أخطاء. الجداول والرسومات والمخططات غير مضمّنة هنا؛ ارجع إلى الكتاب المطبوع للتأكد.', style: TextStyle(fontSize: 12.5)),
            ),
            for (final m in labs3d) LabBanner(title: m.title, onTap: () => context.push('/lab3d/${m.id}')),
            const SizedBox(height: 12),
            if (blocks.isEmpty) const Text('لا يوجد نص منشور لهذا الدرس (محتواه جداول أو رسومات أو لم تتأكد جودة استخراجه).'),
            for (var i = 0; i < blocks.length; i++) ...[
              ListenableBuilder(
                listenable: reader,
                builder: (_, __) => Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: reader.playing && reader.index == i ? const Color(0xFF16435A) : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(blocks[i].text, style: const TextStyle(height: 1.8, fontSize: 16)),
                    if (blocks[i].pagesLabel.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(blocks[i].pagesLabel, style: const TextStyle(fontSize: 12, color: Colors.white54))),
                    if (blocks[i].visual) const Padding(padding: EdgeInsets.only(top: 4), child: Text('⚠ يشير هذا المقطع إلى شكل أو جدول غير مضمّن.', style: TextStyle(fontSize: 12, color: Colors.amber))),
                  ]),
                ),
              ),
            ],
            const SizedBox(height: 16),
            if (blocks.isNotEmpty) FilledButton.icon(
              onPressed: done ? null : () async {
                await ProgressStore.instance.setLesson(widget.lessonId, 100);
                if (mounted) setState(() => done = true);
              },
              icon: Icon(done || ProgressStore.instance.lessonPercent(widget.lessonId) >= 100 ? Icons.check : Icons.flag_outlined),
              label: Text(done || ProgressStore.instance.lessonPercent(widget.lessonId) >= 100 ? 'تم إكمال الدرس' : 'أنهيت قراءة الدرس'),
            ),
          ])),
          if (blocks.isNotEmpty) SafeArea(child: ListenableBuilder(
            listenable: reader,
            builder: (_, __) => Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              child: reader.available
                  ? Row(children: [
                      IconButton.filled(
                        tooltip: reader.playing ? 'إيقاف' : 'استماع',
                        icon: Icon(reader.playing ? Icons.stop : Icons.volume_up),
                        onPressed: () => reader.playing ? reader.stop() : reader.start(blocks.map((b) => b.text).toList()),
                      ),
                      const SizedBox(width: 10),
                      Text(reader.playing ? 'فقرة ${reader.index + 1} من ${reader.total}' : 'استماع إلى الشرح'),
                    ])
                  : const Text('لا يتوفر صوت عربي على هذا الجهاز. ثبّت حزمة صوت عربية من إعدادات النظام.', style: TextStyle(fontSize: 12.5)),
            ),
          )),
        ]);
      },
    ),
  );
}
