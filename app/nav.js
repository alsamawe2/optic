'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/client';
export default function Nav() {
  const p = usePathname();
  return (<nav>
    <Link href="/stock" className={p === '/stock' ? 'on' : ''}>المخزون</Link>
    <Link href="/orders" className={p === '/orders' ? 'on' : ''}>الطلبات</Link>
    <a href="#" onClick={async (e) => { e.preventDefault(); await api('/api/logout', {}); location.href = '/'; }}>خروج</a>
  </nav>);
}
