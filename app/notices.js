'use client';
import { useEffect, useState } from 'react';
import { Mega, Trash, Send, BellX } from './icons';
import { beep } from '@/lib/beep';
import { pushStatus, appInfo } from '@/lib/push';
// قائمة الإشعارات (للمحل وللمدير). غير المقروء مميز، والتبليغ العام عليه شارة
export function NoticeList({ items, seen, onDelete }) {
  if (!items.length) return <div className="card"><p className="m">لا توجد إشعارات بعد</p></div>;
  return (<ul className="rows notices">{items.map((n) => (
    <li key={n.id} className={'item notice' + (n.id > seen ? ' unread' : '') + (n.target === 'all' ? ' all' : '')}>
      <div className="ln"><div className="ln-top">{n.target === 'all' && <span className="chip s-conf">تبليغ</span>}<b>{n.title}</b></div>
        {n.body && <div className="nb">{n.body}</div>}
        <div className="m">{new Date(n.created_at).toLocaleString('ar-IQ')}</div></div>
      {onDelete && n.target === 'all' && <div className="side"><button className="ib sm-ib danger" title="حذف التبليغ" aria-label="حذف التبليغ" onClick={() => onDelete(n)}><Trash /></button></div>}
    </li>))}</ul>);
}
// نموذج التبليغ للكل (المدير)
export function Broadcast({ onSend }) {
  const [t, setT] = useState(''), [b, setB] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e) => { e.preventDefault(); if (!t.trim() || busy) return; setBusy(true); if (await onSend(t.trim(), b.trim())) { setT(''); setB(''); } setBusy(false); };
  return (<form className="card bc" onSubmit={go}><b><Mega className="ic" /> تبليغ لكل المحلات</b>
    <input maxLength="120" placeholder="العنوان (مثال: عطلة يوم الجمعة)" value={t} onChange={(e) => setT(e.target.value)} />
    <textarea rows="3" maxLength="1000" placeholder="التفاصيل (اختياري)" value={b} onChange={(e) => setB(e.target.value)} />
    <button disabled={busy || !t.trim()}><Send /> إرسال للكل</button></form>);
}
// تشغيل/إلغاء الإشعارات (داخل قائمة الإشعارات). الملغاة: شخط أحمر على الجرس
const PS = {
  web: ['m', 'هذا المتصفح ما يدعم الإشعارات بالخلفية'],
  webask: ['m', 'إشعارات الجهاز بعدها مو مفعّلة'],
  iosadd: ['m', 'للإشعارات على الآيفون: افتح الموقع بـ Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية»، وافتحه من الأيقونة'],
  iosold: ['bad', 'الإشعارات تحتاج iOS 16.4 أو أحدث. حدّث الآيفون من الإعدادات ← عام'],
  webdenied: ['bad', 'إذن الإشعارات مرفوض: إعدادات الجهاز ← الإشعارات ← أنس للبصريات ← سماح'],
  websql: ['bad', 'تحتاج تشغيل ملف schema.sql الجديد'],
  webfn: ['bad', 'السيرفر بعده ما جاهز لإشعارات الويب (دالة push تحتاج تحديث)'],
  idle: ['m', 'لم يبدأ تسجيل الجهاز بعد، اضغط «إعادة التسجيل»'],
  nobuild: ['bad', 'هذه النسخة بُنيت بدون Firebase'],
  wait: ['m', 'جاري تسجيل الجهاز للإشعارات…'],
  ok: ['good', 'الجهاز مسجّل للإشعارات ✓'],
  denied: ['bad', 'إذن الإشعارات مرفوض: إعدادات الهاتف ← التطبيقات ← الإشعارات ← سماح'],
  error: ['bad', 'تعذّر التسجيل'],
  timeout: ['bad', 'ما وصل رد من خدمة الإشعارات، تأكد من الإنترنت وأعد المحاولة'],
  savefail: ['bad', 'فشل حفظ الجهاز'],
};
// بطاقة تطلع بالصفحة الرئيسية إذا إشعارات الويب بعدها مو مفعّلة (آيفون خصوصاً). تنخفي بعد التفعيل أو الإغلاق
export function PushPrompt({ on, onAsk }) {
  const [s, setS] = useState(''), [hide, setHide] = useState(true);
  useEffect(() => { const f = () => setS(pushStatus().s); f(); try { setHide(localStorage.getItem('push-ask') === pushStatus().s); } catch { setHide(false); }
    window.addEventListener('push-status', f); return () => window.removeEventListener('push-status', f); }, []);
  if (!on || hide || (s !== 'webask' && s !== 'iosadd')) return null;
  const close = () => { setHide(true); try { localStorage.setItem('push-ask', s); } catch {} };
  return (<div className="card pask"><span className="grow"><b>{s === 'webask' ? 'فعّل الإشعارات' : 'ثبّت التطبيق على الآيفون'}</b>
    <span className="m">{s === 'webask' ? 'حتى يوصلك التنبيه والتطبيق مسدود' : PS.iosadd[1]}</span></span>
    {s === 'webask' && <button onClick={onAsk}>تفعيل</button>}<button className="ib sm-ib" aria-label="إخفاء" onClick={close}>✕</button></div>);
}
export function NoticeToggle({ on, onToggle, onRetry }) {   // تجربة الصوت تفعّل الصوت بالمتصفح أيضاً
  const [ps, setPs] = useState(null), [info, setInfo] = useState(null);
  useEffect(() => { setInfo(appInfo()); const f = () => setPs({ ...pushStatus() }); f(); window.addEventListener('push-status', f); return () => window.removeEventListener('push-status', f); }, []);
  const st = on && ps && PS[ps.s];
  return (<div className={'card ntog' + (on ? '' : ' off')}><span className="ntog-ic"><BellX off={!on} /></span>
    <span className="grow"><b>{on ? 'الإشعارات شغّالة' : 'الإشعارات ملغاة'}</b><span className="m">{on ? 'صوت + إشعار موبايل' : 'بدون صوت وإشعار موبايل'}</span>
      {st && <span className={'ps ' + st[0]}>{st[1]}{ps.msg ? `: ${ps.msg}` : ''}</span>}
      {info && <span className="ver">{info.native ? 'تطبيق أندرويد' : 'متصفح'} · نسخة {info.version}{info.native ? ` · Firebase ${info.firebase ? 'مفعّل' : 'غير مفعّل'}` : ''}</span>}</span>
    <span className="ntog-b">{on && <button className="sec" onClick={() => beep()}>تجربة الصوت</button>}
      {st && !['web', 'ok', 'nobuild', 'wait', 'iosadd', 'iosold', 'websql'].includes(ps.s) && onRetry && <button className={ps.s === 'webask' ? '' : 'sec'} onClick={onRetry}>{ps.s === 'webask' ? 'تفعيل بالجهاز' : 'إعادة التسجيل'}</button>}
      <button className={on ? 'sec' : ''} onClick={onToggle}>{on ? 'إلغاء الإشعارات' : 'تشغيل الإشعارات'}</button></span></div>);
}
