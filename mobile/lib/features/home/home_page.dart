import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../core/app_state.dart';
import '../../core/theme.dart';
import '../../data/curriculum_repository.dart';
import '../../data/models.dart';
import '../../data/models3d_repository.dart';
import '../../data/modules_repository.dart';
import '../../data/progress_store.dart';
import '../../data/stage_store.dart';
import '../widgets/common.dart';
import '../widgets/cyber.dart';
import '../profile/profile_view.dart';
import '../books/books_page.dart';

const _netSlugs = {'comm-networks-g1', 'computer-networks-g2', 'internet-lab-g3'};
const _logicSlug = 'logic-design-g2';
const _hubSlugs = {'comm-networks-g1', 'computer-networks-g2', 'internet-lab-g3'}; // every stage has its networks hub (stage 3: «مختبر وشبكات الإنترنت»)

class _HomeData {
  _HomeData(this.stage, this.subjects, this.models, this.mods);
  final Grade? stage; // the stage the student chose (null only if the saved id no longer exists)
  final List<Subject> subjects; // books of that stage only
  final List<Model3d> models; // 3D labs whose book belongs to the stage
  final List<LabModule> mods;
}

/// Three destinations in one consistent shell: the lab station (dashboard), the curriculum map, and the student profile.
class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int tab = 0;
  late final Future<_HomeData> data = _load();

  Future<_HomeData> _load() async {
    final repo = CurriculumRepository.create();
    final grades = await repo.getGrades();
    final id = StageStore.instance.gradeId;
    final matches = grades.where((g) => g.id == id);
    final stage = matches.isEmpty ? null : matches.first;
    final subjects = stage == null ? <Subject>[] : await repo.getSubjects(stage.id);
    final slugs = subjects.map((s) => s.slug).toSet();
    final m = (await Models3dRepository.instance.all()).where((x) => slugs.contains(x.bookSlug)).toList();
    final l = (await ModulesRepository.instance.all()).where((x) => slugs.contains(x.subjectSlug)).toList();
    return _HomeData(stage, subjects, m, l);
  }

  /// XP / progress live in ProgressStore (not a Listenable), so refresh when a pushed page returns.
  void _open(String path) => context.push(path).then((_) {
    if (mounted) setState(() {});
  });

  @override
  Widget build(BuildContext context) => Scaffold(
    body: CyberBackdrop(
      child: SafeArea(
        bottom: false,
        child: Async<_HomeData>(
          future: data,
          builder: (c, d) => AnimatedSwitcher(
            duration: const Duration(milliseconds: 220),
            child: KeyedSubtree(key: ValueKey(tab), child: tab == 0 ? _station(d) : tab == 1 ? _curriculum(d) : tab == 2 ? const BooksTab() : ProfileView(onOpenAccount: () => _open('/auth'))),
          ),
        ),
      ),
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: tab,
      onDestinationSelected: (i) => setState(() => tab = i),
      destinations: const [
        NavigationDestination(icon: Icon(Icons.hub_outlined), selectedIcon: Icon(Icons.hub), label: 'المحطة'),
        NavigationDestination(icon: Icon(Icons.local_library_outlined), selectedIcon: Icon(Icons.local_library), label: 'المكتبة'),
        NavigationDestination(icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book), label: 'الكتب'),
        NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'ملفي'),
      ],
    ),
  );

  Widget _header(String title) {
    final p = ProgressStore.instance;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
      child: Row(children: [
        Expanded(child: Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800))),
        if (AppState.supabaseConfigured) IconButton(tooltip: 'الحساب', icon: const Icon(Icons.account_circle_outlined), onPressed: () => _open('/auth')),
        InkWell(
          borderRadius: BorderRadius.circular(24),
          onTap: () => setState(() => tab = 3),
          child: Container(
            padding: const EdgeInsetsDirectional.fromSTEB(12, 3, 4, 3),
            decoration: BoxDecoration(color: Cyber.panel, borderRadius: BorderRadius.circular(24), border: Border.all(color: Cyber.line)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Text('${p.xp} XP', style: const TextStyle(fontSize: 12, color: Cyber.cyan, fontFamily: 'monospace', fontWeight: FontWeight.w700)),
              const SizedBox(width: 8),
              ProgressRing(progress: p.levelProgress, size: 32, stroke: 3.5, child: Text('${p.level}', style: const TextStyle(fontSize: 12, fontFamily: 'monospace'))),
            ]),
          ),
        ),
      ]),
    );
  }

  Widget _station(_HomeData d) {
    final p = ProgressStore.instance;
    final labs3d = d.models;
    final tags = {'cpu_cycle': 'SIM', 'logic_gates': 'LAB', 'topologies': 'LAB', 'osi_layers': 'SIM'};
    return ListView(padding: const EdgeInsets.only(bottom: 24), children: [
      _header('مختبر الحاسوب'),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: Cyber.line2),
            gradient: const RadialGradient(center: Alignment(.7, -.5), radius: 1.3, colors: [Color(0x3322D3EE), Cyber.bg]),
            boxShadow: const [BoxShadow(color: Color(0x1422D3EE), blurRadius: 40)],
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('LIVE · ${(d.stage?.name ?? 'LAB').toUpperCase()}', style: const TextStyle(fontSize: 11, letterSpacing: 1.4, color: Cyber.cyan, fontFamily: 'monospace')),
            const SizedBox(height: 6),
            Text(labs3d.isEmpty ? 'لا توجد مختبرات ثلاثية الأبعاد لكتب هذه المرحلة بعد' : 'ادخل ${labs3d.first.title}: فكّك، المس القطع، وشاهد كيف تعمل', style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800, height: 1.35)),
            const SizedBox(height: 14),
            if (labs3d.isNotEmpty) Row(children: [
              FilledButton.icon(onPressed: () => _open('/lab3d/${labs3d.first.id}'), icon: const Icon(Icons.view_in_ar), label: const Text('ادخل المختبر')),
            ]),
          ]),
        ),
      ),
      const SizedBox(height: 14),
      _strip([('${p.level}', p.rank), ('${p.lessonsCompleted}', 'دروس'), ('${p.questionsCorrect}/${p.questionsAnswered}', 'إجابات صحيحة')]),
      const Padding(padding: EdgeInsets.fromLTRB(16, 18, 16, 8), child: Text('بوابات المختبر', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15))),
      SizedBox(
        height: 212,
        child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 16), children: [
          for (final m in labs3d)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 12),
              child: PortalCard(
                title: m.title,
                subtitle: m.id == 'cpu_lab' ? 'تفكيك • محاكاة • ALU' : 'فكّ الحاسوب قطعة قطعة',
                icon: m.id == 'cpu_lab' ? Icons.memory : Icons.dashboard_customize_outlined,
                tags: const ['3D', 'SIM'],
                accent: m.id == 'cpu_lab' ? Cyber.cyan : Cyber.blue,
                onTap: () => _open('/lab3d/${m.id}'),
              ),
            ),
          for (final m in d.mods)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 12),
              child: PortalCard(
                title: m.title,
                subtitle: m.kind == 'osi' ? 'أرسل بيانات عبر الطبقات' : m.kind == 'logic_gates' ? 'بوابات وجداول صدق حيّة' : m.kind == 'topologies' ? 'اقطع وصلة وشاهد الأثر' : 'خطوة بخطوة',
                icon: m.kind == 'osi' ? Icons.layers_outlined : m.kind == 'logic_gates' ? Icons.memory_outlined : m.kind == 'topologies' ? Icons.hub_outlined : Icons.developer_board,
                tags: [tags[m.id] ?? 'LAB'],
                accent: Cyber.violet,
                onTap: () => _open('/lab/${m.id}'),
              ),
            ),
          // Networking lab: only for the stage whose book teaches networking (the slug selects the device/protocol profile).
          for (final slug in d.subjects.map((x) => x.slug).where(_netSlugs.contains))
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 12),
              child: PortalCard(
                title: 'مختبر الشبكات',
                subtitle: 'ابنِ شبكة ووصّلها وأرسل بيانات فعلاً',
                icon: Icons.lan_outlined,
                tags: const ['SIM'],
                accent: Cyber.blue,
                onTap: () => _open('/netlab/$slug'),
              ),
            ),
          // Topic lab (stages 1 and 2): one interactive scene per topic of the networking book.
          for (final slug in d.subjects.map((x) => x.slug).where(_hubSlugs.contains))
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 12),
              child: PortalCard(
                title: 'مختبر الشبكات والاتصالات',
                subtitle: 'مشهد تفاعلي لكل موضوع في كتابك',
                icon: Icons.cell_tower,
                tags: const ['SIM'],
                accent: Cyber.cyan,
                onTap: () => _open('/nethub/$slug'),
              ),
            ),
          // Logic-circuit editor/simulator: only for the stage whose book teaches logic design.
          if (d.subjects.any((x) => x.slug == _logicSlug))
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 12),
              child: PortalCard(
                title: 'محرر الدوائر المنطقية',
                subtitle: 'ابنِ دوائرك بنفسك • جدول ومعادلة حيّان • تمارين',
                icon: Icons.account_tree_outlined,
                tags: const ['SIM'],
                accent: Cyber.violet,
                onTap: () => _open('/logiclab'),
              ),
            ),
        ]),
      ),
      if (!AppState.supabaseConfigured)
        const Padding(padding: EdgeInsets.fromLTRB(16, 14, 16, 0), child: Text('يُحفظ التقدّم ونقاط الخبرة على هذا الجهاز فقط.', style: TextStyle(fontSize: 12, color: Cyber.muted))),
    ]);
  }

  Widget _strip(List<(String, String)> items) => Container(
    margin: const EdgeInsets.symmetric(horizontal: 16),
    decoration: const BoxDecoration(border: Border.symmetric(horizontal: BorderSide(color: Cyber.line))),
    child: Row(children: [
      for (var i = 0; i < items.length; i++)
        Expanded(child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(border: i == 0 ? null : const BorderDirectional(start: BorderSide(color: Cyber.line))),
          child: Column(children: [
            Text(items[i].$1, style: const TextStyle(fontSize: 18, fontFamily: 'monospace', fontWeight: FontWeight.w700)),
            Text(items[i].$2, style: const TextStyle(fontSize: 12, color: Cyber.muted)),
          ]),
        )),
    ]),
  );

  Widget _curriculum(_HomeData d) {
    const accents = [Cyber.cyan, Cyber.blue, Cyber.violet];
    return ListView(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), children: [
      Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Row(children: [
        Expanded(child: Text('مكتبة ${d.stage?.name ?? ''}', style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800))),
      ])),
      if (d.subjects.isEmpty) const Text('لا توجد كتب لهذه المرحلة.'),
      for (var i = 0; i < d.subjects.length; i++)
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: () => _open('/subject/${d.subjects[i].id}'),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Cyber.panel, borderRadius: BorderRadius.circular(18), border: Border.all(color: Cyber.line)),
              child: Row(children: [
                Container(
                  width: 62,
                  height: 82,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: const BorderRadiusDirectional.only(topStart: Radius.circular(4), bottomStart: Radius.circular(4), topEnd: Radius.circular(12), bottomEnd: Radius.circular(12)),
                    border: Border.all(color: accents[i % 3].withOpacity(.5)),
                    gradient: LinearGradient(begin: Alignment.topRight, end: Alignment.bottomLeft, colors: [accents[i % 3].withOpacity(.35), Cyber.bg]),
                  ),
                  child: Icon(Icons.menu_book_outlined, color: accents[i % 3], size: 28),
                ),
                const SizedBox(width: 14),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(d.subjects[i].name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
                  if (d.subjects[i].description.isNotEmpty) Text(d.subjects[i].description, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Cyber.muted, fontSize: 12.5)),
                ])),
                const Icon(Icons.chevron_left),
              ]),
            ),
          ),
        ),
    ]);
  }
}
