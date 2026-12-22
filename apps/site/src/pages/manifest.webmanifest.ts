import type { APIRoute } from 'astro';
import icon192 from '../../../web/public/icons/icon-192.png';
import icon512 from '../../../web/public/icons/icon-512.png';
import maskable512 from '../../../web/public/icons/maskable-512.png';

/** Makes the page installable. Its name keeps it apart from the player, which installs as "Music Vault". */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      id: '/',
      name: 'Music Vault website',
      short_name: 'Music Vault website',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#000000',
      theme_color: '#000000',
      icons: [
        { src: icon192.src, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: icon512.src, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: maskable512.src, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    }),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
