# نشر «مختبر الحاسوب» على Cloudflare Pages ثم تحويله إلى APK بـ PWABuilder

## 1) النشر
- **الطريقة الأولى (رفع مباشر):** Cloudflare → Workers & Pages → Create → Pages → **Upload assets**، ثم ارفع **محتوى هذا المجلد كما هو**: ‏`index.html` في الجذر، لا داخل مجلد فرعي.
- **الطريقة الثانية (Git):** ضع محتوى المجلد في مستودع، واترك Build command فارغاً، واجعل Build output directory = `/` (جذر المستودع).
- ملف `_headers` يقرؤه Cloudflare Pages تلقائياً، وفيه:
  - إعدادات Service Worker ونوع الـ manifest.
  - منع التخزين القديم لـ index.html.

- **`config.js`:** فيه رابط مشروع Supabase والمفتاح العام (`sb_publishable_…`) فقط، وهما قيمتان عامتان بطبيعتهما. لا تضع فيه أبداً المفتاح السري أو مفتاح النموذج؛ التطبيق يرفض تشغيل المساعد إن وجد مفتاحاً سرياً.
- **قبل أن يعمل المساعد الذكي:** نفّذ خطوات `DEPLOY.md` في جذر المشروع: قاعدة البيانات، ونشر الدالة، والأسرار، وإضافة نطاق موقعك إلى `ALLOWED_ORIGINS`.

## 2) التحقق قبل PWABuilder
افتح الموقع المنشور في Chrome على الهاتف، ثم من القائمة اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».

## 3) PWABuilder → APK
1. افتح https://www.pwabuilder.com وضع رابط موقعك على Cloudflare (يبدأ بـ https://).
2. اختر **Package for stores** ثم **Android**، وفي الخيارات:
   - **Package ID:** `com.complab.education`
   - **App name:** مختبر الحاسوب
   - **Signing key:** «Create new»، واحفظ ملف المفتاح وكلمات المرور؛ تحتاجها لكل تحديث.
3. نزّل الحزمة: ‏APK للتجربة، وAAB لـ Google Play.
4. داخل الحزمة ملف **assetlinks.json**. ارفعه إلى موقعك في المسار `/.well-known/assetlinks.json`: ضعه في مجلد `.well-known` بجانب index.html، ثم أعد النشر. بدونه يعمل التطبيق، لكن يظهر شريط عنوان المتصفح أعلاه.

## الملفات
**أُضيفت:**
- `config.js` (إعدادات الاتصال العامة بخادم المساعد)
- `manifest.webmanifest`
- `sw.js`
- `offline.html`
- `_headers`
- `icons/` (192 و512، عادية وmaskable، وapple-touch-icon، وfavicon)
- `screenshots/`
- `DEPLOY.md`

**استُبدل:** `index.html` (نفس الصفحة مع وسوم PWA وتسجيل Service Worker فقط).

**كما هي دون تغيير:** `books/` و`glb/` و`thumbs/`.
