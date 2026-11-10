# tools/web_preview — مصدر تطبيق الويب (PWA)

البناء من جذر المشروع: `npm run build` (= `scripts/build_web.sh`) → `dist/`.

| الخطوة | الأداة | الناتج |
|---|---|---|
| حمولات المجسّمات | `node tools/glb/pack.js tools/web_preview/out/site/glb` | `out/site/glb/*.b64.txt` (+ `mobile/assets/3d/glbjs/` لتطبيق Flutter) |
| الصفحة | `python3 tools/web_preview/build3.py` | `out/app3.html` (صفحة واحدة) + `out/site/` (index.html، glb، thumbs، books) |
| PWA | `python3 tools/web_preview/build_pwa.py` | `out/pwa/` = manifest + sw.js + الأيقونات + config.js + _headers |

- **المصادر:** `src/` (الأساس) ثم `main3.js … main13_remote.js` و`extra3.css … extra9.css` بالترتيب الذي يجمعه `build3.py`.
- **`src/grounding_iife.js`:** نسخة مجمّعة من `supabase/functions/study-assistant/grounding.ts` (esbuild --format=iife --global-name=Grounding). أي تعديل على grounding.ts يحتاج إعادة تجميعها.
- **`books/`:** بيانات الكتب (صور الصفحات + النص) من `tools/ingest_book.py pack --site tools/web_preview/books`.
- **`pwa_assets/`:** الأيقونات ولقطات الشاشة (`node make_pwa_assets.js`)، و`config.js` (الرابط والمفتاح العام فقط)، و`DEPLOY.md` الذي يُنسخ إلى جذر الموقع.
- **داخل معاينة Claude** (`out/app3.html` منشوراً كـ Artifact) لا يوجد config.js، فتعمل ميزات الذكاء عبر `claude.use('sample')` كما كانت.

## الاختبارات
من جذر المشروع: `bash scripts/test_all.sh web` (يشغّل خادمين محليين على 8770 للموقع و8790 لـ PWA، ثم كل ملفات `tests/SUITE.txt`).
ملف واحد: من هذا المجلد `node tests/t7.js` بعد تشغيل `python3 -m http.server 8770 -d out/site`.
- `tests/mock_supabase.mjs`: خادم Supabase وهمي محلي (Auth + Data API + الدالة بوحدة CORS الحقيقية) تستعمله `srv1.mjs` و`srv2.mjs`.
- `tests/crawl1.mjs`: يمرّ على كل التبويبات والصفحات والأزرار، ويبلّغ عن الأزرار الميتة والروابط الفارغة والصور المكسورة وأخطاء الصفحة.
