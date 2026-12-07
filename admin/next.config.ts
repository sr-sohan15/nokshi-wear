import type { NextConfig } from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  async rewrites() {
    const serverUrl = (
      process.env.SERVER_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      (process.env.NODE_ENV === 'production'
        ? 'https://nokshi-api.vercel.app'
        : 'http://localhost:5000')
    ).replace(/\/+$/, '');

    return [
      {
        source: '/api/:path((?!ai(?:/|$)).*)',
        destination: `${serverUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;