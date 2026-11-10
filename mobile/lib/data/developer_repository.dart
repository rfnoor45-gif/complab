import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;

class DevLink {
  DevLink(this.id, this.label, this.url, [this.handle]);
  final String id; // also picks the icon (see DevLink.icon in profile_view.dart)
  final String label;
  final String? url; // null = no real account added yet → the account is NOT shown (no empty tiles, never a made-up link)
  final String? handle; // optional account name shown under the platform
  bool get isReal => url != null && RegExp(r'^https://').hasMatch(url!);
}

/// Credits and developer info. The ONLY place to edit them is assets/content/developer.json
/// (the web preview reads the same file): name, bio, photo, and the list of accounts (add an entry to add an account).
class DeveloperInfo {
  DeveloperInfo(this.credit, this.ownership, this.name, this.title, this.bio, this.photo, this.links);
  final String credit, ownership, name, title, bio;
  final String? photo;
  final List<DevLink> links;

  static DeveloperInfo? _cache;
  static Future<DeveloperInfo> load() async {
    if (_cache != null) return _cache!;
    final m = jsonDecode(await rootBundle.loadString('assets/content/developer.json')) as Map<String, dynamic>;
    final d = (m['developer'] as Map<String, dynamic>?) ?? {};
    return _cache = DeveloperInfo(
      m['credit'] as String? ?? '',
      m['ownership'] as String? ?? '',
      d['name'] as String? ?? '',
      d['title'] as String? ?? '',
      d['bio'] as String? ?? '',
      d['photo'] as String?,
      ((d['links'] as List?) ?? const []).map((e) {
        final x = e as Map<String, dynamic>;
        return DevLink(x['id'] as String, x['label'] as String, x['url'] as String?, x['handle'] as String?);
      }).toList(),
    );
  }
}
