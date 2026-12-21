// استطلاع آمن: ما يتراكم (ينتظر انتهاء السابق)، تأخير عشوائي ±20% (حتى ما يطلبون كلهم بنفس اللحظة)،
// وتراجع تدريجي عند الفشل (2x حتى 2 دقيقة). يرجع دالة إيقاف.
export function startPoll(fn, base) {
  let stop = false, timer = null, fails = 0, running = false;
  const next = () => { if (!stop) timer = setTimeout(run, Math.min(base * 2 ** fails, 120000) * (0.8 + Math.random() * 0.4)); };
  const run = async () => {
    if (stop || running) return;
    running = true;
    try { await fn(); fails = 0; } catch { fails = Math.min(fails + 1, 4); } finally { running = false; next(); }
  };
  const vis = () => { if (!document.hidden && !running) { clearTimeout(timer); run(); } };   // رجع للتطبيق: تحقق فوراً
  document.addEventListener('visibilitychange', vis);
  next();
  return () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
}
