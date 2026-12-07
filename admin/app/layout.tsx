import type { Metadata, Viewport } from 'next';
import './globals.css';
import InstallPrompt from '@/components/InstallPrompt';

export const metadata: Metadata = {
  title: 'Nokshi Atelier · Executive ERP Console',
  description: 'Private Merchandising, Dispatch & Retail Operations Console for Nokshi Atelier.',
  robots: { index: false, follow: false },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Nokshi Admin',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0c0a09',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className="dark scroll-smooth">
      <body className="min-h-dvh overflow-x-hidden bg-stone-950 text-stone-100 antialiased selection:bg-amber-500 selection:text-stone-950">
        {children}
        <InstallPrompt />
      </body>
    </html>
  );
}