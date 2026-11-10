import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'profile_repository.dart';

enum PhotoError { unsupported, tooLarge, unreadable, offline, uploadFailed, notSignedIn, permissionDenied }

String photoErrorMessage(PhotoError e) => switch (e) {
  PhotoError.unsupported => 'نوع الملف غير مدعوم. اختر صورة JPG أو PNG أو WebP.',
  PhotoError.tooLarge => 'الصورة كبيرة جداً (الحد 10 ميغابايت). اختر صورة أصغر.',
  PhotoError.unreadable => 'تعذّر فتح هذه الصورة. جرّب صورة أخرى.',
  PhotoError.offline => 'لا يوجد اتصال بالإنترنت، لم تُرفع الصورة. بقيت صورتك السابقة كما هي ويمكنك إعادة المحاولة.',
  PhotoError.uploadFailed => 'تعذّر رفع الصورة الآن. بقيت صورتك السابقة كما هي. حاول لاحقاً.',
  PhotoError.notSignedIn => 'سجّل الدخول أولاً لرفع صورتك الشخصية.',
  PhotoError.permissionDenied => 'لا يملك التطبيق إذن الوصول إلى الصور. فعّله من إعدادات الجهاز ثم أعد المحاولة.',
};

class PhotoResult {
  const PhotoResult.ok([this.value]) : error = null;
  const PhotoResult.fail(this.error) : value = null;
  final Uint8List? value;
  final PhotoError? error;
  bool get ok => error == null;
}

/// Profile photo: pick from the device, square-crop + shrink on the device (so uploads stay ~50–100 KB), preview BEFORE saving,
/// then upload to the private `avatars` bucket under `<uid>/…` (RLS: only your own folder) and point the profile at it with the
/// `set_avatar` RPC. Only `avatar_key` is written: name, username, XP, progress and achievements are never touched.
class AvatarPhotoService {
  AvatarPhotoService._();
  static final AvatarPhotoService instance = AvatarPhotoService._();
  static const maxBytes = 10 * 1024 * 1024;
  static const _cacheKey = 'avatar_photo_v1';
  SupabaseClient get _c => Supabase.instance.client;

