import { NextResponse } from 'next/server';
import { WINTER_DEMO_PRODUCTS } from '@/lib/winterDemo';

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

let cachedContext: CachedContext | null = null;

async function fetchWithTimeout<T>(url: string, timeoutMs = 2000): Promise<T | null> {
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

async function getDynamicStoreContext(): Promise<{ catalog: string; storeInfo: string }> {
  const now = Date.now();
  if (cachedContext && now < cachedContext.expiresAt) {
    return { catalog: cachedContext.catalog, storeInfo: cachedContext.storeInfo };
  }

  const [productsRes, settingsRes, orderCfgRes] = await Promise.all([
    fetchWithTimeout<ProductItem[] | { products?: ProductItem[] }>(`${API_BASE}/api/products`),
    fetchWithTimeout<StoreContextData>(`${API_BASE}/api/settings`),
    fetchWithTimeout<StoreContextData>(`${API_BASE}/api/orders/config`),
  ]);

  const rawList: ProductItem[] = Array.isArray(productsRes)
    ? productsRes
    : Array.isArray(productsRes?.products)
      ? productsRes.products
      : [];

  const activeProducts = (rawList.length > 0 ? rawList : WINTER_DEMO_PRODUCTS).slice(0, 35);

  const catalog = activeProducts
    .map((p) => {
      const availSizes = (p.sizes || [])
        .filter((sz) => sz.stock > 0)
        .map((sz) => sz.s)
        .join('/');
      const sizePart = availSizes ? ` | Sizes: ${availSizes}` : '';
      const stockPart = typeof p.stock === 'number' && p.stock <= 0 ? ' [Out of stock]' : '';
      return `${p.nameBn || p.name} (${p.name || ''}, ${p.category || 'wear'}) - ৳${p.price}${sizePart}${stockPart}`;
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
    expiresAt: now + 3 * 60_000,
  };

  return { catalog, storeInfo };
}

async function generateGroqReply(
  apiKey: string,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
): Promise<{ reply: string | null; error?: string }> {
  if (!apiKey) return { reply: null, error: 'GROQ_API_KEY missing in server env' };
  const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
  let lastError = '';

  for (const model of models) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(9_000),
        body: JSON.stringify({
          model,
          temperature: 0.35,
          max_tokens: 280,
          messages,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        lastError = `Groq ${model} (${response.status}): ${errText.slice(0, 120)}`;
        continue;
      }
      const data = await response.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (reply) return { reply };
    } catch (e) {
      lastError = `Groq ${model} fetch error: ${(e as Error).message}`;
    }
  }

  return { reply: null, error: lastError };
}

async function generateBackendFallbackReply(
  messages: Array<{ role: string; content: string }>,
  lang?: string
): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(9_000),
      body: JSON.stringify({ messages, lang }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const reply = (data?.reply || data?.text || data?.message || '').trim();
    return reply || null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const messages = rawMessages
      .filter(
        (m: { role?: unknown; content?: unknown }) =>
          (m?.role === 'user' || m?.role === 'assistant') &&
          typeof m?.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-6);

    if (!messages.length) {
      return NextResponse.json(
        { reply: 'আসসালামু আলাইকুম! নকশি স্টাইল অ্যাসিস্ট্যান্টে স্বাগতম। কীভাবে সাহায্য করতে পারি?' },
        { status: 200 }
      );
    }

    const groqApiKey = (process.env.GROQ_API_KEY || '').trim();
    const { catalog, storeInfo } = await getDynamicStoreContext();

    const payloadMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      {
        role: 'system',
        content: `You are Nokshi's intelligent, warm fashion stylist and customer support assistant for a Bangladeshi online clothing brand.
Rules:
1. Understand pure Bangla, English, Banglish (Bengali written in English letters), and severe spelling/typing mistakes effortlessly.
2. Answer EXACTLY what the user asks—never give generic or unrelated replies. If they greet or ask how you are, respond warmly first.
3. Always reply in natural Bangla script (বাংলা হরফে) when the user writes in Bangla or Banglish. Reply in English only if the user writes purely in English.
4. Use ONLY the live store policies, contact info, founder info, and product catalog below—never invent prices, phone numbers, or products:
Founder & Creator: [Md. Saidur Rahman Sohan (মো. সাইদুর রহমান সোহান) — Founder & Lead Software Developer of NOKSHI WEAR. He is a Computer Science & Engineering (CSE) graduate from BUBT and a full-stack web developer based in Mirpur, Dhaka. He designed and built this entire e-commerce platform and AI assistant to deliver authentic Bangladeshi heritage clothing with a modern shopping experience.]
Store Info: [${storeInfo}]
Catalog: [${catalog}]
5. Keep answers concise (under 75 words), polite, helpful, and plain text (do not use ** bold markdown or bullet asterisks).`,
      },
      ...messages.map((m: { role: string; content: string }) => ({
        role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: m.content.trim().slice(0, 600),
      })),
    ];

    const groqResult = await generateGroqReply(groqApiKey, payloadMessages);
    if (groqResult.reply) {
      return NextResponse.json({ reply: groqResult.reply, source: 'groq' });
    }

    const fallbackReply = await generateBackendFallbackReply(messages, body?.lang);
    if (fallbackReply) {
      return NextResponse.json({
        reply: fallbackReply,
        source: 'backend-fallback',
        groqDebug: groqResult.error,
      });
    }

    return NextResponse.json({
      reply:
        'দুঃখিত, এই মুহূর্তে AI উত্তর দিতে সামান্য বিলম্ব হচ্ছে। সরাসরি সহায়তার জন্য কল বা WhatsApp করুন: 01724247815।',
      groqDebug: groqResult.error,
    });
  } catch {
    return NextResponse.json({
      reply:
        'সাময়িক নেটওয়ার্ক সমস্যার কারণে উত্তর দেওয়া যায়নি। জরুরি প্রয়োজনে WhatsApp বা কল করুন: 01724247815।',
    });
  }
}