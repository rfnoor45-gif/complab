import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// Reads lesson text aloud with the device's text-to-speech engine. Arabic quality depends on the voices
/// installed on the phone; if no Arabic voice exists [available] becomes false and the UI says so.
class LessonReader extends ChangeNotifier {
  final FlutterTts _tts = FlutterTts();
  List<String> _parts = const [];
  int _i = 0;
  bool playing = false;
  bool available = true;
  int get index => _i;
  int get total => _parts.length;

  Future<void> start(List<String> parts, {int from = 0}) async {
    _parts = parts.where((p) => p.trim().isNotEmpty).toList();
    if (_parts.isEmpty) return;
    try {
      final ok = await _tts.isLanguageAvailable('ar');
      if (ok == false || ok == 0) {
        available = false;
        notifyListeners();
        return;
      }
      await _tts.setLanguage('ar');
      await _tts.setSpeechRate(0.45);
      _tts.setCompletionHandler(_next);
      _tts.setCancelHandler(() {
        playing = false;
        notifyListeners();
      });
      _i = from.clamp(0, _parts.length - 1);
      playing = true;
      notifyListeners();
      await _tts.speak(_parts[_i]);
    } catch (_) {
      available = false;
      playing = false;
      notifyListeners();
    }
  }

  Future<void> _next() async {
    if (!playing) return;
    if (_i + 1 >= _parts.length) {
      playing = false;
      notifyListeners();
      return;
    }
    _i++;
    notifyListeners();
    await _tts.speak(_parts[_i]);
  }

  Future<void> stop() async {
    playing = false;
    notifyListeners();
    try {
      await _tts.stop();
    } catch (_) {}
  }

  @override
  void dispose() {
    _tts.stop();
    super.dispose();
  }
}
