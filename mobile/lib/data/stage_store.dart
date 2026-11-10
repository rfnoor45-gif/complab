import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/app_state.dart';

/// The educational stage (grade id from the curriculum database) the student chose. Saved on the device.
/// Everything in the library (books, labs, challenges, assistant scope) is filtered by it.
class StageStore {
  StageStore._();
  static final StageStore instance = StageStore._();
  static const _key = 'stage_v1';

  String? _gradeId;
  String? get gradeId => _gradeId;

  Future<void> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      _gradeId = p.getString(_key);
    } catch (_) {/* no saved stage: the student is asked again */}
  }

  Future<void> select(String gradeId) async {
    _gradeId = gradeId;
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(_key, gradeId);
    } catch (_) {}
    await syncToProfile();
  }

  /// The books shelf is protected by the stage saved on the student's PROFILE (RLS), so mirror the chosen stage there when signed in.
  /// Only `grade_id` is written: XP, progress, name and photo are untouched. Offline / signed out: skipped, and retried on next call.
  Future<void> syncToProfile() async {
    final g = _gradeId;
    if (g == null || !AppState.supabaseConfigured) return;
    try {
      final c = Supabase.instance.client;
      final u = c.auth.currentUser;
      if (u == null) return;
      // upsert, not update: a student who never opened «تعديل الملف الشخصي» has no profile row yet, and an update would silently do nothing
      await c.from('profiles').upsert({'id': u.id, 'grade_id': g});
    } catch (_) {}
  }
}
