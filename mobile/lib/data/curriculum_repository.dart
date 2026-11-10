import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/app_state.dart';
import 'models.dart';

/// Source of curriculum data. [LocalCurriculumRepository] reads the bundled, verified-published content
/// (works offline and without Supabase); [SupabaseCurriculumRepository] reads the same content from the database.
abstract class CurriculumRepository {
  Future<List<Grade>> getGrades();
  Future<List<Subject>> getSubjects(String gradeId);
  Future<Subject?> getSubject(String subjectId);
  Future<List<Chapter>> getChapters(String subjectId);
  Future<List<Lesson>> getLessons(String subjectId);
  Future<Lesson?> getLesson(String lessonId);
  Future<List<LessonBlock>> getBlocks(String lessonId);
  Future<List<QuizQuestion>> getQuestions({String? subjectId, String? lessonId});

  /// Supabase when configured (falling back to bundled content if the network fails), bundled content otherwise.
  static CurriculumRepository create() =>
      AppState.supabaseConfigured ? FallbackCurriculumRepository(SupabaseCurriculumRepository(), LocalCurriculumRepository.instance) : LocalCurriculumRepository.instance;
}

class LocalCurriculumRepository implements CurriculumRepository {
  LocalCurriculumRepository._();
  static final LocalCurriculumRepository instance = LocalCurriculumRepository._();

  Map<String, dynamic>? _cur;
  List<QuizQuestion>? _quiz;

  Future<Map<String, dynamic>> _curriculum() async =>
      _cur ??= jsonDecode(await rootBundle.loadString('assets/content/curriculum.json')) as Map<String, dynamic>;

  Future<List<QuizQuestion>> _questions() async {
    if (_quiz != null) return _quiz!;
    final raw = jsonDecode(await rootBundle.loadString('assets/content/quizzes.json')) as Map<String, dynamic>;
    return _quiz = (raw['questions'] as List).map((e) => QuizQuestion.fromMap(e as Map<String, dynamic>)).toList();
  }

  List<Map<String, dynamic>> _list(Map<String, dynamic> c, String key) => (c[key] as List).cast<Map<String, dynamic>>();

  @override
  Future<List<Grade>> getGrades() async {
    final c = await _curriculum();
    final rows = _list(c, 'grades')..sort((a, b) => (a['order'] as num).compareTo(b['order'] as num));
    return rows.map((e) => Grade(id: e['id'] as String, name: e['name'] as String, description: c['specialty'] as String? ?? '')).toList();
  }

  @override
  Future<List<Subject>> getSubjects(String gradeId) async {
    final c = await _curriculum();
    final rows = _list(c, 'subjects').where((e) => e['gradeId'] == gradeId).toList()
      ..sort((a, b) => (a['order'] as num).compareTo(b['order'] as num));
    return rows.map((e) => Subject(id: e['id'] as String, gradeId: gradeId, name: e['name'] as String, description: e['bookTitle'] as String? ?? '', slug: e['slug'] as String? ?? '')).toList();
  }

  @override
  Future<Subject?> getSubject(String subjectId) async {
    final c = await _curriculum();
    for (final e in _list(c, 'subjects')) {
      if (e['id'] == subjectId) {
        return Subject(id: subjectId, gradeId: e['gradeId'] as String, name: e['name'] as String, description: e['bookTitle'] as String? ?? '', slug: e['slug'] as String? ?? '');
      }
    }
    return null;
  }

  @override
  Future<List<Chapter>> getChapters(String subjectId) async {
    final c = await _curriculum();
    final rows = _list(c, 'chapters').where((e) => e['subjectId'] == subjectId).toList()
      ..sort((a, b) => (a['n'] as num).compareTo(b['n'] as num));
    return rows.map((e) => Chapter(id: e['id'] as String, subjectId: subjectId, number: (e['n'] as num).toInt(), title: e['title'] as String, pageStart: (e['pageStart'] as num?)?.toInt(), pageEnd: (e['pageEnd'] as num?)?.toInt())).toList();
  }

  Lesson _lesson(Map<String, dynamic> e) {
    final pages = (e['pages'] as List).cast<num?>();
    return Lesson(
      id: e['id'] as String,
      subjectId: e['subjectId'] as String,
      chapterId: e['chapterId'] as String?,
      title: e['title'] as String,
      kind: e['kind'] as String? ?? 'sec',
      order: (e['order'] as num).toInt(),
      pageStart: pages[0]?.toInt(),
      pageEnd: pages[1]?.toInt(),
    );
  }

  @override
  Future<List<Lesson>> getLessons(String subjectId) async {
    final c = await _curriculum();
    final rows = _list(c, 'lessons').where((e) => e['subjectId'] == subjectId).map(_lesson).toList()..sort((a, b) => a.order.compareTo(b.order));
    return rows;
  }

  @override
  Future<Lesson?> getLesson(String lessonId) async {
    final c = await _curriculum();
    for (final e in _list(c, 'lessons')) {
      if (e['id'] == lessonId) return _lesson(e);
    }
    return null;
  }

  @override
  Future<List<LessonBlock>> getBlocks(String lessonId) async {
    final c = await _curriculum();
    for (final e in _list(c, 'lessons')) {
      if (e['id'] == lessonId) {
        return (e['blocks'] as List).cast<Map<String, dynamic>>().map((b) {
          final p = (b['p'] as List).cast<num?>();
          return LessonBlock(text: b['t'] as String, pageStart: p[0]?.toInt(), pageEnd: p[1]?.toInt(), visual: b['v'] as bool? ?? false);
        }).toList();
      }
    }
    return const [];
  }

