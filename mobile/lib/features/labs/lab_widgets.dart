import 'package:flutter/material.dart';
import '../../data/models.dart';
import '../widgets/common.dart';

/// A sentence taken from the book, with its source. Only verified claims reach this widget.
class ClaimTile extends StatelessWidget {
  const ClaimTile(this.claim, {super.key});
  final Claim? claim;
  @override
  Widget build(BuildContext context) {
    final c = claim;
    if (c == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(c.text, style: const TextStyle(height: 1.7, fontSize: 15.5)),
        const SizedBox(height: 4),
        SourceChip(c.citation),
      ]),
    );
  }
}

class CaveatBox extends StatelessWidget {
  const CaveatBox(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => text.isEmpty
      ? const SizedBox.shrink()
      : Container(
          margin: const EdgeInsets.symmetric(vertical: 10),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(color: const Color(0xFF3A2E10), borderRadius: BorderRadius.circular(12)),
          child: Text(text, style: const TextStyle(fontSize: 12.5, height: 1.5)),
        );
}
