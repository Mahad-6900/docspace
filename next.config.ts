import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // File import sends the file through a server action; cap it near the import limit.
      bodySizeLimit: '2mb',
    },
  },
};

export default nextConfig;
