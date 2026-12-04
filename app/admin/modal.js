'use client';
import { useEffect } from 'react';
import { X } from '../icons';
import { useBack } from '@/lib/back';
export default function Modal({ title, onClose, children }) {
  useBack(true, onClose);
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (<div className="overlay" onClick={onClose}>
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
      <div className="mh"><b>{title}</b><button className="ib" aria-label="إغلاق" onClick={onClose}><X /></button></div>
      {children}
    </div></div>);
}
