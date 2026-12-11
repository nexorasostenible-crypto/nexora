import './styles.css';

export const metadata = {
  title: 'REBUSKA | Mercado inteligente de economía circular',
  description: 'Encuentra materiales, aprovecha recursos y conecta con aliados. Lo que tienes vale.',
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  icons: { icon: '/rebuska/favicon.ico', apple: '/rebuska/app_192.png' },
  appleWebApp: { capable: true, title: 'REBUSKA', statusBarStyle: 'black' },
};

export default function RootLayout({ children }) {
  return <html lang="es"><body>{children}</body></html>;
}
