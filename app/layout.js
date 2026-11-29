import './globals.css';
import Reg from './reg';
export const metadata = { title: 'عدساتي', manifest: '/manifest.webmanifest', applicationName: 'عدساتي' };
export const viewport = { themeColor: '#0f766e', width: 'device-width', initialScale: 1 };
export default function Root({ children }) {
  return (<html lang="ar" dir="rtl"><body>{children}<Reg /></body></html>);
}
