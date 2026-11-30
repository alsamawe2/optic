'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { sb } from '@/lib/supabase';
import { List, Out } from './icons';
export default function Nav() {
  const p = usePathname(), r = useRouter();
  return (<nav>
    <Link href="/orders/" className={p.startsWith('/orders') ? 'on' : ''}><List /><span>الطلبات</span></Link>
    <a href="#" onClick={async (e) => { e.preventDefault(); await sb.auth.signOut(); r.replace('/'); }}><Out /><span>خروج</span></a>
  </nav>);
}
