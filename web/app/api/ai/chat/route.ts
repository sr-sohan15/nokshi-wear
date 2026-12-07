import { NextResponse } from 'next/server';
import { WINTER_DEMO_PRODUCTS } from '@/lib/winterDemo';

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type ProductItem = {
  _id?: string;
  nameBn?: string;
  name?: string;
  price?: number;
  category?: string;
  info?: string;
  stock?: number;
  sizes?: Array<{ s: string; stock: number }>;
};

type StoreContextData = {
  brandName?: string;
  supportPhone?: string;
  whatsappNumber?: string;
  supportEmail?: string;
  addressBn?: string;
  addressEn?: string;
  dhaka?: number;
  dhakaDeliveryCharge?: number;
  outside?: number;
  outsideDeliveryCharge?: number;
  freeAbove?: number;
  freeDeliveryAbove?: number;
  exchangeDays?: number;
  careOpenHour?: number;
  careCloseHour?: number;
};

type CachedContext = {
  catalog: string;
  storeInfo: string;
  expiresAt: number;
};

const API_BASE = (
  process.env.SERVER_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://nokshi-api.vercel.app'
    : 'http://127.0.0.1:5000')
).replace(/\/+$/, '');

const GROQ_MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'] as const;

let cachedContext: CachedContext | null = null;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 2500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function getLiveStoreContext(): Promise<{ catalog: string; storeInfo: string }> {
  const now = Date.now();
  if (cachedContext && now < cachedContext.expiresAt) {
    return { catalog: cachedContext.catalog, storeInfo: cachedContext.storeInfo };
  }

  const [productsRes, settingsRes, orderCfgRes] = await Promise.all([
    fetchJsonWithTimeout<ProductItem[] | { products?: ProductItem[] }>(`${API_BASE}/api/products`),
    fetchJsonWithTimeout<StoreContextData>(`${API_BASE}/api/settings`),
    fetchJsonWithTimeout<StoreContextData>(`${API_BASE}/api/orders/config`),
  ]);

  const rawProducts = Array.isArray(productsRes)
    ? productsRes
    : Array.isArray(productsRes?.products)
      ? productsRes.products
      : [];

  const activeProducts = (rawProducts.length > 0 ? rawProducts : WINTER_DEMO_PRODUCTS).slice(0, 35);

  const catalog = activeProducts
    .map((p) => {
      const availSizes = (p.sizes || [])
        .filter((sz) => (sz.stock ?? 0) > 0)
        .map((sz) => sz.s)
        .join('/');
      const sizeText = availSizes ? ` | Sizes: ${availSizes}` : '';
      const stockText = typeof p.stock === 'number' && p.stock <= 0 ? ' [Out of stock]' : '';
      const title = p.nameBn || p.name || 'Item';
      const enTitle = p.name ? ` (${p.name})` : '';
      return `${title}${enTitle} [${p.category || 'wear'}] - ৳${p.price ?? ''}${sizeText}${stockText}`;
    })
    .join(' ; ');

  const cfg: StoreContextData = {
    ...(settingsRes || {}),
    ...(orderCfgRes || {}),
  };

  const brand = (cfg.brandName || 'NOKSHI WEAR').trim();
  const phone = (cfg.supportPhone || cfg.whatsappNumber || '01724247815').trim();
  const email = (cfg.supportEmail || 'sr.sohan7815@gmail.com').trim();
  const address = (
    cfg.addressBn ||
    cfg.addressEn ||
    'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা'
  ).trim();
  const dhakaFee = cfg.dhaka ?? cfg.dhakaDeliveryCharge ?? 80;
  const outsideFee = cfg.outside ?? cfg.outsideDeliveryCharge ?? 130;
  const freeAbove = cfg.freeAbove ?? cfg.freeDeliveryAbove ?? 3000;
  const exchangeDays = cfg.exchangeDays ?? 7;
  const openHour = cfg.careOpenHour ?? 10;
  const closeHour = cfg.careCloseHour ?? 22;

  const storeInfo = [
    `Brand: ${brand}`,
    `Phone/WhatsApp: ${phone}`,
    `Email: ${email}`,
    `Address: ${address}`,
    `Delivery: Inside Dhaka ৳${dhakaFee}, Outside Dhaka ৳${outsideFee}, Free delivery on orders ৳${freeAbove}+`,
    `Payment: Cash on Delivery (COD), bKash, Nagad`,
    `Exchange Policy: ${exchangeDays}-day easy size/defect exchange (unused with tags)`,
    `Support Hours: ${openHour}:00 AM – ${closeHour > 12 ? closeHour - 12 : closeHour}:00 PM (Dhaka Time)`,
  ].join(' | ');

  cachedContext = {
    catalog,
    storeInfo,
    expiresAt: now + 2 * 60_000,
  };

  return { catalog, storeInfo };
}

