import './globals.css';
import Reg from './reg';
import Header from './header';
import localFont from 'next/font/local';
// خط Cairo (SIL OFL): ملف woff2 مصغّر داخل المشروع (عربي + لاتيني، أوزان 300-900) فيشتغل بدون إنترنت وبالتطبيق
const cairo = localFont({ src: './fonts/Cairo.woff2', weight: '300 900', display: 'swap', variable: '--font-cairo' });
const B = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const metadata = { title: 'أنس للبصريات', applicationName: 'أنس للبصريات' };
export const viewport = { themeColor: '#dbe5ee', width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default function Root({ children }) {
  return (<html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning><head>
        {/* سياسة أمان المحتوى: ما يتصل إلا بنفس الموقع و Supabase، وما يحمّل سكربتات/صور من مواقع ثانية (يقلل أثر أي ثغرة مستقبلية) */}
    <meta httpEquiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob: data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" />
    <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}" }} />
    <link rel="manifest" href={`${B}/manifest.webmanifest`} />
    <link rel="icon" href={`${B}/icons/icon-192.png`} type="image/png" />
    <meta name="apple-mobile-web-app-title" content="أنس للبصريات" />
    <link rel="apple-touch-icon" href={`${B}/icons/icon-192.png`} />
  </head><body><Header />{children}<Reg /></body></html>);
}
