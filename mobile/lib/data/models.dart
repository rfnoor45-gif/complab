class Grade {
  const Grade({required this.id, required this.name, this.description = ''});
  final String id;
  final String name;
  final String description;
  factory Grade.fromMap(Map<String, dynamic> map) => Grade(
    id: map['id'].toString(),
    name: map['name'] as String? ?? '',
    description: map['description'] as String? ?? '',
  );
}

class Subject {
  const Subject({required this.id, required this.gradeId, required this.name, this.description = '', this.slug = ''});
  final String id;
  final String gradeId;
  final String name;
  final String description;
  final String slug;
  factory Subject.fromMap(Map<String, dynamic> map) => Subject(
    id: map['id'].toString(),
    gradeId: (map['grade_id'] ?? map['gradeId']).toString(),
    name: map['name'] as String? ?? '',
    description: map['description'] as String? ?? '',
    slug: map['slug'] as String? ?? '',
  );
}

class Chapter {
  const Chapter({required this.id, required this.subjectId, required this.number, required this.title, this.pageStart, this.pageEnd});
  final String id;
  final String subjectId;
  final int number;
  final String title;
  final int? pageStart;
  final int? pageEnd;
}

class Lesson {
  const Lesson({
    required this.id,
    required this.subjectId,
    required this.title,
    this.chapterId,
    this.kind = 'sec',
    this.order = 0,
    this.pageStart,
    this.pageEnd,
    this.summary = '',
  });
  final String id;
  final String subjectId;
  final String? chapterId;
  final String title;
  final String kind; // sec | ex | questions
  final int order;
  final int? pageStart;
  final int? pageEnd;
  final String summary;

  String get pagesLabel {
    if (pageStart == null) return '';
    if (pageEnd == null || pageEnd == pageStart) return 'ص $pageStart';
    return 'ص $pageStart–$pageEnd';
  }

  factory Lesson.fromMap(Map<String, dynamic> map) {
    final slug = map['slug'] as String? ?? '';
    final m = RegExp(r'-c\d+-(sec|ex|questions)').firstMatch(slug);
    return Lesson(
      id: map['id'].toString(),
      subjectId: map['subject_id'].toString(),
      chapterId: map['chapter_id']?.toString(),
      title: map['title'] as String? ?? '',
      kind: m?.group(1) ?? 'sec',
      order: (map['sort_order'] as num?)?.toInt() ?? 0,
      pageStart: (map['source_page_start'] as num?)?.toInt(),
      pageEnd: (map['source_page_end'] as num?)?.toInt(),
      summary: map['summary'] as String? ?? '',
    );
  }
}

/// A passage of book text with the printed page(s) it came from.
class LessonBlock {
  const LessonBlock({required this.text, this.pageStart, this.pageEnd, this.visual = false});
  final String text;
  final int? pageStart;
  final int? pageEnd;
  final bool visual; // true when the passage refers to a figure/table that OCR could not capture
  String get pagesLabel {
    if (pageStart == null) return '';
    if (pageEnd == null || pageEnd == pageStart) return 'ص $pageStart';
    return 'ص $pageStart–$pageEnd';
  }
}

class QuizQuestion {
  const QuizQuestion({
    required this.id,
    required this.stem,
    required this.options,
    required this.answer,
    required this.explanation,
    required this.sourceBook,
    required this.page,
    this.lessonId,
    this.bookSlug = '',
  });
  final String id;
  final String stem;
  final List<String> options;
  final int answer;
  final String explanation;
  final String sourceBook;
  final int page;
  final String? lessonId;
  final String bookSlug;
  factory QuizQuestion.fromMap(Map<String, dynamic> m) => QuizQuestion(
    id: m['id'] as String,
    stem: m['stem'] as String,
    options: (m['options'] as List).cast<String>(),
    answer: (m['answer'] as num).toInt(),
    explanation: m['explanation'] as String? ?? '',
    sourceBook: (m['source'] as Map)['book'] as String,
    page: (m['page'] as num).toInt(),
    lessonId: m['lessonId'] as String?,
    bookSlug: m['bookSlug'] as String? ?? '',
  );
}

/// A cited sentence shown in an interactive lab. Only claims that passed verification are shipped.
class Claim {
  const Claim({required this.id, required this.text, required this.book, required this.page, required this.verify});
  final String id;
  final String text;
  final String book;
  final int page;
  final String verify; // 'ocr' (anchor phrases found in the page text) or 'visual' (page image inspected)
  String get citation => '$book — ص $page';
}
