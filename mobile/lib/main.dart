import 'package:flutter/material.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'app.dart';
import 'core/app_state.dart';
import 'data/progress_store.dart';
import 'data/stage_store.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  var configured = false;
  try {
    await dotenv.load(fileName: '.env');
    final url = dotenv.env['SUPABASE_URL'] ?? '';
    final key = dotenv.env['SUPABASE_ANON_KEY'] ?? '';
    if (url.startsWith('https://') && key.isNotEmpty && !key.startsWith('YOUR_')) {
      await Supabase.initialize(url: url, anonKey: key);
      configured = true;
      AppState.supabaseUrl = url;
    }
  } catch (_) {}
  AppState.supabaseConfigured = configured;
  await ProgressStore.instance.load();
  await StageStore.instance.load();
  StageStore.instance.syncToProfile(); // best effort: keeps the books shelf (RLS) in step with the stage chosen on the device
  runApp(ComputerLearningApp());
}
