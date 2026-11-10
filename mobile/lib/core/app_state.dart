/// Process-wide flags set once in main().
class AppState {
  static bool supabaseConfigured = false;
  static String supabaseUrl = ''; // used to reach the Edge Function with a streaming request
}
