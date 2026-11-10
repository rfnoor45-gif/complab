import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;
import 'models.dart';

/// Interactive labs. Their text comes only from claims that passed verification against the books
/// (see tools/verify_modules.py); unverified claims are never exported to this file.
class LabModule {
  LabModule(this.raw);
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;
  String get title => raw['title'] as String;
  String get kind => raw['kind'] as String;
  String get subjectSlug => raw['subject_slug'] as String;
  String get intro => raw['intro'] as String? ?? '';
  String get caveat => raw['caveat'] as String? ?? '';

  Claim? claim(String? id) {
    if (id == null) return null;
    final c = (raw['claims'] as Map<String, dynamic>)[id] as Map<String, dynamic>?;
    if (c == null) return null; // not verified -> not shown
    return Claim(id: id, text: c['text'] as String, book: c['book'] as String, page: (c['page'] as num).toInt(), verify: c['verify'] as String);
  }

  List<Claim> get allClaims => (raw['claims'] as Map<String, dynamic>).keys.map((k) => claim(k)!).toList();
}

class ModulesRepository {
  ModulesRepository._();
  static final ModulesRepository instance = ModulesRepository._();
  List<LabModule>? _mods;

  Future<List<LabModule>> all() async {
    if (_mods != null) return _mods!;
    final raw = jsonDecode(await rootBundle.loadString('assets/content/modules.json')) as Map<String, dynamic>;
    return _mods = (raw['modules'] as List).map((e) => LabModule(e as Map<String, dynamic>)).toList();
  }

  Future<List<LabModule>> forSubjectSlug(String slug) async => (await all()).where((m) => m.subjectSlug == slug).toList();
  Future<LabModule?> byId(String id) async {
    for (final m in await all()) {
      if (m.id == id) return m;
    }
    return null;
  }
}
