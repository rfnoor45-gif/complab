# دليل النشر خطوة بخطوة — مختبر الحاسوب CompLab

**مشروع Supabase:** `gytwdfpanucmpyiqnpkl` — `https://gytwdfpanucmpyiqnpkl.supabase.co`

نفّذ الأقسام بالترتيب: قاعدة البيانات، ثم تسجيل الدخول، ثم الخادم، ثم الموقع. **لم يُنفَّذ أي منها على مشروعك بعد.** كل ما في الحزمة اختُبر على قاعدة PostgreSQL محلية مؤقتة وخادم وهمي محلي فقط.

## ما الذي يذهب أين

| القيمة | النوع | مكانها |
|---|---|---|
| رابط المشروع `https://…supabase.co` | عامة | `dist/config.js`، `mobile/.env` |
| المفتاح العام `sb_publishable_…` | عامة | `dist/config.js`، `mobile/.env` |
| `ANTHROPIC_API_KEY` (مفتاح النموذج) | **سرية** | أسرار Edge Function فقط |
| `ALLOWED_ORIGINS` (نطاقات موقعك) | إعداد | أسرار Edge Function |
| كلمة مرور قاعدة البيانات | **سرية** | حاسوبك فقط، لـ `load_seed.sh` |
| المفتاح السري `sb_secret_…` / `service_role` | **سرية** | حاسوبك فقط، لأداة رفع الكتب الجديدة. الدالة تحصل عليه من المنصة تلقائياً |

**حماية من الخطأ:** سكربت البناء يرفض أي مفتاح سري في `config.js`، والتطبيق يرفض تشغيل المساعد إن وجد واحداً.

**الأدوات على حاسوبك:**
- **Supabase CLI:** تأكد منه بالأمر `supabase --version`.
- **`psql`:** عميل PostgreSQL، لتحميل البيانات.
- **Python 3 وNode 18+:** للبناء فقط.

---

## 1) قاعدة البيانات

### أ. نسخة احتياطية أولاً
إن كانت في المشروع بيانات، خذ نسخة احتياطية:
- من **Database ← Backups**، إن كانت خطتك تتيح ذلك؛
- أو بالأمر: `pg_dump "$DATABASE_URL" > before.sql`.

**كل الترحيلات إضافية فقط:** لا تحذف ولا تعيد تسمية أي جدول أو عمود أو بيانات.

### ب. رابط الاتصال
Supabase ← **Connect** ← **Session pooler**. انسخ الرابط وضع فيه كلمة مرور قاعدة البيانات، وهي غير المفتاح العام:
```bash
export DATABASE_URL='postgresql://postgres.gytwdfpanucmpyiqnpkl:<كلمة-المرور>@aws-0-<region>.pooler.supabase.com:5432/postgres'
```

### ج. معاينة ثم تطبيق
```bash
cd supabase
./load_seed.sh --dry-run     # يطبع ما سيُطبَّق فقط، ولا يغيّر شيئاً
./load_seed.sh               # التطبيق الفعلي
```

**ما يطبّقه السكربت:**
1. **الترحيلات** `0001` و`0002` و`0005` إلى `0012` بالترتيب، **كل ترحيل مرة واحدة**.
   - يسجّل ما طُبّق في `complab_admin.applied_migrations`، وهو مخطط خاص لا تعرضه واجهة البيانات.
   - يتعرّف على قاعدة جُهّزت بنسخة قديمة من السكربت، فلا يعيد ما فيها.
2. **البيانات:**
   - المناهج، والكتب التسعة ومقاطعها، والأسئلة؛
   - ربط كل كتاب بمرحلته؛
   - نص كل صفحة (1712 صفحة) وفهرس الفصول.
   - ملفات البيانات تحديث أو إضافة فقط، وإعادة تشغيلها آمنة.

**عن ترقيم الملفات:** الأرقام `0003` و`0004` و`0005_questions` ملفات بيانات في `seed/`، لا ترحيلات. لذلك تتخطاها أرقام الترحيلات.

**بديل للمخطط وحده، في مشروع جديد فارغ:** الصق `supabase/deploy/schema_all.sql` في **SQL Editor** وشغّله مرة واحدة، فهو يعمل في معاملة واحدة. ثم شغّل `./load_seed.sh` للبيانات، لأن حجمها نحو 10 MB ولا يناسب المحرر.

