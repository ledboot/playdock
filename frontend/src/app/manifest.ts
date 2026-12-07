import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PlayDock — Free Instant Browser Games',
    short_name: 'PlayDock',
    description:
      'Play 2,400+ free instant HTML5 & WebGL browser games with zero downloads inside an isolated cross-origin sandbox.',
    start_url: '/',
    display: 'standalone',
    background_color: '#101317',
    theme_color: '#101317',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