  /// Opens the gallery. Returns the prepared 256×256 PNG, [null] if the student cancelled, or an error.
  /// The file type is decided from the picture's own bytes, never from its name: Android's picker often returns names without an extension
  /// (content:// URIs), which used to be rejected as «unsupported» even for ordinary JPEGs.
  Future<PhotoResult?> pick() async {
    XFile? f;
    try {
      f = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1600, maxHeight: 1600, imageQuality: 90);
    } on PlatformException catch (e) {
      final c = e.code.toLowerCase();
      return PhotoResult.fail(c.contains('denied') || c.contains('permission') ? PhotoError.permissionDenied : PhotoError.unreadable);
    } catch (_) {
      return const PhotoResult.fail(PhotoError.unreadable);
    }
    if (f == null) return null;
    try {
      if (await f.length() > maxBytes) return const PhotoResult.fail(PhotoError.tooLarge);
      final bytes = await f.readAsBytes();
      if (bytes.length > maxBytes) return const PhotoResult.fail(PhotoError.tooLarge);
      final known = sniffImage(bytes);
      try {
        return PhotoResult.ok(await _square(bytes, 256));
      } catch (_) {
        return PhotoResult.fail(known ? PhotoError.unreadable : PhotoError.unsupported);
      }
    } catch (_) {
      return const PhotoResult.fail(PhotoError.unreadable);
    }
  }

  /// True when the bytes start with a JPEG / PNG / WebP / GIF / BMP signature.
  @visibleForTesting
  static bool sniffImage(Uint8List b) {
    if (b.length < 12) return false;
    bool at(int i, List<int> sig) { for (var k = 0; k < sig.length; k++) { if (b[i + k] != sig[k]) return false; } return true; }
    return at(0, [0xFF, 0xD8, 0xFF]) || at(0, [0x89, 0x50, 0x4E, 0x47]) || (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) || at(0, [0x47, 0x49, 0x46, 0x38]) || at(0, [0x42, 0x4D]);
  }

  /// Centre-crop to a square and resize (dart:ui, no extra package).
  Future<Uint8List> _square(Uint8List src, int side) async {
    final codec = await ui.instantiateImageCodec(src);
    final img = (await codec.getNextFrame()).image;
    final m = img.width < img.height ? img.width : img.height;
    final rec = ui.PictureRecorder();
    final canvas = ui.Canvas(rec);
    canvas.drawImageRect(img, ui.Rect.fromLTWH((img.width - m) / 2, (img.height - m) / 2, m.toDouble(), m.toDouble()), ui.Rect.fromLTWH(0, 0, side.toDouble(), side.toDouble()), ui.Paint()..filterQuality = ui.FilterQuality.high);
    final out = await rec.endRecording().toImage(side, side);
    final data = await out.toByteData(format: ui.ImageByteFormat.png);
    if (data == null) throw StateError('encode failed');
    return data.buffer.asUint8List();
  }

  /// Upload + point the profile at it. On any failure the previous photo stays exactly as it was.
  Future<PhotoResult> save(Uint8List png) async {
    if (!ProfileRepository.instance.signedIn) return const PhotoResult.fail(PhotoError.notSignedIn);
    final uid = _c.auth.currentUser!.id;
    final path = '$uid/${DateTime.now().millisecondsSinceEpoch}.png';
    try {
      final before = await _c.from('profiles').select('avatar_key').eq('id', uid).maybeSingle();
      await _c.storage.from('avatars').uploadBinary(path, png, fileOptions: const FileOptions(contentType: 'image/png', upsert: true));
      final r = Map<String, dynamic>.from(await _c.rpc('set_avatar', params: {'p_path': path}) as Map);
      if (r['ok'] != true) {
        await _c.storage.from('avatars').remove([path]);
        return const PhotoResult.fail(PhotoError.uploadFailed);
      }
      await _remember(png);
      final old = before?['avatar_key'] as String?;
      if (old != null && old.startsWith('photo:') && old.substring(6) != path) {
        try { await _c.storage.from('avatars').remove([old.substring(6)]); } catch (_) {}
      }
      await ProfileRepository.instance.load();
      return PhotoResult.ok(png);
    } catch (e) {
      final s = '$e'.toLowerCase();
      return PhotoResult.fail(s.contains('socket') || s.contains('network') || s.contains('connection') || s.contains('host lookup') ? PhotoError.offline : PhotoError.uploadFailed);
    }
  }

  Future<PhotoResult> delete({String? fallbackKey}) async {
    if (!ProfileRepository.instance.signedIn) return const PhotoResult.fail(PhotoError.notSignedIn);
    final uid = _c.auth.currentUser!.id;
    try {
      final before = await _c.from('profiles').select('avatar_key').eq('id', uid).maybeSingle();
      await _c.rpc('set_avatar', params: {'p_path': null, 'p_fallback_key': fallbackKey});
      final old = before?['avatar_key'] as String?;
      if (old != null && old.startsWith('photo:')) {
        try { await _c.storage.from('avatars').remove([old.substring(6)]); } catch (_) {}
      }
      await _forget();
      await ProfileRepository.instance.load();
      return const PhotoResult.ok();
    } catch (e) {
      final s = '$e'.toLowerCase();
      return PhotoResult.fail(s.contains('socket') || s.contains('network') || s.contains('connection') || s.contains('host lookup') ? PhotoError.offline : PhotoError.uploadFailed);
    }
  }

  /// Bytes of the current photo: local copy first (works offline, instant), else a short-lived signed URL download.
  final Map<String, Uint8List> _mem = {};
  Future<Uint8List?> bytesFor(String avatarKey) async {
    if (!avatarKey.startsWith('photo:')) return null;
    final path = avatarKey.substring(6);
    if (_mem[path] != null) return _mem[path];
    try {
      final p = await SharedPreferences.getInstance();
      final raw = p.getString(_cacheKey);
      if (raw != null) {
        final j = jsonDecode(raw) as Map<String, dynamic>;
        if (j['path'] == path) return _mem[path] = base64Decode(j['b64'] as String);
      }
    } catch (_) {}
    try {
      final b = await _c.storage.from('avatars').download(path);
      await _remember(b, path: path);
      return _mem[path] = b;
    } catch (_) {
      return null; // offline and nothing cached: the avatar falls back to initials
    }
  }

  Future<void> _remember(Uint8List b, {String? path}) async {
    try {
      final key = path ?? ((await _c.from('profiles').select('avatar_key').eq('id', _c.auth.currentUser!.id).maybeSingle())?['avatar_key'] as String? ?? '');
      if (!key.startsWith('photo:') && path == null) return;
      final pth = path ?? key.substring(6);
      _mem[pth] = b;
      (await SharedPreferences.getInstance()).setString(_cacheKey, jsonEncode({'path': pth, 'b64': base64Encode(b)}));
    } catch (_) {}
  }

  Future<void> _forget() async {
    _mem.clear();
    try { (await SharedPreferences.getInstance()).remove(_cacheKey); } catch (_) {}
  }
}