function sanitizeReply(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .trim();
}

async function callGroq(
  apiKey: string,
  messages: ChatMessage[]
): Promise<{ reply: string | null; model?: string; error?: string }> {
  if (!apiKey) {
    return { reply: null, error: 'GROQ_API_KEY is missing' };
  }

  let lastError = '';

  for (const model of GROQ_MODELS) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 320,
          messages,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        lastError = `${model} (${response.status}): ${errBody.slice(0, 140)}`;
        continue;
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === 'string' && content.trim()) {
        return { reply: sanitizeReply(content), model };
      }
      lastError = `${model}: empty response`;
    } catch (err) {
      lastError = `${model}: ${(err as Error).message}`;
    }
  }

  return { reply: null, error: lastError };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      messages?: Array<{ role?: unknown; content?: unknown }>;
    };

    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = (
      Array.isArray(body.messages) ? body.messages : []
    )
      .filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          (m?.role === 'user' || m?.role === 'assistant') &&
          typeof m?.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 600),
      }));

    if (!messages.length || messages[messages.length - 1].role !== 'user') {
      return NextResponse.json(
        { reply: 'আসসালামু আলাইকুম! নকশি AI-এ আপনাকে স্বাগতম। কীভাবে সাহায্য করতে পারি?' },
        { status: 200 }
      );
    }

    const groqApiKey = (process.env.GROQ_API_KEY || '').trim();
    const { catalog, storeInfo } = await getLiveStoreContext();

    const systemPrompt = `You are Nokshi AI, the warm, intelligent fashion stylist and customer support assistant for NOKSHI WEAR (a Bangladeshi clothing brand).
Rules:
1. Understand pure Bangla, English, Banglish (Bengali written in Latin letters), and spelling/typing mistakes naturally.
2. Answer ONLY what the user is asking right now. Do NOT repeat previous answers or dump product lists unless asked about products, prices, or outfits.
3. Reply in natural Bangla script (বাংলা হরফে) for Bangla or Banglish queries. Reply in English only if the user writes purely in English.
4. Ground all store facts, policies, founder info, and products strictly in the context below—never invent prices, phone numbers, or unavailable items:
Founder & Creator: [Md. Saidur Rahman Sohan (মো. সাইদুর রহমান সোহান) — Founder & Lead Software Developer of NOKSHI WEAR. Computer Science & Engineering (CSE) graduate from BUBT and full-stack web developer based in Mirpur, Dhaka, who built this platform and AI assistant.]
Store Info: [${storeInfo}]
Catalog: [${catalog}]
5. Keep replies concise (under 80 words), helpful, and plain text without markdown bold (**).`;

    const payloadMessages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...messages,
    ];

    const groqResult = await callGroq(groqApiKey, payloadMessages);

    if (groqResult.reply) {
      return NextResponse.json({
        reply: groqResult.reply,
        source: 'groq',
        model: groqResult.model,
      });
    }

    const lastText = messages[messages.length - 1].content.toLowerCase();
    if (/^(hi|hello|hey|assalamu|salam|হ্যালো|হাই|আসসালামু|সালাম|valo acho|kemon)/.test(lastText)) {
      return NextResponse.json({
        reply: 'ওয়ালাইকুম আসসালাম! আমি ভালো আছি, আলহামদুলিল্লাহ। নকশি AI-এ আপনাকে স্বাগতম—আজ কী জানতে চাচ্ছেন?',
        source: 'local-fallback',
        groqDebug: groqResult.error,
      });
    }

    return NextResponse.json({
      reply:
        'দুঃখিত, এই মুহূর্তে Groq AI সার্ভারে সাময়িক সমস্যা হচ্ছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন অথবা WhatsApp/কল করুন: 01724247815।',
      source: 'local-fallback',
      groqDebug: groqResult.error,
    });
  } catch {
    return NextResponse.json({
      reply:
        'রিকোয়েস্ট প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন বা যোগাযোগ করুন: 01724247815।',
      source: 'error-fallback',
    });
  }
}