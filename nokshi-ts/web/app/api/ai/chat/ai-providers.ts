// nokshi-ts/web/app/api/ai/chat/ai-providers.ts

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type AiResult = {
  reply: string | null;
  model?: string;
  source?: string;
  error?: string;
};

const GROQ_MODELS = ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile'] as const;

let keyRotationIndex = 0;

export function sanitizeReply(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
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

// ১. লোকাল Ollama কল (নলেজ বেসে না পেলে সবার আগে এটি চেষ্টা করবে)
export async function callOllamaChain(messages: ChatMessage[]): Promise<AiResult> {
  const baseUrl = (process.env.OLLAMA_BASE_URL || '').replace(/\/+$/, '');
  const model = (process.env.OLLAMA_MODEL || 'qwen2.5:3b').trim();

  if (!baseUrl) {
    return { reply: null, error: 'No OLLAMA_BASE_URL configured' };
  }

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        options: {
          temperature: 0.4,
          num_predict: 280,
        },
      }),
    });

    if (!response.ok) {
      return { reply: null, error: `Ollama HTTP ${response.status}` };
    }

    const data = (await response.json()) as {
      message?: { content?: string };
    };

    const content = data.message?.content;
    if (typeof content === 'string' && content.trim()) {
      return {
        reply: sanitizeReply(content),
        model: `${model} (ollama-local)`,
        source: 'ollama',
      };
    }
  } catch (err) {
    return {
      reply: null,
      error: `Ollama offline: ${err instanceof Error ? err.message : 'Timeout'}`,
    };
  }

  return { reply: null, error: 'Ollama empty response' };
}

// ২. Groq চেইন (পিসি বা Ollama বন্ধ থাকলে সরাসরি এটি কল হবে, কম টোকেন খরচে)
export async function callGroqChain(messages: ChatMessage[]): Promise<AiResult> {
  const combined = [
    process.env.GROQ_API_KEYS || '',
    process.env.GROQ_API_KEY || '',
  ].join(',');

  const uniqueKeys = parseKeyList(combined);
  if (!uniqueKeys.length) return { reply: null, error: 'No Groq keys' };

  const start = keyRotationIndex % uniqueKeys.length;
  keyRotationIndex = (keyRotationIndex + 1) % uniqueKeys.length;
  const apiKeys = [...uniqueKeys.slice(start), ...uniqueKeys.slice(0, start)];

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
              max_tokens: 250,
              temperature: 0.4,
            }),
          }
        );

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) break;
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
      } catch {}
    }
  }

  return { reply: null, error: 'Groq failed' };
}

// ৩. মাস্টার রাউটার: Pre-trained Knowledge -> Local Ollama -> Groq
export async function generateAiResponse(
  systemPrompt: string,
  messages: ChatMessage[]
): Promise<AiResult> {
  const payloadMessages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ];

  // ১ম ধাপ: লোকাল Ollama (Ngrok স্থায়ী ডোমেইন দিয়ে)
  const ollamaOutcome = await callOllamaChain(payloadMessages);
  if (ollamaOutcome.reply) {
    return ollamaOutcome;
  }

  // ২য় ধাপ: পিসি বা Ollama অফ থাকলে সরাসরি Groq
  return await callGroqChain(payloadMessages);
}