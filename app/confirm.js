'use client';
import Modal from './modal';
// نافذة تأكيد عامة (تسجيل الخروج وغيره): ما يصير الإجراء إلا بعد الضغط على التأكيد
export default function Confirm({ title, text, ok = 'تأكيد', cancel = 'إلغاء', danger, onOk, onCancel }) {
  return (<Modal title={title} onClose={onCancel}>
    <p style={{ margin: '6px 0 4px', lineHeight: 1.8 }}>{text}</p>
    <div className="mf"><button className={danger ? 'del' : ''} onClick={onOk}>{ok}</button><button className="sec" onClick={onCancel}>{cancel}</button></div>
  </Modal>);
}
