import Link from 'next/link';
export default function NotFound() {
  return (<main style={{ maxWidth: 420, textAlign: 'center', paddingTop: 48 }}><h2>الصفحة غير موجودة</h2><p><Link href="/">الصفحة الرئيسية</Link></p></main>);
}
