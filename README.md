# أنس للبصريات: طلبات العدسات

موقع PWA على GitHub Pages + Supabase (PostgreSQL مُدار). طلبات العدسات حسب النوع والدرجات (SPH / CYL / ADD) لكل عين (يمين / يسار)، وتروح تروح للمجهّز عبر واتساب.

الأنواع: فوتو زجاج، ملتي، فوتو ملتي، بلوكات (أزرق/أخضر)، فوتو بلوكات (أزرق/أخضر)، بايفوكل (مع ADD)، بلاستيك أبيض.

## الإعداد (مرة وحدة)
1. **Supabase**: أنشئ مشروع مجاني على supabase.com.
2. **قاعدة البيانات**: SQL Editor → الصق محتوى `supabase/schema.sql` → Run. بعدها شغّل:
   `update app_config set value='مفتاحك-السري' where key='admin_key';`
3. **تسجيل الدخول**: Authentication → Sign In / Providers → Email: أوقف **Confirm email**.
4. **المفاتيح**: Project Settings → API → انسخ `Project URL` و`anon public key` وحطهم بـ `.env.production` (القيمتين `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_ANON_KEY`). الـ anon key مصمم يكون عام، الحماية من RLS.
5. **GitHub Pages**: Settings → Pages → Source: **GitHub Actions**. كل push على `main` ينشر تلقائياً على `https://alsamawe2.github.io/optic/`.

## الاستخدام
- **صاحب المحل** (`/optic/`): يسجل حساب جديد (اسم + رقم واتساب + كلمة سر). بعد الدخول تظهر **شاشة الأنواع** بمربعات (رسمة نظارة لكل نوع)، يدخل النوع اللي يريده، يختار الدرجات لليمين واليسار، وينتقل لنوع ثاني بدون رجوع. القائمة تنحفظ بالجهاز، وبعدها يفتح **قائمة الطلب** الواضحة (جدول لكل نوع)، يضيف ملاحظة، وينسخها أو يرسلها. الطلب يوصل للأدمن من داخل الموقع. تبويب "طلباتي" فيه الإحصائيات والحالات.
- **الأدمن** (من نفس صفحة الدخول، زر "الأدمن" ومفتاح الأدمن):
  - **إحصائيات** أعلى اللوحة: طلبات جديدة، بانتظار تثبيت بغداد، طلبات اليوم، المحلات الفعّالة (اضغط على أي بطاقة لفتح القائمة المناسبة). عدّاد الطلبات الجديدة يظهر بعنوان التبويب، وصوت تنبيه عند وصول طلب (قابل للكتم).
  - **الطلبات**: بحث باسم المحل أو رقمه، وفلترة بالتاريخ والنوع. لكل عدسة: متوفر / بغداد / إلغاء مع ملاحظة تظهر للمحل / حذف. وحذف الطلب كله.
  - **المحلات**: بحث، فلتر (فعّال/معطّل)، إضافة، تعديل بنافذة (الاسم، الرقم، كلمة السر)، تفاصيل المحل وسجل طلباته، تعطيل/تفعيل، حذف.
- عدسة "بغداد": تظهر لصاحب المحل بحالة "غير متوفر: طلب بغداد" مع زرّي **تثبيت** و**إلغاء**. بعد التثبيت تنضاف لقائمة "طلب بغداد" عند الأدمن (زر نسخ القائمة).
- المحل **المعطّل** ما يقدر يدخل ولا يرسل طلبات، وتبقى بياناته.

## إشعار تليغرام (اختياري)
شغّل `supabase/telegram.sql` بعد وضع توكن البوت وchat id. يوصل للأدمن رسالة تلقائية عند كل طلب جديد. التوكن يتخزن بجدول مغلق ما يوصله المتصفح.

## تطوير محلي
```bash
cp .env.example .env.local   # عبّئ مفاتيح Supabase
npm install && npm run dev
```
نطاق الدرجات وأنواع العدسات بـ `lib/lenses.js` (وقيود القاعدة بـ `supabase/schema.sql`، عدّل الاثنين معاً).

## تطبيق أندرويد (Capacitor) و Google Play
- نفس كود الموقع ينبني كتطبيق: `npm run build:app` (بدون مسار `/optic`) ثم `cap sync android`.
- البناء يصير تلقائياً بـ GitHub Actions (`.github/workflows/android.yml`) مع كل تعديل، والناتج بـ Actions → آخر تشغيل → Artifacts:
  - `app-release.aab` للرفع على Google Play.
  - `app-release.apk` للتجربة على الموبايل.
