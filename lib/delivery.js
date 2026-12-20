// طلب توصيل مباشر: التوصيل اليومي للمحلات مجاني، والتوصيل الثاني بعد العصر 3000 د.ع
export const DELIVERY = {
  daily: { label: 'توصيل اليوم', fee: 'مجاني' },
  second: { label: 'التوصيل الثاني بعد العصر', fee: '3000 د.ع' },
};
export const deliveryLabel = (k) => (DELIVERY[k] ? `${DELIVERY[k].label} (${DELIVERY[k].fee})` : '');