### د. لماذا يوجد الترحيلان 0011 و0012
- **`0011_api_grants`:** منذ 30 أكتوبر 2026 لا يمنح Supabase أدوار الواجهة صلاحيات على الجداول الجديدة تلقائياً. بدون هذا الترحيل تفشل كل الطلبات بخطأ `42501 permission denied`. حماية RLS باقية، وهي التي تحدد أي صفوف يراها كل طالب.
- **`0012_student_state`:** جدول جديد لتقدّم الطالب في الويب: النقاط والإنجازات والتحديات ومواضع القراءة. يجد الطالب تقدّمه على أي جهاز. تقدّم الدروس يُكتب في `student_progress`، وهو الجدول نفسه الذي يستعمله تطبيق Flutter.

### هـ. تحقّق في SQL Editor
```sql
select name from complab_admin.applied_migrations order by 1;      -- 10 صفوف: 0001 … 0012
select count(*) from public.books;                                  -- 9
select count(*) from public.book_pages;                             -- 1712
select tablename from pg_tables where schemaname='public' and not rowsecurity;   -- لا شيء
```

---

## 2) تسجيل الدخول (Supabase Auth)

1. **Authentication ← Sign In / Providers ← Email:** يجب أن يكون مفعّلاً.
   - إذا تركت «Confirm email» مفعّلاً، تصل الطالب رسالة تأكيد.
   - رابط الرسالة يفتح موقعك ويسجّل دخوله تلقائياً.
2. **Authentication ← URL Configuration:**
   - **Site URL:** رابط موقعك على Cloudflare، مثل `https://complab.pages.dev`.
   - **Redirect URLs:** أضف `https://complab.pages.dev/**`، وإن أردت معاينات Cloudflare أضف أيضاً `https://*.complab.pages.dev/**`.
   - **بدون هذا** تعيد روابط التأكيد واستعادة كلمة المرور الطالب إلى `localhost`.
3. **البريد للاستعمال الفعلي:** خدمة البريد المدمجة في Supabase محدودة العدد. اضبط SMTP خاصاً بك من **Authentication ← Emails ← SMTP**.

**ما يدعمه التطبيق:**
- إنشاء حساب، وتأكيد كلمة المرور عند الإنشاء؛
- تسجيل الدخول والخروج؛
- «نسيت كلمة المرور؟»، ثم رابط يفتح نافذة «كلمة مرور جديدة»؛
- رسالة صريحة عند فتح رابط منتهي الصلاحية.

---

## 3) الخادم: Edge Function `study-assistant`

```bash
supabase login
supabase link --project-ref gytwdfpanucmpyiqnpkl

cp supabase/functions/.env.example supabase/functions/.env   # الملف مستثنى من Git
# عدّل supabase/functions/.env: ضع ANTHROPIC_API_KEY ونطاق موقعك في ALLOWED_ORIGINS
supabase secrets set --env-file supabase/functions/.env

supabase functions deploy study-assistant --no-verify-jwt
```

**لماذا `--no-verify-jwt`:**
- فحص المنصة المدمج لا يفهم المفاتيح الجديدة (`sb_publishable_` و`sb_secret_`).
- الدالة تتحقق بنفسها من الطالب في كل طلب عبر `auth.getUser`، وترفض أي طلب بلا رمز دخول طالب حقيقي (401).
- الإعداد نفسه موجود في `supabase/config.toml`.

**`ALLOWED_ORIGINS`:**
- إن لم يُضبط، تُرفض كل المتصفحات. تطبيق Flutter لا يتأثر.
- الصيغة `https://*.complab.pages.dev` تسمح بروابط المعاينة لمشروعك فقط.
- **لا يُستعمل `*` أبداً.**

### التحقق من الطرفية

**أ. السماح بالمتصفح (CORS):**
```bash
curl -i -X OPTIONS https://gytwdfpanucmpyiqnpkl.supabase.co/functions/v1/study-assistant \
  -H 'Origin: https://complab.pages.dev' -H 'Access-Control-Request-Method: POST'
```
المتوقع: `204` مع `access-control-allow-origin: https://complab.pages.dev`.

**ب. رمز دخول لحساب طالب تجريبي:** أنشئ الحساب من الموقع أولاً، ثم:
```bash
PUB='sb_publishable_h5ttPcMukpSHz5L7I44vkg_1gzVoYy4'
TOKEN=$(curl -s 'https://gytwdfpanucmpyiqnpkl.supabase.co/auth/v1/token?grant_type=password' \
  -H "apikey: $PUB" -H 'content-type: application/json' \
  -d '{"email":"student@example.com","password":"…"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["access_token"])')
```

**ج. سؤال دراسي:**
```bash
curl -N https://gytwdfpanucmpyiqnpkl.supabase.co/functions/v1/study-assistant \
  -H "apikey: $PUB" -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"question":"ما هو المعالج؟","grade_id":"20050199-fd9b-5586-9751-ed9bf125adee","stream":true}'
```

