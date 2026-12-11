export default function manifest() {
  return {
    id: '/',
    name: 'REBUSKA',
    short_name: 'REBUSKA',
    description: 'Conectamos el plástico recuperado con nuevas oportunidades.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f8faf8',
    theme_color: '#008c65',
    icons: [
      { src: '/rebuska/app_192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/rebuska/app_512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
