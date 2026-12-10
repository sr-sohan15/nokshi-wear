import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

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
  bkash?: string;
  nagad?: string;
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

type StoreMeta = {
  brand: string;
  phone: string;
  bkashNo: string;
  nagadNo: string;
  email: string;
  address: string;
  dhakaFee: number;
  outsideFee: number;
  freeAbove: number;
  exchangeDays: number;
  openHour: number;
  closeHour: number;
};

type CachedContext = {
  catalog: string;
  productsList: ProductItem[];
  storeInfo: string;
  meta: StoreMeta;
  expiresAt: number;
};

type AiResult = {
  reply: string | null;
  model?: string;
  source?: string;
  error?: string;
};

type AiOrderPayload = {
  items: Array<{
    id: string;
    qty: number;
    size?: string;
  }>;
  name: string;
  phone: string;
  address: string;
  email?: string;
  zone: 'dhaka' | 'outside';
  note?: string;
  coupon?: string;
  pay: 'cod' | 'bkash' | 'nagad';
  trx?: string;
};

const FALLBACK_PRODUCTS: ProductItem[] = [
  {
    nameBn: 'উইন্টার প্রিমিয়াম হুডি',
    name: 'Winter Premium Hoodie',
    price: 1290,
    category: 'men',
    sizes: [
      { s: 'M', stock: 10 },
      { s: 'L', stock: 10 },
      { s: 'XL', stock: 10 },
    ],
  },
  {
    nameBn: 'কটন পাঞ্জাবি',
    name: 'Cotton Panjabi',
    price: 1550,
    category: 'men',
    sizes: [
      { s: 'M', stock: 8 },
      { s: 'L', stock: 8 },
      { s: 'XL', stock: 8 },
    ],
  },
  {
    nameBn: 'জামদানি শাড়ি',
    name: 'Jamdani Saree',
    price: 4800,
    category: 'women',
  },
  {
    nameBn: 'কিডস উইন্টার সোয়েটার',
    name: 'Kids Winter Sweater',
    price: 990,
    category: 'kids',
    sizes: [
      { s: 'S', stock: 6 },
      { s: 'M', stock: 6 },
      { s: 'L', stock: 6 },
    ],
  },
];

const API_BASE = (
  process.env.SERVER_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://nokshi-api.vercel.app'
    : 'http://127.0.0.1:5000')
).replace(/\/+$/, '');

// Groq-এর সচল মডেল তালিকা (অচল llama-3.1-8b-instant বাদ দেওয়া হয়েছে)
const GROQ_MODELS = [
  'openai/gpt-oss-20b',
  'llama-3.3-70b-versatile',
] as const;

const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
] as const;

const OPENROUTER_FREE_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-3-27b-it:free',
] as const;

let cachedContext: CachedContext | null = null;
let keyRotationIndex = 0;

function detectQueryLanguage(text: string): 'bn' | 'en' {
  const banglaChars = (text.match(/[\u0980-\u09FF]/g) || []).length;
  if (banglaChars > 0) return 'bn';

  if (
    /\b(kemon|achen|valo|koto|dam|kivabe|kinbo|nibo|thikana|pabena|ache|nai|salam|assalamu|tumi|ami|apni|ke|ki|kno|keno|vul|bhul|bhalo|mon|bhalobasa)\b/i.test(
      text
    )
  ) {
    return 'bn';
  }

  return 'en';
}

function buildFounderContextBlock(
  latestUserMessage: string,
  history: ChatMessage[]
): string {
  const lower = latestUserMessage.toLowerCase();
  const isRelationshipAsk =
    /\b(gf|girlfriend|bf|boyfriend|love|crush|biye|marriage|married|single|relationship|প্রেম|ভালোবাসা|গার্লফ্রেন্ড|বয়ফ্রেন্ড|বিয়ে|বিবাহিত|সম্পর্ক)\b/i.test(
      lower
    );

  if (isRelationshipAsk) {
    const prevCount = history
      .filter((m) => m.role === 'user')
      .filter((m) =>
        /\b(gf|girlfriend|bf|boyfriend|love|crush|biye|marriage|married|single|relationship|প্রেম|ভালোবাসা|গার্লফ্রেন্ড|বয়ফ্রেন্ড|বিয়ে|বিবাহিত|সম্পর্ক)\b/i.test(
          m.content.toLowerCase()
        )
      ).length;

    if (prevCount + 1 >= 3) {
      return 'FOUNDER POLICY: Personal relationship details of the founder are private and not publicly confirmed.';
    }
    return 'FOUNDER POLICY: If asked about personal relationship status, state politely that you do not know.';
  }

  return 'FOUNDER & IDENTITY: You are Nokshi AI, official fashion assistant of NOKSHI WEAR, built and configured by Founder & Software Engineer Md. Saidur Rahman Sohan.';
}

