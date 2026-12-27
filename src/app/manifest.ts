import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Resourceful',
    short_name: 'Resourceful',
    description: 'Property assessment case file: evidence, filing, hearing, and decision.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f1419',
    theme_color: '#d4a847',
    icons: [
      {
        src: '/favicon.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
      {
        src: '/favicon.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
