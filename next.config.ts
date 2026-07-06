import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['pg', 'drizzle-orm', 'ioredis', 'bullmq'],
  async redirects() {
    return [
      {
        source: '/workbench',
        destination: '/',
        permanent: false,
      },
      {
        source: '/workbench/:path*',
        destination: '/:path*',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
