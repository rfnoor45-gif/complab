"""Builds the installable PWA (for Cloudflare Pages + PWABuilder → APK) from the web preview output.

   input : out/site/            (built by build3.py: index.html + books/ + glb/ + thumbs/)
   output: out/pwa/             (a complete static site, nothing else needed)
           = every file of out/site, unchanged, except index.html (PWA head tags + service-worker registration + standalone shim)
           + manifest.webmanifest, sw.js, icons/*, screenshots/*, _headers, offline.html

   Nothing in out/site or the published artifact is modified.  usage:  python3 tools/web_preview/build_pwa.py
"""
import hashlib, json, os, re, shutil, sys

H = os.path.dirname(os.path.abspath(__file__)) + '/'
SITE, OUT = H + 'out/site/', H + 'out/pwa/'
APP_NAME, APP_ID = 'مختبر الحاسوب', 'com.complab.education'
BG, THEME = '#050a14', '#050a14'

if not os.path.exists(SITE + 'index.html'):
    sys.exit('run build3.py first (out/site/index.html missing)')

# ---- 1) copy the site as it is ----
if os.path.exists(OUT):
    shutil.rmtree(OUT)
shutil.copytree(SITE, OUT)

# ---- 2) version = hash of every file that the service worker may cache (a new deploy → a new cache, old one deleted) ----
h = hashlib.sha256()
for root, _, files in sorted(os.walk(SITE)):
    for f in sorted(files):
        p = os.path.join(root, f)
        h.update(p[len(SITE):].encode()); h.update(open(p, 'rb').read())
for extra in ['pwa_assets/config.js', 'pwa_sw_template.js']:   # a new config or worker is a new version too
    h.update(open(H + extra, 'rb').read())
h.update((os.environ.get('SUPABASE_URL', '') + os.environ.get('SUPABASE_PUBLISHABLE_KEY', '')).encode())
VERSION = h.hexdigest()[:12]

# ---- 3) icons + screenshots are produced by make_pwa_assets.js (rendered from the app's own logo / real screens) ----
for need in ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-48.png']:
    src = H + 'pwa_assets/' + need
    if not os.path.exists(src):
        sys.exit('missing ' + src + ' — run: node tools/web_preview/make_pwa_assets.js')
shutil.copytree(H + 'pwa_assets/icons', OUT + 'icons')
shots = sorted(f for f in os.listdir(H + 'pwa_assets/screenshots')) if os.path.isdir(H + 'pwa_assets/screenshots') else []
if shots:
    shutil.copytree(H + 'pwa_assets/screenshots', OUT + 'screenshots')

# ---- 3b) public connection settings (Supabase URL + publishable key only) ----
cfg = open(H + 'pwa_assets/config.js', encoding='utf-8').read()
# Cloudflare Pages / CI: the public values can come from the build environment instead (Settings > Environment variables)
_u, _k = os.environ.get('SUPABASE_URL', '').strip(), os.environ.get('SUPABASE_PUBLISHABLE_KEY', '').strip()
if _u or _k:
    if not (_u.startswith('https://') and _k.startswith('sb_publishable_')):
        sys.exit('REFUSED: SUPABASE_URL must start with https:// and SUPABASE_PUBLISHABLE_KEY with sb_publishable_ (never a secret key)')
    cfg = re.sub(r'supabaseUrl:\s*"[^"]*"', 'supabaseUrl: ' + json.dumps(_u), cfg)
    cfg = re.sub(r'supabasePublishableKey:\s*"[^"]*"', 'supabasePublishableKey: ' + json.dumps(_k), cfg)
    print('config.js: values taken from the build environment')
if re.search(r'sb_secret_|service_role', re.sub(r'/\*.*?\*/', '', cfg, flags=re.S)):
    sys.exit('REFUSED: pwa_assets/config.js contains a secret key. Only the publishable key may be shipped.')
open(OUT + 'config.js', 'w', encoding='utf-8').write(cfg)
shutil.copy(H + 'pwa_assets/DEPLOY.md', OUT + 'DEPLOY.md')

# ---- Android Digital Asset Links ----
os.makedirs(OUT + '.well-known', exist_ok=True)
shutil.copy(
    H + 'pwa_assets/.well-known/assetlinks.json',
    OUT + '.well-known/assetlinks.json'
)

