'use client';
// حاجز أخطاء أعلى مستوى (لو انكسر الـ layout نفسه)
export default function GlobalError({ reset }) {
  return (<html lang="ar" dir="rtl"><body style={{ fontFamily: 'system-ui,Tahoma,sans-serif', textAlign: 'center', padding: '64px 16px' }}>
    <h2>صار خطأ غير متوقع</h2><p>جرّب مرة ثانية.</p>
    <button onClick={() => reset()} style={{ padding: '10px 20px', fontSize: 16 }}>إعادة المحاولة</button>
  </body></html>);
}