  @override
  Future<List<QuizQuestion>> getQuestions({String? subjectId, String? lessonId}) async {
    final all = await _questions();
    if (lessonId != null) return all.where((q) => q.lessonId == lessonId).toList();
    if (subjectId == null) return all;
    final c = await _curriculum();
    final slugs = _list(c, 'subjects').where((e) => e['id'] == subjectId).map((e) => e['slug'] as String).toSet();
    return all.where((q) => slugs.contains(q.bookSlug)).toList();
  }
}

class SupabaseCurriculumRepository implements CurriculumRepository {
  SupabaseClient get _db => Supabase.instance.client;

  @override
  Future<List<Grade>> getGrades() async {
    final rows = await _db.from('grades').select('id,name,description').eq('is_active', true).order('sort_order');
    return rows.map((e) => Grade.fromMap(e)).toList();
  }

  @override
  Future<List<Subject>> getSubjects(String gradeId) async {
    final rows = await _db.from('subjects').select('id,grade_id,name,description').eq('grade_id', gradeId).eq('is_active', true).order('sort_order');
    return rows.map((e) => Subject.fromMap(e)).toList();
  }

  @override
  Future<Subject?> getSubject(String subjectId) async {
    final row = await _db.from('subjects').select('id,grade_id,name,description').eq('id', subjectId).maybeSingle();
    return row == null ? null : Subject.fromMap(row);
  }

  @override
  Future<List<Lesson>> getLessons(String subjectId) async {
    final rows = await _db
        .from('lessons')
        .select('id,subject_id,chapter_id,title,summary,slug,sort_order,source_page_start,source_page_end,lesson_versions!inner(status)')
        .eq('subject_id', subjectId)
        .eq('lesson_versions.status', 'published')
        .order('sort_order');
    return rows.map((e) => Lesson.fromMap(e)).toList();
  }

  @override
  Future<Lesson?> getLesson(String lessonId) async {
    final row = await _db
        .from('lessons')
        .select('id,subject_id,chapter_id,title,summary,slug,sort_order,source_page_start,source_page_end')
        .eq('id', lessonId)
        .maybeSingle();
    return row == null ? null : Lesson.fromMap(row);
  }

  @override
  Future<List<Chapter>> getChapters(String subjectId) async {
    final lessons = await getLessons(subjectId);
    final ids = lessons.map((l) => l.chapterId).whereType<String>().toSet().toList();
    if (ids.isEmpty) return const [];
    final rows = await _db.from('chapters').select('id,title,chapter_number,page_start,page_end').inFilter('id', ids).order('chapter_number');
    return rows
        .map((e) => Chapter(
              id: e['id'].toString(),
              subjectId: subjectId,
              number: (e['chapter_number'] as num?)?.toInt() ?? 0,
              title: e['title'] as String? ?? '',
              pageStart: (e['page_start'] as num?)?.toInt(),
              pageEnd: (e['page_end'] as num?)?.toInt(),
            ))
        .toList();
  }

  @override
  Future<List<LessonBlock>> getBlocks(String lessonId) async {
    final row = await _db
        .from('lesson_versions')
        .select('content')
        .eq('lesson_id', lessonId)
        .eq('status', 'published')
        .order('version', ascending: false)
        .limit(1)
        .maybeSingle();
    if (row == null) return const [];
    final content = row['content'] as Map<String, dynamic>;
    final blocks = (content['blocks'] as List?) ?? const [];
    return blocks.cast<Map<String, dynamic>>().where((b) => b['type'] == 'text').map((b) {
      final p = (b['pages'] as List?)?.cast<num?>() ?? const <num?>[null, null];
      return LessonBlock(text: b['text'] as String, pageStart: p.isNotEmpty ? p[0]?.toInt() : null, pageEnd: p.length > 1 ? p[1]?.toInt() : null);
    }).toList();
  }

  // Questions are bundled (their ids equal the seeded rows in public.questions).
  @override
  Future<List<QuizQuestion>> getQuestions({String? subjectId, String? lessonId}) =>
      LocalCurriculumRepository.instance.getQuestions(subjectId: subjectId, lessonId: lessonId);
}

/// Tries the database first; if it is unreachable, serves the bundled copy so the student is never stuck.
class FallbackCurriculumRepository implements CurriculumRepository {
  FallbackCurriculumRepository(this.primary, this.fallback);
  final CurriculumRepository primary;
  final CurriculumRepository fallback;

  Future<T> _try<T>(Future<T> Function(CurriculumRepository r) f) async {
    try {
      final v = await f(primary);
      if (v is List && v.isEmpty) return f(fallback); // database not seeded yet
      return v;
    } catch (_) {
      return f(fallback);
    }
  }

  @override
  Future<List<Grade>> getGrades() => _try((r) => r.getGrades());
  @override
  Future<List<Subject>> getSubjects(String gradeId) => _try((r) => r.getSubjects(gradeId));
  @override
  Future<Subject?> getSubject(String subjectId) => _try((r) => r.getSubject(subjectId));
  @override
  Future<List<Chapter>> getChapters(String subjectId) => _try((r) => r.getChapters(subjectId));
  @override
  Future<List<Lesson>> getLessons(String subjectId) => _try((r) => r.getLessons(subjectId));
  @override
  Future<Lesson?> getLesson(String lessonId) => _try((r) => r.getLesson(lessonId));
  @override
  Future<List<LessonBlock>> getBlocks(String lessonId) => _try((r) => r.getBlocks(lessonId));
  @override
  Future<List<QuizQuestion>> getQuestions({String? subjectId, String? lessonId}) =>
      fallback.getQuestions(subjectId: subjectId, lessonId: lessonId);
}
