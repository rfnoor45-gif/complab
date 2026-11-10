# مختبر الحاسوب — CompLab

تطبيق تعليمي عربي لطلبة التعليم المهني في العراق (الحاسوب وتقنية المعلومات).

**ما فيه:**
- كتب المرحلة: قارئ صفحات، وبحث، وتلخيص.
- مختبرات تفاعلية بمجسّمات ثلاثية الأبعاد.
- محاكاة الشبكات والبوابات المنطقية.
- تحديات وأسئلة.
- مساعد ذكي:
  - يجيب من الكتب مع رقم الصفحة في الأسئلة الدراسية؛
  - يجيب من المعرفة التقنية العامة في المختبر؛
  - يحفظ محادثات وتقدّم كل طالب على حسابه.

**خطوات النشر كاملة في [`DEPLOY.md`](DEPLOY.md).**
**التغييرات وحالة الاختبارات في [`docs/REPORT.md`](docs/REPORT.md).**

## المكونات

| الجزء | المكان | التقنية |
|---|---|---|
| تطبيق الويب (PWA) | `tools/web_preview/` (المصدر)، ثم `dist/` (الناتج) | HTML/CSS/JS بلا إطار، وthree.js للمجسّمات، وService Worker |
| تطبيق الهاتف | `mobile/` | Flutter (المختبرات نفسها في WebView) |
| قاعدة البيانات | `supabase/migrations`، `supabase/seed` | PostgreSQL على Supabase، مع RLS على كل الجداول |
| الخادم | `supabase/functions/study-assistant` | Supabase Edge Function (Deno) |
| أدوات المحتوى | `tools/` | Python/Node: رفع الكتب، توليد المجسّمات، الأسئلة |

## هيكل المجلدات

```
README.md  DEPLOY.md  .env.example  package.json  wrangler.toml  .gitignore
scripts/
  build_web.sh            ← يبني تطبيق الويب في dist/   (npm run build)
  test_all.sh             ← كل الاختبارات             (npm test)
dist/                     ← نسخة جاهزة للرفع إلى Cloudflare Pages (ناتج البناء؛ مستثنى من Git)
tools/web_preview/        ← مصدر تطبيق الويب
  src/  main*.js  extra*.css    الواجهة والمنطق
  main13_remote.js              الاتصال بـ Supabase: الدخول، المساعد، السجل، التقدّم، الملخصات
  books/                        بيانات الكتب التسعة (صور الصفحات + النص المستخرج)
  pwa_assets/                   الأيقونات وconfig.js (القيم العامة) وDEPLOY.md الخاص بالموقع
  build3.py  build_pwa.py       البناء
  tests/                        اختبارات المتصفح (Playwright) + خادم Supabase وهمي للاختبار
mobile/                   ← تطبيق Flutter (assets/3d و assets/net و assets/logic: المختبرات المشتركة مع الويب)
supabase/
  migrations/ 0001…0012   المخطط (إضافي فقط)
  seed/                   المناهج والكتب والأسئلة ونص الصفحات
  deploy/schema_all.sql   المخطط كاملاً في ملف واحد (لمحرر SQL)
  functions/study-assistant/   الخادم + اختباراته
  load_seed.sh            يطبّق الترحيلات مرة واحدة لكل منها، ثم البيانات
  config.toml             إعداد الدالة (verify_jwt = false؛ الدالة تتحقق بنفسها)
  tests/                  اختبار السلسلة كاملة وRLS على PostgreSQL محلي
tools/                    أدوات المحتوى (الكتب، المجسّمات، الأسئلة، التحديات)
docs/                     التقارير
```

## التشغيل السريع

```bash
npm run build                       # يحتاج python3 و node 18+ فقط، ويُخرج dist/
python3 -m http.server -d dist 8080 # ثم افتح http://localhost:8080
```

**الإعدادات العامة** في `tools/web_preview/pwa_assets/config.js`: الرابط والمفتاح العام فقط. يمكن تمريرهما بدلاً من ذلك عند البناء كمتغيرين `SUPABASE_URL` و`SUPABASE_PUBLISHABLE_KEY`.

**كل متغيرات البيئة** موثّقة في [`.env.example`](.env.example)، مع بيان أيها عام وأيها سري.

## الاختبارات

```bash
npm install && npx playwright install chromium   # مرة واحدة، لاختبارات المتصفح
npm run build
npm test            # أو: npm run test:unit | test:db | test:web
```

| المجموعة | ما تختبره | تحتاج |
|---|---|---|
| `unit` | منطق المساعد (البحث في الكتاب، الملخصات، نطاقات الصفحات، CORS، الأسئلة)، ومحاكيات الشبكات والبوابات، وبيانات المجسّمات | Node 22+ |
| `db` | الترحيلات كلها على PostgreSQL 16 محلي، بلا صلاحيات افتراضية كما في Supabase الحالي، مرتين، ثم RLS والصلاحيات بأدوار الواجهة | خادم محلي على `/tmp/pgt:5433` (انظر `supabase/tests/full_chain.sh`) |
| `web` | التطبيق في Chromium بحجم هاتف 400×800، ومعه زاحف يمر على كل الصفحات والأزرار | Playwright + Chromium |

**ما تغطيه مجموعة `web`:**
- المختبرات ثلاثية الأبعاد، والكتب، والتحديات، والملخصات، والملف الشخصي، وPWA.
- المساعد، وتسجيل الدخول، والتقدّم، مقابل خادم Supabase وهمي محلي.

**لا يوجد اختبار** يتصل بمشروع Supabase الحقيقي أو بنموذج الذكاء الحقيقي.

## إضافة كتاب جديد

```bash
python3 tools/ingest_book.py ingest BOOK.pdf --out books_out     # OCR + الفهرس + صور الصفحات
python3 tools/ingest_book.py pack books_out/<slug> --site tools/web_preview/books
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… python3 tools/ingest_book.py upload books_out/<slug> --grade-id … --subject-id …
```

**ما تحتاجه الأداة:**
- `tesseract` و`poppler-utils` و`Pillow`.
- المفتاح السري. يُستعمل على حاسوبك فقط ولا يدخل التطبيق.

## الأمان

- **المفاتيح:**
  - لا يوجد في الواجهة أي مفتاح سري. سكربت البناء يرفض `sb_secret_`، والتطبيق يرفض العمل إن وجده.
  - مفتاح النموذج يبقى في أسرار الخادم.
  - الدالة تتحقق من الطالب في كل طلب.
- **حماية البيانات:**
  - RLS مفعّل على كل الجداول الـ22.
  - كل طالب يقرأ ويكتب صفوفه فقط.
  - الكتب مقصورة على مرحلة الطالب.
- **CORS:** محصور في النطاقات المذكورة في `ALLOWED_ORIGINS`.

## الحقوق

نصوص الكتب وصورها تعود لوزارة التربية العراقية. **لا تنشر المستودع علناً ولا التطبيق للعموم دون إذن.**
