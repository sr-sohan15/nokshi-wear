import ordersQa from './qa-data/qa-orders.json';
import deliveryQa from './qa-data/qa-delivery.json';
import productsQa from './qa-data/qa-products.json';
import generalQa from './qa-data/qa-general.json';

export type RawQaItem = {
  id: string;
  category: string;
  patterns: string[];
  replyBn: string;
  replyEn: string;
};

export type DynamicQaContext = {
  brand?: string;
  phone?: string;
  email?: string;
  address?: string;
  dhakaFee?: number;
  outsideFee?: number;
  freeAbove?: number;
  exchangeDays?: number;
  openHour?: number;
  closeHour?: number;
};

type IndexedQaEntry = RawQaItem & {
  normalizedPatterns: string[];
  tokenSet: Set<string>;
};

export function detectPromptLanguage(text: string): 'bn' | 'en' {
  const banglaChars = (text.match(/[\u0980-\u09FF]/g) || []).length;
  if (banglaChars > 0) return 'bn';

  if (
    /\b(kemon|achen|valo|bhalo|koto|dam|daam|kivabe|kibhabe|kinbo|nibo|thikana|pabena|ache|nai|salam|assalamu|tumi|ami|apni|ke|ki|kno|keno|vul|bhul|mon|bhalobasa|charge|delivery|order|size|bkash|nagad|cod|discount|offer|stock|fabric|kapor|rong|lagbe|dorkar|pari|parbo|cancel|track|ferot|bodol|price|ki|kemon)\b/i.test(
      text
    )
  ) {
    return 'bn';
  }

  return 'en';
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALL_RAW_ITEMS: RawQaItem[] = [
  ...(Array.isArray(ordersQa) ? (ordersQa as RawQaItem[]) : []),
  ...(Array.isArray(deliveryQa) ? (deliveryQa as RawQaItem[]) : []),
  ...(Array.isArray(productsQa) ? (productsQa as RawQaItem[]) : []),
  ...(Array.isArray(generalQa) ? (generalQa as RawQaItem[]) : []),
];

const INDEXED_ENTRIES: IndexedQaEntry[] = [];
const TOKEN_TO_INDICES = new Map<string, number[]>();

for (const item of ALL_RAW_ITEMS) {
  const normalizedPatterns = (item.patterns || [])
    .map((p) => normalizeText(p))
    .filter(Boolean);

  const tokenSet = new Set<string>();
  for (const np of normalizedPatterns) {
    for (const tok of np.split(' ')) {
      if (tok.length >= 2) tokenSet.add(tok);
    }
  }

  const entryIndex = INDEXED_ENTRIES.length;
  INDEXED_ENTRIES.push({
    ...item,
    normalizedPatterns,
    tokenSet,
  });

  for (const tok of tokenSet) {
    const bucket = TOKEN_TO_INDICES.get(tok);
    if (bucket) {
      bucket.push(entryIndex);
    } else {
      TOKEN_TO_INDICES.set(tok, [entryIndex]);
    }
  }
}

function scoreEntry(
  normalizedQuery: string,
  queryTokens: string[],
  entry: IndexedQaEntry
): number {
  let best = 0;

  for (const p of entry.normalizedPatterns) {
    if (normalizedQuery === p) return 100;
    if (normalizedQuery.includes(p)) {
      const s = Math.min(96, 68 + Math.min(24, p.length));
      if (s > best) best = s;
      continue;
    }

    const pWords = p.split(' ').filter(Boolean);
    if (!pWords.length) continue;

    let matched = 0;
    for (const w of pWords) {
      if (queryTokens.includes(w)) matched++;
    }

    if (matched === 0) continue;
    const ratio = matched / pWords.length;

    if (pWords.length === 1 && matched === 1 && normalizedQuery.length <= 28) {
      if (65 > best) best = 65;
    } else if (ratio >= 0.75) {
      const s = Math.round(60 + ratio * 25);
      if (s > best) best = s;
    }
  }

  return best;
}

function applyDynamicPlaceholders(
  template: string,
  ctx: DynamicQaContext
): string {
  return template
    .replace(/\{\{brand\}\}/g, ctx.brand || 'NOKSHI WEAR')
    .replace(/\{\{phone\}\}/g, ctx.phone || '01724247815')
    .replace(/\{\{email\}\}/g, ctx.email || 'sr.sohan7815@gmail.com')
    .replace(
      /\{\{address\}\}/g,
      ctx.address || 'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা'
    )
    .replace(/\{\{dhakaFee\}\}/g, String(ctx.dhakaFee ?? 80))
    .replace(/\{\{outsideFee\}\}/g, String(ctx.outsideFee ?? 130))
    .replace(/\{\{freeAbove\}\}/g, String(ctx.freeAbove ?? 3000))
    .replace(/\{\{exchangeDays\}\}/g, String(ctx.exchangeDays ?? 7))
    .replace(/\{\{openHour\}\}/g, String(ctx.openHour ?? 10))
    .replace(/\{\{closeHour\}\}/g, String(ctx.closeHour ?? 22));
}

export function matchPreTrainedQA(
  rawQuery: string,
  preferredLang: 'bn' | 'en',
  ctx: DynamicQaContext = {}
): { reply: string; matchedId: string; category: string } | null {
  const cleaned = rawQuery.trim();
  if (!cleaned || cleaned.length > 240) return null;

  const normalizedQuery = normalizeText(cleaned);
  const queryTokens = normalizedQuery.split(' ').filter((t) => t.length >= 2);
  if (!queryTokens.length) return null;

  const candidateIndices = new Set<number>();
  for (const tok of queryTokens) {
    const list = TOKEN_TO_INDICES.get(tok);
    if (list) {
      for (const idx of list) candidateIndices.add(idx);
    }
  }

  let bestEntry: IndexedQaEntry | null = null;
  let bestScore = 0;

  for (const idx of candidateIndices) {
    const entry = INDEXED_ENTRIES[idx];
    const s = scoreEntry(normalizedQuery, queryTokens, entry);
    if (s > bestScore) {
      bestScore = s;
      bestEntry = entry;
    }
  }

  if (!bestEntry || bestScore < 64) {
    return null;
  }

  const rawReply =
    preferredLang === 'en' ? bestEntry.replyEn : bestEntry.replyBn;

  return {
    reply: applyDynamicPlaceholders(rawReply, ctx),
    matchedId: bestEntry.id,
    category: bestEntry.category,
  };
}