- التوقيع: مفتاح الرفع (upload key) محفوظ بـ GitHub Secrets فقط:
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
- رقم النسخة = رقم تشغيل Actions، فيزيد تلقائياً مع كل رفع.
- معرّف التطبيق: `com.anasoptics.orders` (ما يتغير بعد أول رفع على Play).
- صفحات Play المطلوبة:
  - سياسة الخصوصية: `https://alsamawe2.github.io/optic/privacy/`
  - حذف الحساب: `https://alsamawe2.github.io/optic/delete-account/`
- صور المتجر موجودة بمجلد `store/`.

## الإشعارات (داخل التطبيق + Firebase)
- كل حدث ينحفظ بجدول `notices` ويظهر بتبويب «الإشعارات» (المحل والمدير):
  - طلب جديد → المدير.
  - مراجعة الطلب، عدسة صارت بغداد، إلغاء → المحل.
  - قرار المحل على النقص → المدير.
  - تبليغ للكل → كل المحلات.
- الموبايل (Push) يحتاج ملفات Firebase، مرة وحدة:
  1. Firebase Console → مشروع جديد → Add app → Android → package: `com.anasoptics.orders`.
  2. نزّل `google-services.json` وحطه بـ `android/app/` (أو بـ GitHub Secret باسم `GOOGLE_SERVICES_JSON`). بدونه التطبيق ينبني بدون Push.
  3. Project settings → Service accounts → Generate new private key.
  4. Supabase → Edge Functions → Secrets → `FCM_SERVICE_ACCOUNT` = محتوى الملف كامل.
     - هذا الملف سري: لا ترفعه على GitHub.
  5. Supabase → Edge Functions → دالة جديدة باسم `push` بالكود `supabase/functions/push/index.ts`.
     - طفّي «Verify JWT».
     - أو من الطرفية: `supabase functions deploy push --no-verify-jwt`.
- قاعدة البيانات ترسل أرقام الإشعارات الجديدة للدالة عبر `pg_net`.
  - الرابط محفوظ بـ `app_config.push_url`.

## تحديث قاعدة البيانات تلقائياً
- `.github/workflows/supabase.yml` يشغّل `supabase/schema.sql` على Supabase وحده كلما تغيّر الملف (معاملة وحدة: أي خطأ = ولا تغيير).
- يحتاج GitHub Secret مرة وحدة باسم `SUPABASE_DB_URL`:
  - Supabase ← Connect ← **Session pooler** ← انسخ الرابط وبدّل `[YOUR-PASSWORD]` بكلمة سر القاعدة.
- تشغيل يدوي: Actions ← Supabase schema ← Run workflow.

## الاستهلاك
- التطبيق يسأل كل 15–20 ثانية سؤال صغير (`shop_ping` / `admin_ping`) ويحمّل بس اللي تغيّر.
- لوحة الإدارة تحمّل آخر 30 يوم + كل العدسات اللي تنتظر (جديدة / بغداد)؛ الأقدم من فلتر التاريخ ← «كل السجل».

## الإعدادات والنغمات والتوصيل
- أيقونة ⚙ بالأعلى: المظهر (تلقائي / فاتح / داكن)، الإشعارات، نغمة التنبيه (5 نغمات)، حذف الحساب (للمحل)، ومعلومات التطبيق.
- النغمات: `public/sounds/tone1..5.wav` (داخل التطبيق) ونفس الملفات بـ `android/app/src/main/res/raw/` (قنوات إشعارات الموبايل `orders_t1..5`).
  - تُولَّد بـ `python3 scripts/make-tones.py`.
  - نغمة كل جهاز تنحفظ بـ `push_tokens.tone`، ودالة `push` ترسل للقناة المناسبة.
- طلب توصيل مباشر: عمود `orders.delivery` (`daily` = توصيل اليوم مجاني، `second` = التوصيل الثاني بعد العصر 3000 د.ع).

## الحسابات (للمدير)
- تبويب «الحسابات»: إجمالي كل محل (طلبات وعدسات) مع فلتر الفترة، والضغط على محل يفتح ملخصه (حسب النوع والحالة والشهر وأجور التوصيل) مع زر نسخ للواتساب.
- يعتمد على `admin_accounts` و`admin_shop_summary` بـ `schema.sql`.
