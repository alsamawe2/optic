export default function Header() {
  return (<header className="top"><img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/icons/logo-mark.png`} alt="Anas Optics" width="62" height="49" /><span>معرض أنس للبصريات</span></header>);
}
