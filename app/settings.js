'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { NoticeToggle } from './notices';
import Credit from './credit';
import { Check, Play, Phone, Out } from './icons';
import { getTheme, setTheme } from '@/lib/theme';
import { TONES, getTone, setTone, beep } from '@/lib/beep';
import { updatePushTone } from '@/lib/push';

const THEMES = [['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']];
// الإعدادات (للمحل وللمدير): المظهر، الإشعارات والنغمة، تسجيل الخروج، ومعلومات التطبيق
export default function Settings({ sound, onToggle, onRetry, save, onLogout, children }) {
  const [theme, setT] = useState('auto'), [tone, setN] = useState(1);
  useEffect(() => { setT(getTheme()); setN(getTone()); }, []);
  const pick = (n) => { setTone(n); setN(n); beep(n); updatePushTone(save); };
  return (<div className="settings">
    <div className="card"><b>المظهر</b>
      <div className="seg big" role="group" aria-label="المظهر">{THEMES.map(([k, l]) => <button key={k} className={theme === k ? 'on' : ''} onClick={() => { setTheme(k); setT(k); }}>{l}</button>)}</div></div>

    <NoticeToggle on={sound} onToggle={onToggle} onRetry={onRetry} />
    <div className="card"><b>نغمة التنبيه</b><p className="m" style={{ margin: '2px 0 8px' }}>تُستخدم داخل التطبيق وبإشعارات الموبايل.</p>
      <ul className="tones">{TONES.map((nm, i) => (<li key={i}>
        <button className={'tone' + (tone === i + 1 ? ' on' : '')} onClick={() => pick(i + 1)} aria-pressed={tone === i + 1}>
          <span className="tn">{i + 1}</span><span className="grow">{nm}</span>{tone === i + 1 ? <Check className="ic" /> : <Play className="ic" />}</button></li>))}</ul></div>

    {children}
    <div className="card"><b>الحساب</b>
      <button className="sec" style={{ width: '100%' }} onClick={onLogout}><Out className="ic" /> تسجيل الخروج</button></div>

    <div className="card about"><b>أنس للبصريات</b>
      <a className="callb" href="tel:07736429201" dir="ltr"><Phone className="ic" /> 07736429201</a>
      <Link href="/privacy/">سياسة الخصوصية</Link>
      <Credit /></div>
  </div>);
}
