import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../data/curriculum_repository.dart';
import '../../data/models.dart';
import '../widgets/common.dart';

class GradePage extends StatelessWidget {
  const GradePage({super.key, required this.gradeId});
  final String gradeId;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('المواد')),
    body: Async<List<Subject>>(
      future: CurriculumRepository.create().getSubjects(gradeId),
      builder: (c, subjects) => subjects.isEmpty
          ? const Center(child: Text('لا توجد مواد لهذه المرحلة.'))
          : ListView(padding: const EdgeInsets.all(16), children: [
              for (final s in subjects)
                Card(child: ListTile(
                  leading: const Icon(Icons.menu_book_outlined),
                  title: Text(s.name),
                  subtitle: s.description.isEmpty ? null : Text(s.description),
                  trailing: const Icon(Icons.chevron_left),
                  onTap: () => context.push('/subject/${s.id}'),
                )),
            ]),
    ),
  );
}