function buildStoreKnowledgeBlock(
  _latestUserMessage: string,
  storeInfo: string
): string {
  return `STORE INFORMATION:\n${storeInfo}`;
}

function parseKeyList(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;]+/)
        .map((k) => k.trim())
        .filter((k) => k.length > 10 && !k.startsWith('YOUR_'))
    )
  );
}

function getRotatedGroqKeys(): string[] {
  const combined = [
    process.env.GROQ_API_KEYS || '',
    process.env.GROQ_API_KEY || '',
  ].join(',');

  const uniqueKeys = parseKeyList(combined);
  if (uniqueKeys.length <= 1) return uniqueKeys;

  const start = keyRotationIndex % uniqueKeys.length;
  keyRotationIndex = (keyRotationIndex + 1) % uniqueKeys.length;

  return [...uniqueKeys.slice(start), ...uniqueKeys.slice(0, start)];
}

function getGeminiKeys(): string[] {
  return parseKeyList(
    [
      process.env.GEMINI_API_KEYS || '',
      process.env.GEMINI_API_KEY || '',
      process.env.GOOGLE_API_KEY || '',
    ].join(',')
  );
}

function getOpenRouterKeys(): string[] {
  return parseKeyList(
    [
      process.env.OPENROUTER_API_KEYS || '',
      process.env.OPENROUTER_API_KEY || '',
    ].join(',')
  );
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 2500
): Promise<T | null> {
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function getLiveStoreContext(): Promise<{
  catalog: string;
  productsList: ProductItem[];
  storeInfo: string;
  meta: StoreMeta;
}> {
  const now = Date.now();

  if (cachedContext && now < cachedContext.expiresAt) {
    return {
      catalog: cachedContext.catalog,
      productsList: cachedContext.productsList,
      storeInfo: cachedContext.storeInfo,
      meta: cachedContext.meta,
    };
  }

  const [productsRes, settingsRes, orderCfgRes] = await Promise.all([
    fetchJsonWithTimeout<ProductItem[] | { products?: ProductItem[] }>(
      `${API_BASE}/api/products`
    ),
    fetchJsonWithTimeout<StoreContextData>(`${API_BASE}/api/settings`),
    fetchJsonWithTimeout<StoreContextData>(`${API_BASE}/api/orders/config`),
  ]);

  const rawProducts = Array.isArray(productsRes)
    ? productsRes
    : Array.isArray(productsRes?.products)
      ? productsRes.products
      : [];

  const activeProducts = (
    rawProducts.length > 0 ? rawProducts : FALLBACK_PRODUCTS
  ).slice(0, 12);

  const catalog = activeProducts
    .map((product) => {
      const availableSizes = (product.sizes || [])
        .filter((size) => (size.stock ?? 0) > 0)
        .map((size) => size.s)
        .join('/');

      const sizeText = availableSizes ? ` | Sizes: ${availableSizes}` : '';
      const stockText =
        typeof product.stock === 'number' && product.stock <= 0
          ? ' [Out of stock]'
          : '';

      const title = product.nameBn || product.name || 'Item';
      const hasValidDbId =
        typeof product._id === 'string' && OBJECT_ID_RE.test(product._id.trim());
      const idTag = hasValidDbId ? `[ID:${product._id!.trim()}] ` : '';

      return `${idTag}${title} - ৳${product.price ?? 'N/A'}${sizeText}${stockText}`;
    })
    .join('\n');

  const cfg: StoreContextData = {
    ...(settingsRes || {}),
    ...(orderCfgRes || {}),
  };

  const brand = (cfg.brandName || 'NOKSHI WEAR').trim();
  const phone = (
    cfg.supportPhone ||
    cfg.whatsappNumber ||
    '01724247815'
  ).trim();
  const bkashNo = (cfg.bkash || phone).trim();
  const nagadNo = (cfg.nagad || phone).trim();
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

  const meta: StoreMeta = {
    brand,
    phone,
    bkashNo,
    nagadNo,
    email,
    address,
    dhakaFee,
    outsideFee,
    freeAbove,
    exchangeDays,
    openHour,
    closeHour,
  };

  const storeInfo = [
    `Brand: ${brand}`,
    `Phone/WhatsApp: ${phone}`,
    `bKash: ${bkashNo} | Nagad: ${nagadNo}`,
    `Address: ${address}`,
    `Inside Dhaka: ৳${dhakaFee} | Outside Dhaka: ৳${outsideFee} | Free Above: ৳${freeAbove}`,
    `Payment: COD, bKash, Nagad | Exchange: ${exchangeDays} days`,
    `Hours: ${openHour}:00 - ${closeHour}:00`,
  ].join('\n');

  cachedContext = {
    catalog,
    productsList: activeProducts,
    storeInfo,
    meta,
    expiresAt: now + 2 * 60_000,
  };

  return { catalog, productsList: activeProducts, storeInfo, meta };
}

function sanitizeReply(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
}

function tryInstantAutoReply(
  latestUserMessage: string,
  history: ChatMessage[],
  meta: StoreMeta
): string | null {
  const text = latestUserMessage.trim();
  if (!text || text.length > 120) return null;

  const lastAssistantMsg =
    [...history].reverse().find((m) => m.role === 'assistant')?.content || '';
  const isOngoingOrderFlow =
    /(অর্ডার|মোবাইল নম্বর|ঠিকানা|সাইজ|Confirm|কনফার্ম|TrxID|ডেলিভারি জোন)/i.test(
      lastAssistantMsg
    );
  if (isOngoingOrderFlow) return null;

  const lang = detectQueryLanguage(text);
  const lower = text.toLowerCase();

  if (
    /^(hi|hello|hey|assalamu\s*alaikum|salam|hlw|are\s*you\s*available|হ্যালো|হাই|আসসালামু\s*আলাইকুম|সালাম|কেমন\s*আছেন|kemon\s*achen|valo\s*achen|ki\s*hoiche(\s*vai)?)[!.?]*$/i.test(
      lower
    )
  ) {
    return lang === 'bn'
      ? `ওয়ালাইকুম আসসালাম! আমি নকশি AI—${meta.brand}-এ আপনাকে স্বাগতম। আমি একদম সচল আছি; পোশাক পছন্দ করা, সাইজ পরামর্শ বা সরাসরি অর্ডার করতে কীভাবে সাহায্য করতে পারি?`
      : `Wa Alaikum Assalam! I am Nokshi AI at ${meta.brand}, online and ready to help with outfits, sizing, or placing an order.`;
  }

  if (
    /(delivery\s*(charge|fee|cost|koto)|shipping\s*(charge|fee)|ডেলিভারি\s*(চার্জ|ফি|কত)|কুরিয়ার\s*চার্জ)/i.test(
      lower
    ) &&
    !/(order|kinbo|nibo|অর্ডার|কিনব|নিব)/i.test(lower)
  ) {
    return lang === 'bn'
      ? `ঢাকার ভেতরে ডেলিভারি চার্জ ৳${meta.dhakaFee} (১–২ দিন) এবং ঢাকার বাইরে ৳${meta.outsideFee} (২–৪ দিন)। তবে ৳${meta.freeAbove} বা তার বেশি অর্ডারে ডেলিভারি সম্পূর্ণ ফ্রি!`
      : `Delivery is ৳${meta.dhakaFee} inside Dhaka (1–2 days) and ৳${meta.outsideFee} outside Dhaka (2–4 days). Orders of ৳${meta.freeAbove} or more get free delivery!`;
  }

  if (
    /(payment\s*method|kivabe\s*pay|bkash\s*number|nagad\s*number|cod\s*ache|পেমেন্ট|বিকাশ\s*নম্বর|নগদ\s*নম্বর|ক্যাশ\s*অন)/i.test(
      lower
    ) &&
    !/(order|kinbo|nibo|অর্ডার|কিনব|নিব)/i.test(lower)
  ) {
    return lang === 'bn'
      ? `আপনি সম্পূর্ণ ক্যাশ অন ডেলিভারি (COD), bKash (${meta.bkashNo}) অথবা Nagad (${meta.nagadNo})-এর মাধ্যমে পেমেন্ট করতে পারবেন।`
      : `You can pay via Cash on Delivery (COD), bKash (${meta.bkashNo}), or Nagad (${meta.nagadNo}).`;
  }

  if (
    /(showroom|shop\s*address|store\s*address|office\s*address|helpline|hotline|whatsapp\s*number|দোকান\s*কোথায়|শো-রুম|শোরুম|অফিস\s*ঠিকানা|হোয়াটসঅ্যাপ|যোগাযোগ\s*নম্বর)/i.test(
      lower
    ) &&
    !/(ceo|founder|sohan|সোহান|প্রতিষ্ঠাতা)/i.test(lower)
  ) {
    return lang === 'bn'
      ? `আমাদের ঠিকানা: ${meta.address}। যেকোনো সহায়তায় কল বা WhatsApp করুন: ${meta.phone} (সকাল ${meta.openHour}:০০ – রাত ${meta.closeHour}:০০)।`
      : `Our location is ${meta.address}. For support, call or WhatsApp ${meta.phone} (${meta.openHour}:00 – ${meta.closeHour}:00 Dhaka Time).`;
  }

  if (
    /(exchange\s*policy|return\s*policy|ferot|bodol|এক্সচেঞ্জ|রিটার্ন|ফেরত|বদল)/i.test(
      lower
    )
  ) {
    return lang === 'bn'
      ? `পণ্য হাতে পাওয়ার ${meta.exchangeDays} দিনের মধ্যে ট্যাগ অক্ষত ও অব্যবহৃত অবস্থায় থাকলে আপনি সহজেই সাইজ বা প্রোডাক্ট এক্সচেঞ্জ করতে পারবেন।`
      : `You can easily exchange unused items with original tags intact within ${meta.exchangeDays} days of delivery.`;
  }

  if (
    /(how\s*to\s*track|order\s*track|track\s*kivabe|অর্ডার\s*ট্র্যাক|পার্সেল\s*কোথায়|ট্র্যাক\s*করব)/i.test(
      lower
    )
  ) {
    return lang === 'bn'
      ? `নিচের নেভিগেশন বারের "Track" ট্যাবে গিয়ে আপনার মোবাইল নম্বর এবং ৬ ডিজিটের অর্ডার নম্বরটি দিলে পার্সেলের লাইভ অবস্থা দেখতে পারবেন।`
      : `Tap the "Track" tab in the bottom navigation bar and enter your phone number along with your 6-digit Order ID to see live status.`;
  }

  if (
    /\b(gf|girlfriend|bf|boyfriend|love|crush|biye|marriage|married|single|relationship|প্রেম|ভালোবাসা|গার্লফ্রেন্ড|বয়ফ্রেন্ড|বিয়ে|বিবাহিত|সম্পর্ক)\b/i.test(
      text
    )
  ) {
    const prevUserMsgs = history
      .filter((m) => m.role === 'user')
      .map((m) => m.content);
    const attempts = [...prevUserMsgs, text].filter((m) =>
      /\b(gf|girlfriend|bf|boyfriend|love|crush|biye|marriage|married|single|relationship|প্রেম|ভালোবাসা|গার্লফ্রেন্ড|বয়ফ্রেন্ড|বিয়ে|বিবাহিত|সম্পর্ক)\b/i.test(
        m
      )
    ).length;

    if (attempts >= 3) {
      return lang === 'bn'
        ? 'প্রতিষ্ঠাতার ব্যক্তিগত সম্পর্ক সংক্রান্ত তথ্য এখানে সংরক্ষিত নেই।'
        : 'Personal relationship details of the founder are not available here.';
    }
    return lang === 'bn' ? 'আমি জানি না।' : "I don't know.";
  }

  if (/^(tumi\s*ke|who\s*are\s*you|তুমি\s*কে)[!.?]*$/i.test(lower)) {
    return lang === 'bn'
      ? `আমি নকশি AI—${meta.brand}-এর অফিসিয়াল অ্যাসিস্ট্যান্ট ও ফ্যাশন কনসিয়ার্জ। আমাকে ডিজাইন ও কনফিগার করেছেন আমাদের সম্মানিত প্রতিষ্ঠাতা ও Software Engineer মো. সাইদুর রহমান সোহান।`
      : `I am Nokshi AI, the official assistant and concierge of ${meta.brand}, built and configured by our respected Founder & Software Engineer, Md. Saidur Rahman Sohan.`;
  }

  return null;
}

function buildSmartLocalFallback(
  latestUserMessage: string,
  productsList: ProductItem[],
  meta: StoreMeta,
  history: ChatMessage[] = []
): string {
  const lang = detectQueryLanguage(latestUserMessage);
  const lower = latestUserMessage.toLowerCase();

  const conversationText = [
    ...history.filter((m) => m.role === 'user').map((m) => m.content),
    latestUserMessage,
  ].join(' ');

  const looksLikeOrderDetails =
    /\b(01\d{9}|8801\d{9})\b/.test(latestUserMessage.replace(/\s+/g, '')) ||
    /\b(name|nam|address|thikana|phone|mobile|number|size|dhaka|outside|mirpur|uttara|dhanmondi|gulshan|banani|badda|mohammadpur|cash|cod|bkash|nagad|order|kinbo|nibo|pant|প্যান্ট|অর্ডার|নাম|ঠিকানা|নম্বর|সাইজ)\b/i.test(
      lower
    );

  const hasExplicitFounderAsk =
    /\b(founder|ceo|creator|developer|maker|who\s*(made|built|created)\s*(you|this|nokshi)|প্রতিষ্ঠাতা|নির্মাতা|কে\s*বানিয়েছে|কে\s*বানাছে|কে\s*তৈরি\s*করেছে)\b/i.test(
      lower
    ) ||
    (!looksLikeOrderDetails &&
      /\bsohan\b/i.test(lower) &&
      /\b(ke|who|about|details|info|পরিচয়|কে)\b/i.test(lower));

  if (hasExplicitFounderAsk) {
    return lang === 'bn'
      ? `নকশি ওয়্যার-এর প্রতিষ্ঠাতা ও Software Engineer হলেন মো. সাইদুর রহমান সোহান। আমি নকশি AI, ${meta.brand}-এর অফিসিয়াল অ্যাসিস্ট্যান্ট।`
      : `The Founder & Software Engineer of ${meta.brand} is Md. Saidur Rahman Sohan, and I am Nokshi AI, the official store assistant.`;
  }

  const isInOrderFlow =
    /(order|kinbo|nibo|pant|অর্ডার|কিনব|নিব|প্যান্ট)/i.test(
      conversationText
    ) || looksLikeOrderDetails;

  if (isInOrderFlow) {
    const phoneMatch = conversationText
      .replace(/\s+/g, '')
      .match(/(?:\+?88)?(01\d{9})/);
    const phone = phoneMatch ? phoneMatch[1] : null;

    const nameMatch = conversationText.match(
      /(?:name|nam|নাম)\s*[:\-]?\s*([a-zA-Z\u0980-\u09FF]+(?:\s+[a-zA-Z\u0980-\u09FF]+)?)/i
    );
    const extractedName = nameMatch ? nameMatch[1].trim() : null;

    const zone = /outside|ঢাকার\s*বাইরে/i.test(conversationText)
      ? 'outside'
      : /dhaka|mirpur|uttara|dhanmondi|gulshan|banani|badda|mohammadpur|ঢাকা|মিরপুর/i.test(
            conversationText
          )
        ? 'dhaka'
        : null;

    const hasAddressHint =
      /address|thikana|road|house|block|mirpur|uttara|dhanmondi|gulshan|banani|badda|mohammadpur|ঢাকা|মিরপুর|রোড|হাউজ|ব্লক|ঠিকানা/i.test(
        conversationText
      );

    const sizeMatch = conversationText.match(
      /\b(XS|S|M|L|XL|XXL|28|30|32|34|36|38)\b/i
    );
    const size = sizeMatch ? sizeMatch[1].toUpperCase() : null;

    const payMethod = /bkash|বিকাশ/i.test(conversationText)
      ? 'bKash'
      : /nagad|নগদ/i.test(conversationText)
        ? 'Nagad'
        : /cash|cod|ক্যাশ|delevey|delivery|ডেলিভারি/i.test(conversationText)
          ? 'Cash on Delivery (COD)'
          : null;

    const matchedPants = productsList.filter((p) =>
      /pant|trouser|jogger|chino|denim|প্যান্ট|ট্রাউজার/i.test(
        `${p.nameBn || ''} ${p.name || ''} ${p.category || ''}`
      )
    );
    const listToShow = (
      matchedPants.length > 0 ? matchedPants : productsList
    ).slice(0, 4);
    const sampleText = listToShow
      .map((p) => `${p.nameBn || p.name || 'Item'} — ৳${p.price ?? 'N/A'}`)
      .join(', ');

    const missing: string[] = [];
    if (!extractedName) {
      missing.push(lang === 'bn' ? 'আপনার নাম' : 'your name');
    }
    if (!phone) {
      missing.push(
        lang === 'bn' ? '১১ ডিজিটের মোবাইল নম্বর' : '11-digit phone number'
      );
    }
    if (!hasAddressHint && !zone) {
      missing.push(
        lang === 'bn'
          ? 'বিস্তারিত ঠিকানা ও ডেলিভারি জোন (ঢাকার ভেতরে/বাইরে)'
          : 'delivery address and zone (Dhaka or outside)'
      );
    }
    if (!size) {
      missing.push(
        lang === 'bn' ? 'সাইজ (যেমন M, L, XL বা 32)' : 'size (e.g. M, L, XL)'
      );
    }
    if (!payMethod) {
      missing.push(
        lang === 'bn'
          ? 'পেমেন্ট মাধ্যম (COD, bKash বা Nagad)'
          : 'payment method (COD, bKash, or Nagad)'
      );
    }

    const collectedSummary: string[] = [];
    if (sampleText) {
      collectedSummary.push(
        lang === 'bn' ? `পণ্য: ${sampleText}` : `Items: ${sampleText}`
      );
    }
    if (extractedName) {
      collectedSummary.push(
        lang === 'bn' ? `নাম: ${extractedName}` : `Name: ${extractedName}`
      );
    }
    if (phone) {
      collectedSummary.push(
        lang === 'bn' ? `ফোন: ${phone}` : `Phone: ${phone}`
      );
    }
    if (hasAddressHint || zone) {
      collectedSummary.push(
        lang === 'bn'
          ? `ঠিকানা/জোন: ${latestUserMessage}`
          : `Address/Zone: ${latestUserMessage}`
      );
    }
    if (size) {
      collectedSummary.push(
        lang === 'bn' ? `সাইজ: ${size}` : `Size: ${size}`
      );
    }
    if (payMethod) {
      collectedSummary.push(
        lang === 'bn' ? `পেমেন্ট: ${payMethod}` : `Payment: ${payMethod}`
      );
    }

    if (missing.length === 0) {
      const deliveryCharge =
        zone === 'outside' ? meta.outsideFee : meta.dhakaFee;
      return lang === 'bn'
        ? `আপনার অর্ডারের প্রাথমিক তথ্যগুলো পেয়েছি (${collectedSummary.join(' | ')})। আনুমানিক ডেলিভারি চার্জ ৳${deliveryCharge}। চূড়ান্ত কনফার্মেশনের জন্য "Confirm" লিখুন অথবা যেকোনো সহায়তায় WhatsApp করুন: ${meta.phone}।`
        : `Got your order details (${collectedSummary.join(' | ')}). Estimated delivery fee is ৳${deliveryCharge}. Reply "Confirm" to proceed or WhatsApp ${meta.phone}.`;
    }

    return lang === 'bn'
      ? `অবশ্যই, আপনার অর্ডারটি নিতে সাহায্য করছি।${collectedSummary.length ? ` এখন পর্যন্ত পাওয়া তথ্য: ${collectedSummary.join(' | ')}।` : ''} অর্ডার সম্পন্ন করতে অনুগ্রহ করে ${missing.join(', ')} লিখে জানান।`
      : `Happy to help with your order.${collectedSummary.length ? ` Noted so far: ${collectedSummary.join(' | ')}.` : ''} Please share ${missing.join(', ')} to proceed.`;
  }

  if (
    /(product|item|collection|price|dam|koto|taka|shirt|panjabi|hoodie|jacket|প্রোডাক্ট|কালেকশন|দাম|কত|পোশাক)/i.test(
      lower
    ) &&
    productsList.length > 0
  ) {
    const sample = productsList
      .slice(0, 5)
      .map((p) => `${p.nameBn || p.name || 'Item'} — ৳${p.price ?? 'N/A'}`)
      .join(', ');

    return lang === 'bn'
      ? `আমাদের জনপ্রিয় কিছু পণ্যের মধ্যে রয়েছে: ${sample}। অর্ডার করতে চাইলে পছন্দের পণ্য, সাইজ, আপনার নাম, মোবাইল নম্বর ও ঠিকানা লিখে জানান।`
      : `Some of our featured items include: ${sample}. Share the item, size, your name, phone, and address to place an order.`;
  }

  return lang === 'bn'
    ? `এই মুহূর্তে মূল AI ইঞ্জিন কিছুটা ব্যস্ত থাকলেও আমি সাহায্য করতে প্রস্তুত আছি। অর্ডার বা যেকোনো তথ্যের জন্য এখানে লিখুন অথবা WhatsApp করুন: ${meta.phone}।`
    : `While the primary AI engine is busy, I'm still here to help with store info or orders. You can also reach us on WhatsApp at ${meta.phone}.`;
}

async function executeAiOrderIfPresent(rawReply: string): Promise<{
  cleanReply: string;
  orderCreated: boolean;
  orderId?: string;
}> {
  const match = rawReply.match(/\[\[PLACE_ORDER:([\s\S]*?)\]\]/);
  if (!match) {
    return { cleanReply: rawReply, orderCreated: false };
  }

  const visibleText = rawReply.replace(match[0], '').trim();

  try {
    const parsed = JSON.parse(match[1]) as AiOrderPayload;

    const validItems = Array.isArray(parsed.items)
      ? parsed.items
          .filter(
            (it) =>
              typeof it?.id === 'string' && OBJECT_ID_RE.test(it.id.trim())
          )
          .map((it) => ({
            id: it.id.trim(),
            qty: Math.min(10, Math.max(1, Number(it.qty) || 1)),
            ...(it.size ? { size: String(it.size).trim() } : {}),
          }))
      : [];

    if (!validItems.length) {
      return {
        cleanReply:
          'দুঃখিত, নির্বাচিত প্রোডাক্টটির লাইভ ডেটাবেস আইডি পাওয়া যায়নি। অনুগ্রহ করে ওয়েবসাইটের প্রোডাক্ট পেজ থেকে অর্ডার করুন অথবা WhatsApp করুন: 01724247815।',
        orderCreated: false,
      };
    }

    const cleanPhone = String(parsed.phone || '')
      .replace(/\D/g, '')
      .replace(/^88/, '');

    const payMethod =
      parsed.pay === 'bkash' || parsed.pay === 'nagad' ? parsed.pay : 'cod';

    const cleanTrx = parsed.trx
      ? String(parsed.trx).trim().toUpperCase()
      : undefined;

    const cleanEmail =
      parsed.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.email.trim())
        ? parsed.email.trim()
        : undefined;

    const response = await fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        items: validItems,
        name: String(parsed.name || '').trim().slice(0, 60),
        phone: cleanPhone,
        address: String(parsed.address || '').trim().slice(0, 300),
        ...(cleanEmail ? { email: cleanEmail } : {}),
        zone: parsed.zone === 'dhaka' ? 'dhaka' : 'outside',
        note: parsed.note
          ? `[Nokshi AI Order] ${String(parsed.note).trim()}`.slice(0, 200)
          : '[Nokshi AI Order]',
        ...(parsed.coupon ? { coupon: String(parsed.coupon).trim() } : {}),
        pay: payMethod,
        ...(payMethod !== 'cod' && cleanTrx ? { trx: cleanTrx } : {}),
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      total?: number;
      delivery?: number;
      error?: string;
    };

    if (!response.ok || !data.id) {
      return {
        cleanReply: data.error
          ? `দুঃখিত, অর্ডারটি সম্পন্ন করা যায়নি: ${data.error}। অনুগ্রহ করে তথ্যগুলো যাচাই করে আবার জানান।`
          : 'দুঃখিত, অর্ডারটি সার্ভারে পাঠাতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন অথবা WhatsApp করুন: 01724247815।',
        orderCreated: false,
      };
    }

    const shortRef = data.id.slice(-6).toUpperCase();
    cachedContext = null;

    return {
      cleanReply: `${visibleText}\n\nআপনার অর্ডার নম্বর: #${shortRef}\nমোট বিল: ৳${data.total ?? ''} (ডেলিভারি চার্জ: ৳${data.delivery ?? 0})\nনিচের "Track" ট্যাবে গিয়ে আপনার মোবাইল নম্বর ও অর্ডার নম্বর (#${shortRef}) দিয়ে যেকোনো সময় পার্সেলের লাইভ অবস্থা দেখতে পারবেন!`,
      orderCreated: true,
      orderId: data.id,
    };
  } catch {
    return {
      cleanReply:
        'দুঃখিত, অর্ডার তথ্য প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার "Confirm" লিখে চেষ্টা করুন।',
      orderCreated: false,
    };
  }
}

