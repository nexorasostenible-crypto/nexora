import './styles.css';

export const metadata = {
  title: 'NEXORA | Motor de oportunidades sostenibles',
  description: 'Transforma desafíos empresariales en oportunidades de economía circular.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return <html lang="es"><body>{children}</body></html>;
}
