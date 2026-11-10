import 'package:go_router/go_router.dart';
import '../features/home/home_page.dart';
import '../features/curriculum/grade_page.dart';
import '../features/curriculum/subject_page.dart';
import '../features/lesson/lesson_page.dart';
import '../features/quiz/quiz_page.dart';
import '../features/labs/lab_page.dart';
import '../features/assistant/assistant_page.dart';
import '../features/auth/auth_page.dart';
import '../features/lab3d/lab3d_page.dart';
import '../features/netlab/netlab_page.dart';
import '../features/nethub/nethub_page.dart';
import '../features/logiclab/logiclab_page.dart';
import '../features/entry/welcome_page.dart';
import '../features/entry/stage_page.dart';
import '../data/stage_store.dart';

GoRouter createRouter() => GoRouter(
  initialLocation: '/welcome',
  // The library needs a stage: without a saved one the student is sent to stage selection.
  redirect: (context, state) => state.matchedLocation == '/' && StageStore.instance.gradeId == null ? '/stages' : null,
  routes: [
    GoRoute(path: '/welcome', builder: (_, __) => const WelcomePage()),
    GoRoute(path: '/stages', builder: (_, __) => const StagePage()),
    GoRoute(path: '/', builder: (_, __) => const HomePage()),
    GoRoute(path: '/grade/:id', builder: (_, s) => GradePage(gradeId: s.pathParameters['id']!)),
    GoRoute(path: '/subject/:id', builder: (_, s) => SubjectPage(subjectId: s.pathParameters['id']!)),
    GoRoute(path: '/lesson/:id', builder: (_, s) => LessonPage(lessonId: s.pathParameters['id']!)),
    GoRoute(path: '/quiz/:subjectId', builder: (_, s) => QuizPage(subjectId: s.pathParameters['subjectId']!)),
    GoRoute(path: '/lab/:id', builder: (_, s) => LabPage(moduleId: s.pathParameters['id']!)),
    GoRoute(path: '/lab3d/:id', builder: (_, s) => Lab3dPage(modelId: s.pathParameters['id']!)),
    GoRoute(path: '/netlab/:slug', builder: (_, s) => NetLabPage(slug: s.pathParameters['slug']!)),
    GoRoute(path: '/nethub/:slug', builder: (_, s) => NetHubPage(slug: s.pathParameters['slug']!)),
    GoRoute(path: '/logiclab', builder: (_, __) => const LogicLabPage()),
    GoRoute(path: '/assistant', builder: (_, __) => const AssistantPage()),
    GoRoute(path: '/assistant/:subjectId', builder: (_, s) => AssistantPage(subjectId: s.pathParameters['subjectId']!)),
    GoRoute(path: '/auth', builder: (_, __) => const AuthPage()),
  ],
);