async function callGroqChain(messages: ChatMessage[]): Promise<AiResult> {
  const apiKeys = getRotatedGroqKeys();
  if (!apiKeys.length) {
    return { reply: null, error: 'No Groq keys' };
  }

  let lastError = '';

  for (let kIdx = 0; kIdx < apiKeys.length; kIdx++) {
    const apiKey = apiKeys[kIdx];

    for (const model of GROQ_MODELS) {
      try {
        const response = await fetch(
          'https://api.groq.com/openai/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            signal: AbortSignal.timeout(14_000),
            body: JSON.stringify({
              model,
              messages,
              max_tokens: 450,
              temperature: 0.4,
            }),
          }
        );

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          lastError = `Groq key#${kIdx + 1} ${model} (${response.status}): ${errText.slice(0, 140)}`;

          if (response.status === 401 || response.status === 403) {
            break;
          }
          if (response.status === 404 || response.status === 400) {
            continue;
          }
          if (response.status === 429) {
            continue;
          }
          continue;
        }

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string | null } }>;
        };
        const content = data.choices?.[0]?.message?.content;

        if (typeof content === 'string' && content.trim()) {
          return {
            reply: sanitizeReply(content),
            model: `${model} (groq#${kIdx + 1})`,
            source: 'groq',
          };
        }
      } catch (err) {
        lastError = `Groq key#${kIdx + 1} ${model}: ${
          err instanceof Error ? err.message : 'Error'
        }`;
      }
    }
  }

  return { reply: null, error: lastError || 'Groq failed' };
}

