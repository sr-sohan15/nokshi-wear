type ApiOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};

export async function api<T>(url: string, opt: ApiOptions = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && opt.body instanceof FormData;
  const headers: Record<string, string> = {
    'X-Requested-With': 'fetch',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(opt.headers ?? {}),
  };

  const payload =
    opt.body === undefined
      ? undefined
      : isFormData || typeof opt.body === 'string'
        ? (opt.body as BodyInit)
        : JSON.stringify(opt.body);

  const r = await fetch('/api' + url, {
    method: opt.method ?? 'GET',
    credentials: 'include',
    headers,
    body: payload,
  });

  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(d?.error ?? d?.message ?? 'সমস্যা হয়েছে');
  }
  return d as T;
}