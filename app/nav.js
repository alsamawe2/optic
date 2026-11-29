'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { sb } from '@/lib/supabase';
export default function Nav() {
  const p = usePathname(), r = useRouter();
  return (<nav>
    <Link href="/stock/" className={p.startsWith('/stock') ? 'on' : ''}>المخزون</Link>
    <Link href="/orders/" className={p.startsWith('/orders') ? 'on' : ''}>الطلبات</Link>
    <a href="#" onClick={async (e) => { e.preventDefault(); await sb.auth.signOut(); r.replace('/'); }}>خروج</a>
  </nav>);
}
