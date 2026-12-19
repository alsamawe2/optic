const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
// رقم النسخة (من GitHub Actions) يظهر ببطاقة الإشعارات حتى نعرف أي نسخة مثبّتة
module.exports = { env: { NEXT_PUBLIC_APP_VERSION: process.env.VERSION_NAME || 'web' }, reactStrictMode: true, output: 'export', trailingSlash: true, images: { unoptimized: true }, ...(base && { basePath: base }) };