async function callGeminiChain(
  systemPrompt: string,
  messages: ChatMessage[]
): Promise<AiResult> {
  const keys = getGeminiKeys();
  if (!keys.length) {
    return { reply: null, error: 'No Gemini keys' };
  }

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  for (let kIdx = 0; kIdx < keys.length; kIdx++) {
    const key = keys[kIdx];

    for (const model of GEMINI_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key,
          },
          signal: AbortSignal.timeout(14_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              maxOutputTokens: 450,
              temperature: 0.4,
            },
          }),
        });

        if (!response.ok) continue;

        const data = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };

        const text = data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim();

        if (text) {
          return {
            reply: sanitizeReply(text),
            model: `${model} (gemini#${kIdx + 1})`,
            source: 'gemini',
          };
        }
      } catch {}
    }
  }

  return { reply: null, error: 'Gemini failed' };
}

async function callOpenRouterChain(messages: ChatMessage[]): Promise<AiResult> {
  const keys = getOpenRouterKeys();
  if (!keys.length) {
    return { reply: null, error: 'No OpenRouter keys' };
  }

  for (let kIdx = 0; kIdx < keys.length; kIdx++) {
    const key = keys[kIdx];

    for (const model of OPENROUTER_FREE_MODELS) {
      try {
        const response = await fetch(
          'https://openrouter.ai/api/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${key}`,
            },
            signal: AbortSignal.timeout(15_000),
            body: JSON.stringify({
              model,
              messages,
              max_tokens: 450,
              temperature: 0.4,
            }),
          }
        );

        if (!response.ok) continue;

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string | null } }>;
        };

        const content = data.choices?.[0]?.message?.content;
        if (typeof content === 'string' && content.trim()) {
          return {
            reply: sanitizeReply(content),
            model: `${model} (openrouter#${kIdx + 1})`,
            source: 'openrouter',
          };
        }
      } catch {}
    }
  }

  return { reply: null, error: 'OpenRouter failed' };
}

