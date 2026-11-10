import 'package:flutter/material.dart';

/// Shows a loading spinner, an error message, or the data.
class Async<T> extends StatelessWidget {
  const Async({super.key, required this.future, required this.builder});
  final Future<T> future;
  final Widget Function(BuildContext, T) builder;
  @override
  Widget build(BuildContext context) => FutureBuilder<T>(
    future: future,
    builder: (c, s) {
      if (s.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
      if (s.hasError) return Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('تعذّر تحميل المحتوى.\n${s.error}', textAlign: TextAlign.center)));
      return builder(c, s.data as T);
    },
  );
}

class SourceChip extends StatelessWidget {
  const SourceChip(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
    decoration: BoxDecoration(color: const Color(0xFF16435A), borderRadius: BorderRadius.circular(20)),
    child: Row(mainAxisSize: MainAxisSize.min, children: [
      const Icon(Icons.menu_book_outlined, size: 14),
      const SizedBox(width: 5),
      Flexible(child: Text(text, style: const TextStyle(fontSize: 12))),
    ]),
  );
}
