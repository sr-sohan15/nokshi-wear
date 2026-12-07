import { env } from './config';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'url'; url: string } }
  | { type: 'base64'; mimeType: string; data: string };

export interface AskOptions {
  json?: boolean;
  temperature?: number;
  timeoutMs?: number;
  model?: string;
}

const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

async function resolveBlockPart(block: Block): Promise<Record<string, unknown> | null> {
  if (block.type === 'text') {
    const trimmed = block.text.trim();
    return trimmed ? { text: trimmed } : null;
  }

  if (block.type === 'base64') {
    if (!block.data || !block.mimeType.startsWith('image/')) return null;
    return {
      inlineData: { mimeType: block.mimeType, data: block.data },
    };
  }

  if (block.type === 'image') {
    const url = block.source.url.trim();

    if (url.startsWith('data:')) {
      const match = url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) return null;
      return {
        inlineData: { mimeType: match[1], data: match[2] },
      };
    }

    if (url.startsWith('https://')) {
      try {
        const parsedUrl = new URL(url);
        if (
          parsedUrl.hostname === 'localhost' ||
          parsedUrl.hostname.startsWith('127.') ||
          parsedUrl.hostname.startsWith('192.168.')
        ) {
          return null;
        }

        const imgRes = await fetch(url, {
          signal: AbortSignal.timeout(8_000),
        });
        if (!imgRes.ok) return null;

        const rawType = imgRes.headers.get('content-type') || 'image/jpeg';
        const mimeType = rawType.split(';')[0].trim();
        if (!mimeType.startsWith('image/')) return null;

        const buf = Buffer.from(await imgRes.arrayBuffer());
        if (buf.byteLength > 4 * 1024 * 1024) return null; // সর্বোচ্চ 4MB

        return {
          inlineData: { mimeType, data: buf.toString('base64') },
        };
      } catch {
        return null;
      }
    }
  }

  return null;
}

export async function ask(
  system: string,
  content: string | Block[],
  max = 500,
  opts: AskOptions = {}
): Promise<string | null> {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const preferredModel =
    opts.model ||
    (env.AI_MODEL && env.AI_MODEL.startsWith('gemini') ? env.AI_MODEL : 'gemini-2.5-flash');

  const candidateModels = Array.from(new Set([preferredModel, ...FALLBACK_MODELS]));

  let parts: Record<string, unknown>[] = [];
  if (typeof content === 'string') {
    const trimmed = content.trim();
    if (trimmed) parts.push({ text: trimmed });
  } else {
    const resolved = await Promise.all(content.map(resolveBlockPart));
    parts = resolved.filter((p): p is Record<string, unknown> => p !== null);
  }

  if (!parts.length) return null;

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: max,
    temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.35,
  };

  if (opts.json) {
    generationConfig.responseMimeType = 'application/json';
  }

  for (const model of candidateModels) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts }],
            generationConfig,
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      } else {
        const shouldRetryNextModel = res.status === 404 || res.status === 429 || res.status >= 500;
        if (!shouldRetryNextModel) {
          console.error(`[AI ${model}] Non-retryable error:`, res.status);
          return null;
        }
        console.warn(`[AI ${model}] Status ${res.status}, trying fallback model...`);
      }
    } catch (err) {
      console.warn(`[AI ${model}] Request failed:`, (err as Error).message);
    }
  }

  return null;
}