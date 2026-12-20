export default function Header() {
  return (<header className="top"><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/icons/logo-mark.png`} alt="Anas Optics" width="62" height="49" /><div className="hname"><span>أنس للبصريات</span><a className="hph" href="tel:07736429201" dir="ltr" aria-label="اتصال بأنس للبصريات">07736429201</a></div></header>);
}
