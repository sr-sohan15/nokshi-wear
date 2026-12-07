import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProductView from '@/components/ProductView';
import { Product } from '@/lib/types';
import { WINTER_DEMO_PRODUCTS } from '@/lib/winterDemo';

export const revalidate = 60;

type StoreSettings = {
  brandName?: string;
  siteUrl?: string;
  appIconUrl?: string;
  freeDeliveryAbove?: number;
  dhakaDeliveryCharge?: number;
  outsideDeliveryCharge?: number;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
};

const API_BASE =
  process.env.SERVER_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:5000';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

async function fetchJson<T>(url: string, timeoutMs = 3000): Promise<T | null> {
  try {
    const r = await fetch(url, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

async function getProduct(id: string): Promise<Product | null> {
  const remote = await fetchJson<Product | { product?: Product }>(`${API_BASE}/api/products/${id}`);
  const item =
    remote && typeof remote === 'object' && 'product' in remote && remote.product
      ? remote.product
      : (remote as Product | null);

  if (item && item._id) return item;

  const demoMatch = WINTER_DEMO_PRODUCTS.find((d) => d._id === id);
  return demoMatch ?? null;
}

async function getAllProducts(): Promise<Product[]> {
  const data = await fetchJson<Product[] | { products?: Product[] }>(`${API_BASE}/api/products`);
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.products)
      ? data.products
      : [];
  const valid = list.filter((x): x is Product => Boolean(x && x._id));
  return valid.length > 0 ? valid : WINTER_DEMO_PRODUCTS;
}

async function getStoreSettings(): Promise<StoreSettings> {
  return (await fetchJson<StoreSettings>(`${API_BASE}/api/settings`)) ?? {};
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const [p, settings] = await Promise.all([getProduct(id), getStoreSettings()]);
  if (!p) return {};

  const brand = (settings.brandName || 'NOKSHI WEAR').trim();
  const desc =
    p.info || p.infoEn || `${p.nameBn} (${p.name}) — ${brand} এক্সক্লুসিভ কালেকশন`;
  const image = p.img || settings.appIconUrl || '/icon-512.png';

  return {
    title: `${p.nameBn} | ${p.name}`,
    description: desc,
    openGraph: {
      type: 'website',
      siteName: brand,
      title: `${p.nameBn} — ${brand}`,
      description: desc,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${p.nameBn} — ${brand}`,
      description: desc,
      images: [image],
    },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [p, allProducts, settings] = await Promise.all([
    getProduct(id),
    getAllProducts(),
    getStoreSettings(),
  ]);

  if (!p) notFound();

  const sameCategory = allProducts.filter(
    (item) => item.category === p.category && item._id !== p._id
  );
  const otherCategory = allProducts.filter(
    (item) => item.category !== p.category && item._id !== p._id
  );
  const related = [...sameCategory, ...otherCategory].slice(0, 4);

  const brand = (settings.brandName || 'NOKSHI WEAR').trim();
  const baseUrl = (settings.siteUrl || SITE_URL).replace(/\/$/, '');

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    alternateName: p.nameBn,
    description: p.info || p.infoEn || p.nameBn,
    image: p.img ? [p.img] : undefined,
    sku: p._id.slice(-8).toUpperCase(),
    category: p.category,
    brand: {
      '@type': 'Brand',
      name: brand,
    },
    offers: {
      '@type': 'Offer',
      url: `${baseUrl}/product/${p._id}`,
      priceCurrency: 'BDT',
      price: p.price,
      availability:
        p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="w-full overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <ProductView p={p} related={related} />
    </div>
  );
}