import Hero from '@/components/Hero';
import Shop from '@/components/Shop';
import { Product } from '@/lib/types';
import { WINTER_DEMO_PRODUCTS } from '@/lib/winterDemo';

export const revalidate = 30;

type StoreSettings = {
  heroTitleBn?: string;
  heroTitleEn?: string;
  heroSubtitleBn?: string;
  heroSubtitleEn?: string;
  heroPromoCode?: string;
  freeDeliveryAbove?: number;
  dhakaDeliveryCharge?: number;
  outsideDeliveryCharge?: number;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  useDemoFallback?: boolean;
};

const API_BASE =
  process.env.SERVER_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:5000';

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 3500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default async function Home() {
  const [productsData, settingsData] = await Promise.all([
    fetchJsonWithTimeout<Product[] | { products?: Product[] }>(`${API_BASE}/api/products`),
    fetchJsonWithTimeout<StoreSettings>(`${API_BASE}/api/settings`),
  ]);

  const rawProducts: Product[] = Array.isArray(productsData)
    ? productsData
    : Array.isArray(productsData?.products)
      ? productsData.products
      : [];

  const validServerProducts = rawProducts.filter(
    (item): item is Product => Boolean(item && item._id)
  );

  // সার্ভারে আসল প্রোডাক্ট থাকলে সেগুলোই দেখাবে; কেবল সার্ভার খালি/বন্ধ থাকলে ডেমো ফলব্যাক নেবে
  const sourceProducts =
    validServerProducts.length > 0 && !settingsData?.useDemoFallback
      ? validServerProducts
      : [...validServerProducts, ...WINTER_DEMO_PRODUCTS];

  const dedupedMap = new Map<string, Product>();
  for (const product of sourceProducts) {
    if (product?._id && !dedupedMap.has(product._id)) {
      dedupedMap.set(product._id, product);
    }
  }
  const allProducts = Array.from(dedupedMap.values());

  return (
    <main className="min-h-screen w-full overflow-x-clip">
      <Hero />
      <Shop products={allProducts} />
    </main>
  );
}