const dev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'",
  "img-src 'self' data: blob: https:",
  `script-src 'self' 'unsafe-inline' https://accounts.google.com${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "connect-src 'self' https://api.cloudinary.com https://accounts.google.com",
  "font-src 'self' data:",
  "frame-src https://accounts.google.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const headers = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const backendBase = (
  process.env.SERVER_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (dev ? 'http://localhost:5000' : 'https://nokshi-api.vercel.app')
).replace(/\/+$/, '');

export default {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/(.*)', headers }];
  },
  async rewrites() {
    return [
      // Next.js-এর নিজস্ব /api/ai/chat রাউটকে অক্ষত রাখছি
      {
        source: '/api/ai/chat',
        destination: '/api/ai/chat',
      },
      // বাকি সব /api রিকোয়েস্ট ব্যাকএন্ড সার্ভারে যাবে
      {
        source: '/api/:path*',
        destination: `${backendBase}/api/:path*`,
      },
    ];
  },
};