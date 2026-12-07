import type { NextConfig } from 'next';

const apiInternalUrl = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8095';
const sandboxInternalUrl = process.env.SANDBOX_INTERNAL_URL || 'http://127.0.0.1:8096';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Aligns ISR `revalidate = 3600` Cache-Control output to:
  // `s-maxage=3600, stale-while-revalidate=86400`
  expireTime: 90000,
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        // Ensure RSC flight requests bypass CDN HTML caches (e.g. Cloudflare Free)
        // and prevent send-payload from writing public s-maxage over RSC responses.
        source: '/:path*',
        has: [{ type: 'header', key: 'rsc' }],
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, max-age=0, must-revalidate',
          },
          {
            key: 'CDN-Cache-Control',
            value: 'no-store',
          },
        ],
      },
      {
        source: '/sitemap.xml',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/robots.txt',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      // Rewrite public portal paths into `/intl/{en|zh}/...` via Next.js `beforeFiles`
      // so `serverUtils.handleRewrites` matches `prerenderManifest.dynamicRoutes` and activates ISR.
      beforeFiles: [
        { source: '/zh', destination: '/intl/zh' },
        { source: '/zh/games/:slug', destination: '/intl/zh/games/:slug' },
        { source: '/zh/category/:slug', destination: '/intl/zh/category/:slug' },
        {
          source: '/zh/category/:slug/page/:pageNum',
          destination: '/intl/zh/category/:slug/page/:pageNum',
        },
        { source: '/zh/collections/:slug', destination: '/intl/zh/collections/:slug' },
        { source: '/zh/christmas-games', destination: '/intl/zh/christmas-games' },
        { source: '/zh/about', destination: '/intl/zh/about' },
        { source: '/zh/contact', destination: '/intl/zh/contact' },
        { source: '/zh/privacy', destination: '/intl/zh/privacy' },
        { source: '/zh/terms', destination: '/intl/zh/terms' },

        { source: '/', destination: '/intl/en' },
        { source: '/games/:slug', destination: '/intl/en/games/:slug' },
        { source: '/category/:slug', destination: '/intl/en/category/:slug' },
        {
          source: '/category/:slug/page/:pageNum',
          destination: '/intl/en/category/:slug/page/:pageNum',
        },
        { source: '/collections/:slug', destination: '/intl/en/collections/:slug' },
        { source: '/christmas-games', destination: '/intl/en/christmas-games' },
        { source: '/about', destination: '/intl/en/about' },
        { source: '/contact', destination: '/intl/en/contact' },
        { source: '/privacy', destination: '/intl/en/privacy' },
        { source: '/terms', destination: '/intl/en/terms' },
      ],
      afterFiles: [
        {
          source: '/api/:path*',
          destination: `${apiInternalUrl}/api/:path*`,
        },
        {
          source: '/uploads/:path*',
          destination: `${apiInternalUrl}/uploads/:path*`,
        },
        {
          source: '/covers/:path*',
          destination: `${apiInternalUrl}/covers/:path*`,
        },
        {
          source: '/hosted-games/:path*',
          destination: `${sandboxInternalUrl}/hosted-games/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
