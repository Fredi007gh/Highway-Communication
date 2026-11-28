import './globals.css';
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#153d33'};
export const metadata={title:'CEO Leitstand · Schweighofer',description:'Aufgaben, Entscheidungen und Prozessabdeckung im privaten Management-Leitstand.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="de"><body>{children}</body></html>}
