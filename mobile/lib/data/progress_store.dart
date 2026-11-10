import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/app_state.dart';

/// Student progress. Always saved on the device; also synced to Supabase when the student is signed in.
class ProgressStore {
  ProgressStore._();
  static final ProgressStore instance = ProgressStore._();
  static const _key = 'progress_v1';

  final Map<String, double> _lessons = {}; // lessonId -> 0..100
  final Map<String, bool> _answers = {}; // questionId -> last answer correct?
  final Set<String> _got = {}; // one-time XP awards (key per lesson / question)
  int _xp = 0;

  Future<void> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      final raw = p.getString(_key);
      if (raw == null) return;
      final m = jsonDecode(raw) as Map<String, dynamic>;
      (m['lessons'] as Map<String, dynamic>? ?? {}).forEach((k, v) => _lessons[k] = (v as num).toDouble());
      (m['answers'] as Map<String, dynamic>? ?? {}).forEach((k, v) => _answers[k] = v as bool);
      _xp = (m['xp'] as num?)?.toInt() ?? 0;
      _got.addAll(((m['got'] as List?) ?? const []).map((e) => e as String));
    } catch (_) {/* start fresh if storage is unavailable or corrupt */}
  }

  Future<void> _save() async {
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(_key, jsonEncode({'lessons': _lessons, 'answers': _answers, 'xp': _xp, 'got': _got.toList()}));
    } catch (_) {}
  }

  double lessonPercent(String lessonId) => _lessons[lessonId] ?? 0;
  int get lessonsCompleted => _lessons.values.where((v) => v >= 100).length;
  int get lessonsStarted => _lessons.values.where((v) => v > 0).length;
  int get questionsAnswered => _answers.length;
  int get questionsCorrect => _answers.values.where((v) => v).length;
  bool? lastAnswer(String questionId) => _answers[questionId];

  // ---- experience points (same rules as the web preview: 20 per finished lesson, 10 per first correct answer) ----
  static const _levelXp = 120;
  static const ranks = ['متدرّب', 'مستكشف', 'فنّي', 'محلّل', 'مهندس مختبر', 'معماري أنظمة'];
  int get xp => _xp;
  int get level => _xp ~/ _levelXp + 1;
  String get rank => ranks[(level - 1).clamp(0, ranks.length - 1)];
  double get levelProgress => (_xp % _levelXp) / _levelXp;
  int get xpIntoLevel => _xp % _levelXp;
  static int get xpPerLevel => _levelXp;

  /// Progress never goes backwards (re-opening a finished lesson keeps it at 100).
  Future<void> setLesson(String lessonId, double percent) async {
    final v = percent.clamp(0, 100).toDouble();
    if (v <= (_lessons[lessonId] ?? 0)) return;
    _lessons[lessonId] = v;
    if (v >= 100 && _got.add('les:$lessonId')) _xp += 20;
    await _save();
    final user = _user();
    if (user == null) return;
    try {
      await Supabase.instance.client.from('student_progress').upsert({
        'user_id': user.id,
        'lesson_id': lessonId,
        'completion_percent': v,
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      });
    } catch (_) {/* local copy is the source of truth until the next successful sync */}
  }

  Future<void> recordAnswer(String questionId, int selected, bool correct) async {
    _answers[questionId] = correct;
    if (correct && _got.add('q:$questionId')) _xp += 10;
    await _save();
    final user = _user();
    if (user == null) return;
    try {
      await Supabase.instance.client.from('quiz_attempts').insert({
        'user_id': user.id,
        'question_id': questionId,
        'selected': {'index': selected},
        'is_correct': correct,
      });
    } catch (_) {}
  }

  User? _user() {
    if (!AppState.supabaseConfigured) return null;
    try {
      return Supabase.instance.client.auth.currentUser;
    } catch (_) {
      return null;
    }
  }
}
