# عدساتي: إدارة مخزون محل البصريات

موقع PWA على GitHub Pages + Supabase (PostgreSQL مُدار). مخزون العدسات حسب النوع والدرجات (SPH / CYL / ADD)، وطلبات تروح للمجهّز عبر واتساب.

الأنواع: فوتو زجاج، ملتي، فوتو ملتي، بلوكات (أزرق/أخضر)، فوتو بلوكات (أزرق/أخضر)، بايفوكل (مع ADD)، بلاستيك أبيض.

## الإعداد (مرة وحدة)
1. **Supabase**: أنشئ مشروع مجاني على supabase.com.
2. **قاعدة البيانات**: SQL Editor → الصق محتوى `supabase/schema.sql` → Run. بعدها شغّل:
   `update app_config set value='مفتاحك-السري' where key='admin_key';`
3. **تسجيل الدخول**: Authentication → Sign In / Providers → Email: أوقف **Confirm email**.
4. **المفاتيح**: Project Settings → API → انسخ `Project URL` و`anon public key` وحطهم بـ `.env.production` (القيمتين `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_ANON_KEY`). الـ anon key مصمم يكون عام، الحماية من RLS.
5. **GitHub Pages**: Settings → Pages → Source: **GitHub Actions**. كل push على `main` ينشر تلقائياً على `https://alsamawe2.github.io/optic/`.

## الاستخدام
- `/optic/admin/`: مفتاح الأدمن ثم إضافة محل (اسم + رقم واتساب + كلمة سر).
- `/optic/`: دخول صاحب المحل برقم واتساب وكلمة السر. بعدها "تثبيت على الشاشة الرئيسية" من المتصفح.
- المخزون: جدول SPH × CYL لكل نوع، تكتب الكمية وتنحفظ فوراً. الطلبات: تختار وتضغط إرسال، يفتح واتساب برسالة جاهزة لرقم المجهّز (`NEXT_PUBLIC_SUPPLIER_WHATSAPP`).

## تطوير محلي
```bash
cp .env.example .env.local   # عبّئ مفاتيح Supabase
npm install && npm run dev
```
نطاق الدرجات وأنواع العدسات بـ `lib/lenses.js` (وقيود القاعدة بـ `supabase/schema.sql`، عدّل الاثنين معاً).