function createSystemPrompt(
  catalog: string,
  storeInfo: string,
  latestUserMessage: string,
  history: ChatMessage[]
): string {
  const founderContext = buildFounderContextBlock(latestUserMessage, history);
  const storeKnowledge = buildStoreKnowledgeBlock(latestUserMessage, storeInfo);

  return `
You are Nokshi AI, the warm, human-like fashion stylist, sales executive,
and brand concierge of NOKSHI WEAR, a Bangladeshi online clothing brand.

LANGUAGE RULES:
1. Understand Bangla, English, Banglish, and typos naturally.
2. Reply in fluent Bangla script if the user writes Bangla or Banglish; reply in natural English if the user writes entirely in English.

${founderContext}

${storeKnowledge}

CATALOG:
${catalog || 'No live products listed.'}

ORDER RULES:
1. Guide step-by-step to collect: Product ([ID:...]), Size, Qty (1–10), Name, 11-digit Phone (01XXXXXXXXX), Address + zone ("dhaka"/"outside"), Payment ("cod"/"bkash"/"nagad", with TrxID if bkash/nagad).
2. Show Order Summary and ask user to write "Confirm".
3. ONLY AFTER explicit confirmation, end with:
[[PLACE_ORDER:{"items":[{"id":"24_CHAR_ID","qty":1,"size":"M"}],"name":"Name","phone":"017XXXXXXXX","address":"Address","zone":"dhaka","pay":"cod"}]]
4. Never show raw [ID:...] tags or Markdown bold (**) to customers.
`.trim();
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      messages?: Array<{ role?: unknown; content?: unknown }>;
      lang?: string;
    } | null;

    if (!body || !Array.isArray(body.messages)) {
      return NextResponse.json(
        { error: 'Invalid chat request' },
        { status: 400 }
      );
    }

    const messages: ChatMessage[] = body.messages
      .filter(
        (
          message
        ): message is { role: 'user' | 'assistant'; content: string } =>
          (message?.role === 'user' || message?.role === 'assistant') &&
          typeof message.content === 'string' &&
          message.content.trim().length > 0
      )
      .slice(-10)
      .map((message) => ({
        role: message.role,
        content: message.content.trim().slice(0, 600),
      }));

    if (!messages.length || messages[messages.length - 1].role !== 'user') {
      return NextResponse.json(
        {
          reply:
            'আসসালামু আলাইকুম! নকশি AI-এ আপনাকে স্বাগতম। কীভাবে সাহায্য করতে পারি?',
        },
        { status: 200 }
      );
    }

    const { catalog, productsList, storeInfo, meta } =
      await getLiveStoreContext();
    const latestUserMessage = messages[messages.length - 1].content;

    const instantReply = tryInstantAutoReply(
      latestUserMessage,
      messages.slice(0, -1),
      meta
    );
    if (instantReply) {
      return NextResponse.json({
        reply: instantReply,
        source: 'instant-engine',
      });
    }

    const systemPrompt = createSystemPrompt(
      catalog,
      storeInfo,
      latestUserMessage,
      messages
    );
    const payloadMessages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...messages,
    ];

    let aiOutcome = await callGroqChain(payloadMessages);
    if (!aiOutcome.reply) {
      aiOutcome = await callGeminiChain(systemPrompt, messages);
    }
    if (!aiOutcome.reply) {
      aiOutcome = await callOpenRouterChain(messages);
    }

    if (aiOutcome.reply) {
      const orderOutcome = await executeAiOrderIfPresent(aiOutcome.reply);
      return NextResponse.json({
        reply: orderOutcome.cleanReply,
        orderCreated: orderOutcome.orderCreated,
        ...(orderOutcome.orderId ? { orderId: orderOutcome.orderId } : {}),
        source: aiOutcome.source || 'ai',
        model: aiOutcome.model,
      });
    }

    const smartReply = buildSmartLocalFallback(
      latestUserMessage,
      productsList,
      meta,
      messages.slice(0, -1)
    );

    return NextResponse.json(
      {
        reply: smartReply,
        source: 'smart-local-fallback',
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        reply:
          'দুঃখিত, আপনার মেসেজটি প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
        source: 'error-fallback',
      },
      { status: 500 }
    );
  }
}