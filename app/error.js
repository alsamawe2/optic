'use client';
// حاجز أخطاء: خطأ عرض واحد ما يبيّض التطبيق كله، يطلع رسالة وزر إعادة المحاولة
export default function Error({ reset }) {
  return (<main style={{ maxWidth: 420, textAlign: 'center', paddingTop: 48 }}>
    <h2>صار خطأ غير متوقع</h2>
    <p className="m">ما ضاع شي من بياناتك. جرّب مرة ثانية.</p>
    <button onClick={() => reset()}>إعادة المحاولة</button>{' '}
    <button className="sec" onClick={() => { location.href = (process.env.NEXT_PUBLIC_BASE_PATH || '') + '/'; }}>الصفحة الرئيسية</button>
  </main>);
}