**المتوقع:** أسطر `data: {"t":"meta"…}`، ثم `{"t":"text"…}`، ثم `{"t":"done","status":"answered","citations":[…]}`.

**إن ظهر خطأ:**
- `not_configured`: مفتاح النموذج غير مضبوط.
- `42501`: الترحيل 0011 لم يُطبَّق.

---

## 4) الموقع على Cloudflare Pages

### الطريقة أ: رفع مباشر، دون Git
1. ارفع **محتوى مجلد `dist/`** من هذه الحزمة، وهو مبني ومختبر.
2. من **Workers & Pages ← Create ← Pages ← Upload assets**، اسحب مجلد `dist` نفسه. يجب أن يصبح `index.html` و`config.js` في جذر الموقع.
3. أو من سطر الأوامر: `npx wrangler pages deploy dist --project-name complab`.

### الطريقة ب: من GitHub، ويبني Cloudflare بنفسه
1. ارفع المشروع إلى مستودع **خاص** (انظر القسم 5).
2. **Workers & Pages ← Create ← Pages ← Connect to Git** واختر المستودع.
3. اضبط البناء:
   - **Framework preset:** None
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. اختياري: في **Settings ← Environment variables** أضف `SUPABASE_URL` و`SUPABASE_PUBLISHABLE_KEY`. إن لم تضفهما تُستعمل قيم `tools/web_preview/pwa_assets/config.js`.
   - البناء يحتاج Python 3 وNode 18+، وكلاهما موجود في بيئة البناء القياسية في Cloudflare.
   - إن طلب Cloudflare إصداراً محدداً، أضف `NODE_VERSION=22`.

### بعد النشر
1. أضف رابط الموقع النهائي إلى:
   - `ALLOWED_ORIGINS` في الخادم، ثم أعد `supabase secrets set …`؛
   - Site URL وRedirect URLs في القسم 2.
2. افتح الموقع على الهاتف وجرّب: إنشاء حساب، ثم سؤال في «المساعد»، ثم مختبراً ثلاثي الأبعاد، ثم كتاباً.

**تحويله إلى تطبيق Android:** موضّح في `dist/DEPLOY.md` (PWABuilder، ومعرّف الحزمة `com.complab.education`).

---

## 5) GitHub

- **الطريقة الموصى بها:** git من حاسوبك، أو GitHub Desktop:
  ```bash
  git init && git add . && git commit -m "CompLab"
  git branch -M main && git remote add origin https://github.com/<you>/complab.git && git push -u origin main
  ```
- **ملف `.gitignore` يستثني:**
  - مخرجات البناء: `dist/` و`tools/web_preview/out/`؛
  - كل ملفات `.env` السرية؛
  - الأرشيفات.
- **المستودع نحو 90 MB و682 ملفاً، ولا يوجد ملف فوق 20 MB.**
- **حد الرفع من المتصفح:** موقع GitHub لا يقبل أكثر من 100 ملف في المرة الواحدة، والمشروع فيه أكثر من ذلك بكثير. لذلك استعمل git أو GitHub Desktop.
- **⚠️ اجعل المستودع خاصاً (Private):** نصوص الكتب وصورها تعود لوزارة التربية العراقية، ولا تُنشر علناً دون إذن.

---

## 6) تطبيق Flutter (اختياري)

```bash
cd mobile
flutter create . --platforms=android,ios     # ينشئ مجلدي android و ios لأنهما غير موجودين في المستودع
flutter pub get
flutter analyze && flutter test
flutter run
```

**الإعدادات في `mobile/.env`:** فيه الرابط والمفتاح العام فقط، ويجب أن يوجد هذا الملف لأن `pubspec.yaml` يضمّه.

**إن ظهر خطأ `Invalid JWT` قبل تسجيل الدخول:** قد يكون إصدار `supabase_flutter` لا يتعامل مع المفاتيح الجديدة. ضع في `mobile/.env` المفتاح القديم `anon`، من **Settings ← API Keys ← Legacy**.

---

## 7) الرجوع عند مشكلة

- **الموقع:** Cloudflare Pages ← Deployments ← «Rollback» إلى نشر سابق.
- **الخادم:**
  - أعد نشر النسخة السابقة.
  - للإيقاف المؤقت احذف `ANTHROPIC_API_KEY`؛ عندها يقول المساعد صراحةً إنه غير مفعّل.
- **قاعدة البيانات:** استرجع النسخة الاحتياطية من الخطوة 1-أ.
