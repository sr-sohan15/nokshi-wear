export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | string;
  body?: unknown;
  params?: QueryParams;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
};

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const TOKEN_STORAGE_KEY = 'nokshi_token';

export function setAuthToken(token?: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    /* private mode storage ignore */
  }
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function resolveApiBase(): string {
  // Next.js এবং Vite উভয় এনভায়রনমেন্ট ভ্যারিয়েবল সাপোর্ট করে
  const nextEnv =
    typeof process !== 'undefined' ? process.env?.NEXT_PUBLIC_API_URL : undefined;
  const viteEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_URL
      : undefined;

  const rawBase = (nextEnv || viteEnv || '').trim().replace(/\/$/, '');
  if (!rawBase) return '/api';
  return rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;
}

function buildUrl(path: string, params?: QueryParams): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const fullPath = `${resolveApiBase()}${cleanPath}`;

  if (!params) return fullPath;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }

  const queryString = search.toString();
  if (!queryString) return fullPath;

  return `${fullPath}${fullPath.includes('?') ? '&' : '?'}${queryString}`;
}

export async function api<T>(url: string, opt: ApiOptions = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && opt.body instanceof FormData;
  const token = getAuthToken();

  const isAdminPortal =
    typeof window !== 'undefined' &&
    (window.location.port === '3001' || window.location.hostname.startsWith('admin.'));

  const headers: Record<string, string> = {
    'X-Requested-With': 'fetch',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isAdminPortal ? { 'X-Portal': 'admin' } : {}),
    ...(opt.headers ?? {}),
  };

  const payload =
    opt.body === undefined
      ? undefined
      : isFormData || typeof opt.body === 'string'
        ? (opt.body as BodyInit)
        : JSON.stringify(opt.body);

  const controller = new AbortController();
  const timeoutMs = opt.timeoutMs ?? 20_000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (opt.signal) {
    if (opt.signal.aborted) controller.abort();
    else opt.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(url, opt.params), {
      method: opt.method ?? 'GET',
      credentials: 'include',
      headers,
      body: payload,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if ((err as Error)?.name === 'AbortError') {
      throw new ApiError('সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে, আবার চেষ্টা করুন', 408);
    }
    throw new ApiError('ইন্টারনেট বা সার্ভার সংযোগ বিচ্ছিন্ন হয়েছে', 0);
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));

  // লগইন বা রেজিস্টার রেসপন্সে টোকেন থাকলে অটো সেভ করবে, লগআউটে মুছে ফেলবে
  if (res.ok && data && typeof data === 'object') {
    if ('token' in data && typeof (data as { token?: unknown }).token === 'string') {
      setAuthToken((data as { token: string }).token);
    } else if (url.includes('/auth/logout')) {
      setAuthToken(null);
    }
  }

  if (!res.ok) {
    if (res.status === 401 && url.includes('/auth/me')) {
      setAuthToken(null);
    }
    const errMsg =
      (data as { error?: string; message?: string })?.error ??
      (data as { message?: string })?.message ??
      'সার্ভারে সমস্যা হয়েছে';
    throw new ApiError(errMsg, res.status, data);
  }

  return data as T;
}

// সুবিধাজনক শর্টহ্যান্ড হেল্পারসমূহ
api.get = <T>(url: string, params?: QueryParams, opt?: Omit<ApiOptions, 'method' | 'params'>) =>
  api<T>(url, { ...opt, method: 'GET', params });

api.post = <T>(url: string, body?: unknown, opt?: Omit<ApiOptions, 'method' | 'body'>) =>
  api<T>(url, { ...opt, method: 'POST', body });

api.put = <T>(url: string, body?: unknown, opt?: Omit<ApiOptions, 'method' | 'body'>) =>
  api<T>(url, { ...opt, method: 'PUT', body });

api.patch = <T>(url: string, body?: unknown, opt?: Omit<ApiOptions, 'method' | 'body'>) =>
  api<T>(url, { ...opt, method: 'PATCH', body });

api.delete = <T>(url: string, opt?: Omit<ApiOptions, 'method'>) =>
  api<T>(url, { ...opt, method: 'DELETE' });