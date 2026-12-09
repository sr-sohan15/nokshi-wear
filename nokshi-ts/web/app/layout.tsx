import type { Metadata, Viewport } from 'next';
import { Hind_Siliguri, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/lib/cart';
import { I18nProvider } from '@/lib/i18n';
import { ToastHost } from '@/lib/toast';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import ChatWidget from '@/components/ChatWidget';
import InstallPrompt from '@/components/InstallPrompt';

const fontBn = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bn',
  display: 'swap',
});

const fontEn = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-en',
  display: 'swap',
});

type LayoutSettings = {
  brandName?: string;
  siteTitle?: string;
  siteDescription?: string;
  siteUrl?: string;
  appIconUrl?: string;
  ogImageUrl?: string;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  address?: string;
};

const API_BASE =
  process.env.SERVER_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:5000';

const SITE_DEFAULTS = {
  brand: 'NOKSHI WEAR',
  title: 'নকশি — আপনার স্টাইল, আপনার নকশি | NOKSHI WEAR',
  description:
    'সারা বাংলাদেশে ক্যাশ অন ডেলিভারি। প্রতিদিনের স্বাচ্ছন্দ্য ও উৎসবের আভিজাত্যে আধুনিক পোশাক।',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  phone: '01724247815',
  email: 'sr.sohan7815@gmail.com',
  address: 'Mirpur 6, Block D, Road 23, House 15/16, Dhaka',
};

async function getLayoutSettings(): Promise<LayoutSettings> {
  try {
    const res = await fetch(`${API_BASE}/api/settings`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return {};
    return (await res.json()) as LayoutSettings;
  } catch {
    return {};
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLayoutSettings();
  const brand = (settings.brandName || SITE_DEFAULTS.brand).trim();
  const title = (settings.siteTitle || SITE_DEFAULTS.title).trim();
  const description = (settings.siteDescription || SITE_DEFAULTS.description).trim();
  const siteUrl = (settings.siteUrl || SITE_DEFAULTS.url).trim();
  const iconUrl = settings.appIconUrl || '/icon-512.png';
  const ogImage = settings.ogImageUrl || iconUrl;

  let metadataBase: URL | undefined;
  try {
    metadataBase = new URL(siteUrl);
  } catch {
    metadataBase = undefined;
  }

  return {
    metadataBase,
    title: {
      default: title,
      template: `%s | ${brand}`,
    },
    description,
    applicationName: brand,
    manifest: '/manifest.json',
    icons: {
      icon: iconUrl,
      apple: iconUrl,
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: brand,
    },
    openGraph: {
      type: 'website',
      siteName: brand,
      title,
      description,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafaf9' },
    { media: '(prefers-color-scheme: dark)', color: '#0c0a09' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getLayoutSettings();
  const brand = (settings.brandName || SITE_DEFAULTS.brand).trim();
  const phone = (settings.supportPhone || settings.whatsappNumber || SITE_DEFAULTS.phone).trim();
  const email = (settings.supportEmail || SITE_DEFAULTS.email).trim();
  const address = (settings.address || SITE_DEFAULTS.address).trim();
  const siteUrl = (settings.siteUrl || SITE_DEFAULTS.url).trim();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    name: brand,
    url: siteUrl,
    telephone: phone,
    email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: address,
      addressLocality: 'Dhaka',
      addressCountry: 'BD',
    },
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${fontBn.variable} ${fontEn.variable} flex min-h-dvh flex-col overflow-x-clip bg-stone-50 font-sans text-stone-900 antialiased selection:bg-gold/30 selection:text-stone-950 transition-colors dark:bg-stone-950 dark:text-stone-100`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <I18nProvider>
          <CartProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-stone-950 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-amber-300"
            >
              Skip to content
            </a>

            <Navbar />
            <div id="main-content" className="flex-1">
              {children}
            </div>
            <Footer />
            <ChatWidget />
            <InstallPrompt />
            <ToastHost />
          </CartProvider>
        </I18nProvider>
      </body>
    </html>
  );
}