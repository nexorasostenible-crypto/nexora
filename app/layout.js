import './styles.css';

export const metadata = {
  title: 'NEXORA | Motor de oportunidades sostenibles',
  description: 'Transforma desafíos empresariales en oportunidades de economía circular.',
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  icons: { icon: '/nexora-icon', apple: '/nexora-icon' },
  appleWebApp: { capable: true, title: 'NEXORA', statusBarStyle: 'black' },
};

export default function RootLayout({ children }) {
  return <html lang="es"><body>{children}</body></html>;
}
