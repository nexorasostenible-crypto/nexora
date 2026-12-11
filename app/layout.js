import './styles.css';
import '@fontsource-variable/manrope';

export const metadata = {
  title: 'REBUSKA | Recuperación y mercado del plástico de Cartagena',
  description: 'Conectamos el plástico recuperado con nuevas oportunidades.',
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  icons: { icon: '/rebuska/favicon.ico', apple: '/rebuska/app_192.png' },
  appleWebApp: { capable: true, title: 'REBUSKA', statusBarStyle: 'black' },
};

export default function RootLayout({ children }) {
  return <html lang="es"><body>{children}</body></html>;
}
