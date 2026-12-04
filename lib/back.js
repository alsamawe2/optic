'use client';
// زر الرجوع بأندرويد: كل شاشة/نافذة مفتوحة تسجّل دالة رجوع، والأحدث تتنفذ أولاً
import { useEffect, useRef } from 'react';
const stack = [];
export const runBack = () => { const fn = stack[stack.length - 1]; if (!fn) return false; fn(); return true; };
export function useBack(active, fn) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const h = () => ref.current();
    stack.push(h);
    return () => { const i = stack.lastIndexOf(h); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}
