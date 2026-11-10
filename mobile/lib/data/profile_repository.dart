import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/app_state.dart';

class StudentProfile {
  const StudentProfile({required this.fullName, this.username, this.avatarKey});
  final String fullName;
  final String? username;
  final String? avatarKey;
  Map<String, dynamic> toJson() => {'full_name': fullName, 'username': username, 'avatar_key': avatarKey};
  static StudentProfile fromJson(Map<String, dynamic> j) =>
      StudentProfile(fullName: (j['full_name'] as String?) ?? '', username: j['username'] as String?, avatarKey: j['avatar_key'] as String?);
}

enum ProfileError { taken, invalidUsername, reserved, invalidName, notSignedIn, failed }

class ProfileResult {
  const ProfileResult.ok([this.profile]) : error = null;
  const ProfileResult.fail(this.error) : profile = null;
  final StudentProfile? profile;
  final ProfileError? error;
  bool get ok => error == null;
}

/// The student's real profile. Uniqueness of the username is enforced by the DATABASE (migration 0006: unique index on lower(username));
/// this class only calls the two RPCs `username_available` (live hint) and `set_profile` (atomic save that reports conflicts).
class ProfileRepository {
  ProfileRepository._();
  static final ProfileRepository instance = ProfileRepository._();
  static const _key = 'profile_v1';

  /// Exact text required by the product for a taken username.
  static const takenMessage = 'اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر.';
  static String message(ProfileError e) => switch (e) {
    ProfileError.taken => takenMessage,
    ProfileError.invalidUsername => 'اسم المستخدم: من 3 إلى 20 حرفاً لاتينياً صغيراً أو أرقاماً أو _ أو . ويبدأ بحرف.',
    ProfileError.reserved => 'هذا الاسم محجوز، اختر اسماً آخر.',
    ProfileError.invalidName => 'اكتب اسمك الكامل (حرفان على الأقل).',
    ProfileError.notSignedIn => 'سجّل الدخول أولاً لحفظ الملف الشخصي واسم المستخدم.',
    ProfileError.failed => 'تعذّر الحفظ الآن. حاول لاحقاً.',
  };

  static String normalize(String s) => s.trim().toLowerCase();
  static final _re = RegExp(r'^[a-z][a-z0-9_.]{2,19}$');
  static bool isValidFormat(String u) => _re.hasMatch(u) && !u.contains('..') && !u.endsWith('.');

  StudentProfile? _cached;
  StudentProfile? get cached => _cached;
  SupabaseClient get _c => Supabase.instance.client;
  bool get signedIn => AppState.supabaseConfigured && _c.auth.currentUser != null;

  Future<StudentProfile?> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      final raw = p.getString(_key);
      if (raw != null) _cached = StudentProfile.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {}
    if (signedIn) {
      try {
        final r = await _c.from('profiles').select('full_name,username,avatar_key').eq('id', _c.auth.currentUser!.id).maybeSingle();
        if (r != null && (r['username'] != null || r['full_name'] != null)) {
          _cached = StudentProfile.fromJson(r);
          await _store(_cached!);
        }
      } catch (_) {/* offline: keep the cached copy */}
    }
    return _cached;
  }

  Future<void> _store(StudentProfile p) async {
    try {
      (await SharedPreferences.getInstance()).setString(_key, jsonEncode(p.toJson()));
    } catch (_) {}
  }

  /// Live availability hint. The authoritative decision is still made by [save] inside the database.
  Future<ProfileResult> checkUsername(String raw) async {
    final u = normalize(raw);
    if (!isValidFormat(u)) return const ProfileResult.fail(ProfileError.invalidUsername);
    if (!signedIn) return const ProfileResult.fail(ProfileError.notSignedIn);
    try {
      if (_cached?.username == u) return const ProfileResult.ok();
      final ok = await _c.rpc('username_available', params: {'p_username': u});
      return ok == true ? const ProfileResult.ok() : const ProfileResult.fail(ProfileError.taken); // reserved names also come back as "not available"
    } catch (_) {
      return const ProfileResult.fail(ProfileError.failed);
    }
  }

  Future<ProfileResult> save({required String fullName, required String username, String? avatarKey}) async {
    final n = fullName.trim();
    if (n.length < 2 || n.length > 60) return const ProfileResult.fail(ProfileError.invalidName);
    final u = normalize(username);
    if (!isValidFormat(u)) return const ProfileResult.fail(ProfileError.invalidUsername);
    if (!signedIn) return const ProfileResult.fail(ProfileError.notSignedIn);
    try {
      final r = await _c.rpc('set_profile', params: {'p_full_name': n, 'p_username': u, 'p_avatar_key': avatarKey});
      final m = Map<String, dynamic>.from(r as Map);
      if (m['ok'] == true) {
        final p = StudentProfile(fullName: m['full_name'] as String, username: m['username'] as String, avatarKey: m['avatar_key'] as String? ?? avatarKey);
        _cached = p;
        await _store(p);
        return ProfileResult.ok(p);
      }
      return ProfileResult.fail(switch (m['error']) {
        'username_taken' => ProfileError.taken,
        'invalid_username' => ProfileError.invalidUsername,
        'username_reserved' => ProfileError.reserved,
        'invalid_name' => ProfileError.invalidName,
        'not_authenticated' => ProfileError.notSignedIn,
        _ => ProfileError.failed,
      });
    } catch (_) {
      return const ProfileResult.fail(ProfileError.failed);
    }
  }
}
