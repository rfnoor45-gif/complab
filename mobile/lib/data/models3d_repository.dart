import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;

/// 3D labs available in the app. Teaching text comes from verified claims in assets/content/models3d.json;
/// geometry lives in assets/3d/models.js. A lab opens only for lessons of the same book whose printed pages overlap.
class Model3d {
  Model3d(this.raw);
  final Map<String, dynamic> raw;
  String get id => raw['id'] as String;
  String get title => raw['title'] as String;
  String get bookSlug => raw['book_slug'] as String;
  List<int> get pages => (raw['pages'] as List).map((e) => (e as num).toInt()).toList();
}

class Models3dRepository {
  Models3dRepository._();
  static final Models3dRepository instance = Models3dRepository._();
  String? _json;
  List<Model3d>? _models;

  Future<String> rawJson() async => _json ??= await rootBundle.loadString('assets/content/models3d.json');

  Future<List<Model3d>> all() async {
    if (_models != null) return _models!;
    final m = jsonDecode(await rawJson()) as Map<String, dynamic>;
    return _models = (m['models'] as List).map((e) => Model3d(e as Map<String, dynamic>)).toList();
  }

  Future<Model3d?> byId(String id) async {
    for (final m in await all()) {
      if (m.id == id) return m;
    }
    return null;
  }

  Future<List<Model3d>> forBook(String slug) async => (await all()).where((m) => m.bookSlug == slug).toList();

  /// Same rule as Learn3D.modelsForLesson in assets/3d/lab3d.js.
  Future<List<Model3d>> forLesson(String bookSlug, int? pageStart, int? pageEnd) async {
    if (pageStart == null) return const [];
    final e = pageEnd ?? pageStart;
    return (await all()).where((m) => m.bookSlug == bookSlug && pageStart <= m.pages[1] && e >= m.pages[0]).toList();
  }
}
