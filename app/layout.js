import './globals.css';
import Reg from './reg';
import Header from './header';
const B = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const metadata = { title: 'معرض أنس للبصريات', applicationName: 'معرض أنس للبصريات' };
export const viewport = { themeColor: '#dbe5ee', width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default function Root({ children }) {
  return (<html lang="ar" dir="rtl"><head>
    <link rel="manifest" href={`${B}/manifest.webmanifest`} />
    <link rel="icon" href={`${B}/icons/icon-192.png`} type="image/png" />
    <link rel="apple-touch-icon" href={`${B}/icons/icon-192.png`} />
  </head><body><Header />{children}<Reg /></body></html>);
}
