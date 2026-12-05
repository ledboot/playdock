import type { NextConfig } from 'next';

const apiInternalUrl = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8095';
const sandboxInternalUrl = process.env.SANDBOX_INTERNAL_URL || 'http://127.0.0.1:8096';

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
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
    ];
  },
};

export default nextConfig;