# ---- 4) manifest ----
manifest = {
    "id": "/?app=" + APP_ID,
    "name": APP_NAME,
    "short_name": APP_NAME,
    "description": "تطبيق تعليمي لطلبة التعليم المهني (الحاسوب وتقنية المعلومات): كتب المرحلة، مختبرات ومجسّمات ثلاثية الأبعاد، محاكاة الشبكات والبوابات المنطقية، وتحدّيات.",
    "lang": "ar",
    "dir": "rtl",
    "start_url": "/?source=pwa",
    "scope": "/",
    "display": "standalone",
    "display_override": ["standalone", "minimal-ui"],
    "orientation": "any",
    "background_color": BG,
    "theme_color": THEME,
    "categories": ["education", "books"],
    "prefer_related_applications": False,
    "icons": [
        {"src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "/icons/maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
        {"src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
    "screenshots": [{"src": "/screenshots/" + f, "sizes": "1080x1920", "type": "image/png", "form_factor": "narrow", "label": APP_NAME} for f in shots],
}
json.dump(manifest, open(OUT + 'manifest.webmanifest', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

# ---- 5) service worker ----
precache = ['/', '/index.html', '/offline.html', '/manifest.webmanifest', '/config.js', '/books/index.json'] + ['/icons/' + f for f in sorted(os.listdir(OUT + 'icons'))]
sw = open(H + 'pwa_sw_template.js', encoding='utf-8').read().replace('__VERSION__', VERSION).replace('__PRECACHE__', json.dumps(precache))
open(OUT + 'sw.js', 'w', encoding='utf-8').write(sw)

# ---- 6) offline page (only used if index.html itself was never cached) ----
open(OUT + 'offline.html', 'w', encoding='utf-8').write(f'''<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{APP_NAME}</title>
<meta name="theme-color" content="{THEME}"><style>body{{margin:0;min-height:100vh;display:grid;place-items:center;background:{BG};color:#e6f1ff;font:16px system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}}img{{width:96px;height:96px}}p{{color:#8197b5;max-width:28em;line-height:1.8}}button{{font:inherit;margin-top:12px;padding:10px 22px;border-radius:12px;border:0;background:#22d3ee;color:#001018;font-weight:700}}</style></head>
<body><main><img src="/icons/icon-192.png" alt=""><h1 style="font-size:20px">{APP_NAME}</h1><p>لا يوجد اتصال بالإنترنت، ولم يُحفظ التطبيق على هذا الجهاز بعد. اتصل بالإنترنت مرة واحدة ليُحفظ، ثم يعمل دون اتصال.</p><button onclick="location.reload()">إعادة المحاولة</button></main></body></html>''')

# ---- 7) Cloudflare Pages headers ----
open(OUT + '_headers', 'w').write('''/config.js
  Cache-Control: no-cache
  Content-Type: application/javascript; charset=utf-8

/sw.js
  Cache-Control: no-cache
  Service-Worker-Allowed: /
  Content-Type: application/javascript; charset=utf-8

/manifest.webmanifest
  Cache-Control: no-cache
  Content-Type: application/manifest+json; charset=utf-8

/
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache

/glb/*
  Cache-Control: public, max-age=0, must-revalidate

/books/*
  Cache-Control: public, max-age=0, must-revalidate

/icons/*
  Cache-Control: public, max-age=604800

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
''')

# ---- 8) index.html: PWA tags in <head>, service-worker registration, standalone shim ----
html = open(SITE + 'index.html', encoding='utf-8').read()
head_tags = (
    f'<meta name="theme-color" content="{THEME}">'
    f'<meta name="description" content="{manifest["description"]}">'
    '<link rel="manifest" href="/manifest.webmanifest">'
    '<link rel="icon" type="image/png" sizes="48x48" href="/icons/favicon-48.png">'
    '<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">'
    '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">'
    '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">'
    f'<meta name="apple-mobile-web-app-title" content="{APP_NAME}"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
    # Outside Claude there is no window.claude: give the app the same "not available" answer it already handles (instead of a ReferenceError)
    '<script>window.claude=window.claude||{use:async function(){return null}};</script>'
    '<script src="/config.js"></script>'
)
assert html.startswith('<!doctype html><html><head>'), 'unexpected index.html start'
html = html.replace('<!doctype html><html><head>', '<!doctype html><html lang="ar"><head>' + head_tags, 1)
reg = ('<script>if("serviceWorker" in navigator){addEventListener("load",function(){navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(function(e){console.warn("SW",e)})})}</script>')
assert html.rstrip().endswith('</body></html>'), 'unexpected index.html end'
html = html.rstrip()[:-len('</body></html>')] + reg + '</body></html>'
# with a valid /config.js every AI feature goes to the assistant server; this text is only reached if config.js is missing or invalid
n = html.count('متاح عند فتح الصفحة داخل Claude')
html = html.replace('متاح عند فتح الصفحة داخل Claude', 'غير متاح: إعدادات خادم المساعد (config.js) ناقصة أو غير صالحة')
open(OUT + 'index.html', 'w', encoding='utf-8').write(html)

files = sum(len(f) for _, _, f in os.walk(OUT))
big = [os.path.join(r, f)[len(OUT):] for r, _, fs in os.walk(OUT) for f in fs if os.path.getsize(os.path.join(r, f)) > 25 * 1024 * 1024]
print(f'PWA built: {OUT}  version {VERSION}  files {files}  ai-messages {n}  over-25MiB {big or "none"}')
