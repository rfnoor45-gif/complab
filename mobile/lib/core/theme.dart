import 'package:flutter/material.dart';

/// Design tokens of the immersive "digital laboratory" identity.
/// Mirrors the CSS tokens of the web preview (:root in the published artifact) so both stay one product.
/// Cyan/blue = energy and interaction, violet = the AI companion and rank. Neon is used only for state (selected / active / done).
class Cyber {
  static const bg = Color(0xFF050A14);
  static const bg2 = Color(0xFF0A1424);
  static const panel = Color(0xFF0D192D);
  static const panel2 = Color(0xFF142440);
  static const line = Color(0x2E4CC9FF);
  static const line2 = Color(0x614CC9FF);
  static const fg = Color(0xFFE6F1FF);
  static const muted = Color(0xFF8197B5);
  static const cyan = Color(0xFF22D3EE);
  static const blue = Color(0xFF3B82F6);
  static const violet = Color(0xFF8B5CF6);
  static const ok = Color(0xFF34D399);
  static const bad = Color(0xFFFB7185);
  static const warn = Color(0xFFFBBF24);

  static ThemeData theme() {
    final scheme = ColorScheme.fromSeed(seedColor: cyan, brightness: Brightness.dark).copyWith(
      surface: panel,
      primary: cyan,
      onPrimary: const Color(0xFF001018),
      secondary: violet,
      error: bad,
    );
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: bg,
      appBarTheme: const AppBarTheme(
        backgroundColor: bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: fg),
      ),
      cardTheme: CardThemeData(
        color: panel,
        elevation: 0,
        margin: const EdgeInsets.symmetric(vertical: 5),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: const BorderSide(color: line)),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: cyan,
          foregroundColor: const Color(0xFF001018),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: const Color(0xFF08101E),
        indicatorColor: const Color(0x2422D3EE),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (s) => TextStyle(fontSize: 11.5, color: s.contains(WidgetState.selected) ? cyan : muted),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(color: s.contains(WidgetState.selected) ? cyan : muted),
        ),
      ),
    );
  }
}
