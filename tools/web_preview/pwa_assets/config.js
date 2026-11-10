/* «مختبر الحاسوب» — public connection settings for the web / PWA build (served as /config.js).
   ONLY public values belong here. Both are meant to be visible in a browser:
     supabaseUrl             the project URL
     supabasePublishableKey  the PUBLISHABLE key (sb_publishable_…). Row Level Security decides what a signed-in student can read or write.
   NEVER put here: the secret key (sb_secret_…), the legacy service_role key, the database password, or any AI / search API key.
   Those live only on the server (supabase secrets set …). The app refuses to start the assistant if it finds a secret key here. */
window.COMPLAB_CONFIG = {
  supabaseUrl: "https://gvtwdfpanucmpyiqnpkl.supabase.co",
  supabasePublishableKey: "sb_publishable_h5ttPcMukpSHz5L7I44vkg_1gzVoYy4",
  assistantFunction: "study-assistant"
};
