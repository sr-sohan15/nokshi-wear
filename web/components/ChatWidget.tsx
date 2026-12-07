'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { User } from '@/lib/types';

type Msg = { role: 'user' | 'assistant'; content: string };

type WidgetSettings = {
  whatsappNumber?: string;
  whatsapp?: string;
  brandName?: string;
  brandNameBn?: string;
  brandNameEn?: string;
  assistantGreetingBn?: string;
  assistantGreetingEn?: string;
  freeDeliveryAbove?: number;
  founderAvatarUrl?: string;
  supportAvatarUrl?: string;
  appIconUrl?: string;
};

const SL_BN: Record<string, { label: string; tone: string }> = {
  pending: {
    label: 'অপেক্ষমাণ',
    tone: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  confirmed: {
    label: 'কনফার্মড',
    tone: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  },
  shipped: {
    label: 'পাঠানো হয়েছে',
    tone: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  delivered: {
    label: 'পৌঁছে গেছে',
    tone: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  cancelled: {
    label: 'বাতিল',
    tone: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
};

const SL_EN: Record<string, { label: string; tone: string }> = {
  pending: {
    label: 'Pending',
    tone: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  confirmed: {
    label: 'Confirmed',
    tone: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  },
  shipped: {
    label: 'Shipped',
    tone: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  delivered: {
    label: 'Delivered',
    tone: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
};

const inp =
  'min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 outline-none transition focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 sm:min-h-11 sm:px-3.5 sm:py-2.5 sm:text-sm';

const DEFAULT_WHATSAPP_NUMBER = '8801724247815';
const STORAGE_KEY = 'nokshi_ai_widget_v3';

type TrackResult = {
  status: string;
  items: string[];
  total: number;
} | null;

export default function ChatWidget() {
  const { t, lang } = useI18n();
  const bn = lang === 'bn';

  const aiLabel = bn ? 'নকশি AI' : 'Nokshi AI';

  const defaultGreeting = useMemo(
    () =>
      bn
        ? 'আসসালামু আলাইকুম! আমি নকশি AI—আপনার স্টাইল, সাইজ বা কালেকশন নিয়ে কীভাবে সাহায্য করতে পারি?'
        : 'Assalamu Alaikum! I am Nokshi AI—how can I help you with outfits, sizing, or our latest collections?',
    [bn]
  );

  const quickPrompts = useMemo(
    () => [
      {
        bn: 'নতুন ও সেরা কালেকশন কোনগুলো?',
        en: 'Show top trending outfits',
      },
      {
        bn: 'সাইজ গাইড ও ফিট কেমন?',
        en: 'Size guide & fit details',
      },
      {
        bn: 'ডেলিভারি চার্জ ও পেমেন্ট নিয়ম?',
        en: 'Delivery & payment info',
      },
    ],
    []
  );

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'home' | 'chat' | 'track'>('home');
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<WidgetSettings>({});
  const [avatarIdx, setAvatarIdx] = useState(0);
  const [trackData, setTrackData] = useState<TrackResult>(null);
  const [trackError, setTrackError] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [waNumber, setWaNumber] = useState(DEFAULT_WHATSAPP_NUMBER);

  const [msgs, setMsgs] = useState<Msg[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Msg[];
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [
      {
        role: 'assistant',
        content:
          'Assalamu Alaikum! I am Nokshi AI—how can I help you with outfits, sizing, or our latest collections?',
      },
    ];
  });

  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    api<WidgetSettings>('/settings')
      .then((res) => {
        if (!alive || !res) return;
        setSettings(res);
        const rawNum = (res.whatsappNumber || res.whatsapp || '').replace(/\D/g, '');
        if (rawNum.length >= 10) {
          setWaNumber(rawNum);
        }
        const customGreet = bn ? res.assistantGreetingBn : res.assistantGreetingEn;
        if (customGreet) {
          setMsgs((prev) =>
            prev.length === 1 && prev[0].role === 'assistant'
              ? [{ role: 'assistant', content: customGreet }]
              : prev
          );
        }
      })
      .catch(() => {});

    api<{ user: User | null }>('/auth/me')
      .then((res) => {
        if (alive) setUser(res.user);
      })
      .catch(() => {});

    const onAuthChanged = () => {
      api<{ user: User | null }>('/auth/me')
        .then((res) => setUser(res.user))
        .catch(() => setUser(null));
    };
    window.addEventListener('nokshi:auth-changed', onAuthChanged);

    return () => {
      alive = false;
      window.removeEventListener('nokshi:auth-changed', onAuthChanged);
    };
  }, [bn]);

  useEffect(() => {
    setMsgs((prev) => {
      if (
        prev.length === 1 &&
        prev[0].role === 'assistant' &&
        (prev[0].content.includes('নকশি AI') || prev[0].content.includes('Nokshi AI'))
      ) {
        return [{ role: 'assistant', content: defaultGreeting }];
      }
      return prev;
    });
  }, [defaultGreeting]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(msgs.slice(-24)));
    } catch {}
  }, [msgs]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, busy, open, tab]);

  useEffect(() => {
    if (open && tab === 'chat') {
      const timer = window.setTimeout(() => chatInputRef.current?.focus(), 140);
      return () => window.clearTimeout(timer);
    }
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const avatarSources = useMemo(() => {
    return [
      settings.founderAvatarUrl,
      settings.supportAvatarUrl,
      '/founder.jpg',
      '/founder.png',
      '/admin.jpg',
      settings.appIconUrl,
    ].filter((x): x is string => Boolean(x && x.trim()));
  }, [settings]);

  const currentAvatar = avatarSources[avatarIdx];

  const firstName = useMemo(() => {
    const raw = user?.name?.trim();
    if (!raw) return '';
    return raw.split(/\s+/)[0];
  }, [user]);

  const freeAbove = settings.freeDeliveryAbove ?? 3000;
  const brandTitle = (
    bn ? settings.brandNameBn || settings.brandName : settings.brandNameEn || settings.brandName
  ) || 'Nokshi';

  const lastUserMsg = [...msgs].reverse().find((m) => m.role === 'user')?.content;
  const wpText = lastUserMsg
    ? bn
      ? `আসসালামু আলাইকুম নকশি! নকশি AI-এ এই বিষয়ে কথা বলেছিলাম: "${lastUserMsg}"`
      : `Assalamu Alaikum Nokshi! Discussed with Nokshi AI about: "${lastUserMsg}"`
    : bn
      ? 'আসসালামু আলাইকুম নকশি! আপনাদের কালেকশন সম্পর্কে জানতে চাচ্ছি।'
      : 'Assalamu Alaikum Nokshi! I would like to know about your collection.';
  const whatsappUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(wpText)}`;

  async function sendMessageText(v: string) {
    const clean = v.trim();
    if (!clean || busy) return;

    setTab('chat');
    const next = [...msgs, { role: 'user' as const, content: clean }];
    setMsgs(next);
    setBusy(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(1).slice(-8), lang }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || (bn ? 'সমস্যা হয়েছে' : 'Something went wrong'));
      }
      setMsgs([
        ...next,
        {
          role: 'assistant',
          content:
            data.reply ||
            (bn ? 'দুঃখিত, এই মুহূর্তে উত্তর পাওয়া যায়নি।' : 'Sorry, no response received.'),
        },
      ]);
    } catch (x) {
      setMsgs([...next, { role: 'assistant', content: (x as Error).message }]);
    } finally {
      setBusy(false);
    }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = String(new FormData(form).get('m') ?? '').trim();
    if (!v || busy) return;
    form.reset();
    await sendMessageText(v);
  }

  function resetChat() {
    const fresh: Msg[] = [{ role: 'assistant', content: defaultGreeting }];
    setMsgs(fresh);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {}
  }

  async function lookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (trackBusy) return;
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setTrackBusy(true);
    setTrackData(null);
    setTrackError('');

    try {
      const d = await api<{ status: string; items: string[]; total: number }>('/auto/track', {
        method: 'POST',
        body: { phone: f.phone, ref: f.ref.replace('#', '').trim() },
      });
      setTrackData(d);
    } catch (x) {
      setTrackError((x as Error).message);
    } finally {
      setTrackBusy(false);
    }
  }

  const statusMeta = trackData
    ? (bn ? SL_BN[trackData.status] : SL_EN[trackData.status]) || {
        label: trackData.status,
        tone: 'bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200',
      }
    : null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="nokshi-ai-panel"
            role="dialog"
            aria-label={aiLabel}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed bottom-[4.75rem] right-2.5 z-40 flex h-[min(560px,78dvh)] w-[calc(100vw-1.25rem)] max-w-[385px] flex-col overflow-hidden rounded-[26px] border border-stone-200/90 bg-stone-50 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.28)] dark:border-stone-800 dark:bg-stone-950 sm:bottom-[5.25rem] sm:right-5"
          >
            {/* HOME TAB (Koyeb / Intercom Style Hero + Cards) */}
            {tab === 'home' && (
              <div className="relative flex-1 overflow-y-auto overscroll-contain">
                {/* সফট লাক্সারি গ্রেডিয়েন্ট ব্যাকগ্রাউন্ড */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-amber-200/85 via-amber-100/45 to-transparent dark:from-amber-500/25 dark:via-amber-950/15 dark:to-transparent"
                />

                <div className="relative p-5 pb-6">
                  {/* টপ বার: ব্র্যান্ড + তোমার ছবি + ক্লোজ বাটন */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-stone-950 text-xs font-black tracking-wider text-amber-400 shadow-sm dark:bg-amber-400 dark:text-stone-950">
                        ✦
                      </span>
                      <div>
                        <span className="block text-base font-extrabold tracking-tight text-stone-950 dark:text-white">
                          {brandTitle}
                        </span>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-600 dark:text-stone-400">
                          Concierge
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {/* তোমার প্রোফাইল ছবি */}
                      <div className="relative">
                        {currentAvatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={currentAvatar}
                            alt="Founder & Support"
                            onError={() => setAvatarIdx((i) => i + 1)}
                            className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-md dark:border-stone-800"
                          />
                        ) : (
                          <div className="grid h-10 w-10 place-items-center rounded-full border-2 border-white bg-gradient-to-br from-stone-900 to-stone-700 text-xs font-extrabold text-amber-300 shadow-md dark:border-stone-800">
                            NS
                          </div>
                        )}
                        <span
                          title="Online"
                          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-stone-950"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                        className="grid h-8 w-8 place-items-center rounded-full text-stone-700 transition hover:bg-black/10 dark:text-stone-200 dark:hover:bg-white/10"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* গ্রিটিং টাইটেল */}
                  <div className="mt-7 px-1">
                    <h2 className="text-[26px] font-extrabold leading-tight tracking-tight text-stone-950 dark:text-white">
                      {bn
                        ? `হ্যালো ${firstName || 'বন্ধু'} 👋`
                        : `Hi ${firstName || 'there'} 👋`}
                      <br />
                      {bn ? 'কীভাবে সাহায্য করতে পারি?' : 'How can we help?'}
                    </h2>
                  </div>

                  {/* স্ট্যাটাস কার্ড (All systems operational স্টাইল) */}
                  <div className="mt-5 flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-500 text-xs font-bold text-white shadow-xs">
                      ✓
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {bn ? 'সাপোর্ট ও ডেলিভারি সচল আছে' : 'All systems operational'}
                      </p>
                      <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                        {bn
                          ? `৳${freeAbove.toLocaleString('bn-BD')}+ অর্ডারে ফ্রি ডেলিভারি`
                          : `Free shipping on orders above ৳${freeAbove.toLocaleString('en-US')}`}
                      </p>
                    </div>
                  </div>

                  {/* মেইন অ্যাকশন কার্ড */}
                  <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
                    <div className="p-4">
                      <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {bn
                          ? 'পোশাক, সাইজ বা অর্ডার নিয়ে প্রশ্ন আছে?'
                          : 'Need outfit advice, sizing, or order help?'}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                        {bn
                          ? 'আমাদের নকশি AI অ্যাসিস্ট্যান্টের সাথে সাথেই কথা বলুন।'
                          : 'Chat instantly with Nokshi AI Stylist for tailored recommendations.'}
                      </p>

                      <button
                        type="button"
                        onClick={() => setTab('chat')}
                        className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-stone-950 shadow-xs transition hover:bg-amber-400 active:scale-[0.98]"
                      >
                        <span>{bn ? 'মেসেজ পাঠান' : 'Send us a message'}</span>
                        <span>➤</span>
                      </button>
                    </div>

                    {/* কুইক প্রশ্ন লিস্ট */}
                    <div className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
                      {quickPrompts.map((item) => {
                        const label = bn ? item.bn : item.en;
                        return (
                          <button
                            key={item.en}
                            type="button"
                            onClick={() => sendMessageText(label)}
                            className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-stone-700 transition hover:bg-amber-50/70 hover:text-amber-700 dark:text-stone-300 dark:hover:bg-stone-800/70 dark:hover:text-amber-300"
                          >
                            <span>{label}</span>
                            <span className="text-amber-500">›</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* নিচের ২টি শর্টকাট কার্ড (Track + WhatsApp) */}
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab('track')}
                      className="flex items-center gap-2.5 rounded-2xl border border-stone-200/80 bg-white p-3 text-left shadow-sm transition hover:border-amber-400 dark:border-stone-800 dark:bg-stone-900"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-sm">
                        📦
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                          {t('track')}
                        </p>
                        <p className="truncate text-[10px] text-stone-400">
                          {bn ? 'লাইভ স্ট্যাটাস' : 'Live status'}
                        </p>
                      </div>
                    </button>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 rounded-2xl border border-stone-200/80 bg-white p-3 text-left shadow-sm transition hover:border-emerald-400 dark:border-stone-800 dark:bg-stone-900"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-sm text-emerald-600">
                        💬
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                          WhatsApp
                        </p>
                        <p className="truncate text-[10px] text-stone-400">
                          {bn ? 'সরাসরি চ্যাট' : 'Direct chat'}
                        </p>
                      </div>
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* MESSAGES TAB */}
            {tab === 'chat' && (
              <>
                {/* মিনি চ্যাট হেডার */}
                <div className="flex items-center justify-between border-b border-stone-200/80 bg-gradient-to-r from-amber-100/70 via-white to-white px-4 py-3 dark:border-stone-800 dark:from-stone-900 dark:via-stone-950 dark:to-stone-950">
                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      {currentAvatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentAvatar}
                          alt="Support"
                          onError={() => setAvatarIdx((i) => i + 1)}
                          className="h-9 w-9 rounded-full border border-amber-400/50 object-cover"
                        />
                      ) : (
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-stone-900 text-xs font-bold text-amber-300">
                          NS
                        </div>
                      )}
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-stone-950" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-950 dark:text-white">{aiLabel}</p>
                      <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        {bn ? 'অনলাইন · তাৎক্ষণিক উত্তর' : 'Online · Replies instantly'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {msgs.length > 1 && (
                      <button
                        type="button"
                        onClick={resetChat}
                        title={bn ? 'নতুন চ্যাট' : 'Reset chat'}
                        className="grid h-8 w-8 place-items-center rounded-full text-xs text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800"
                      >
                        ↺
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                      className="grid h-8 w-8 place-items-center rounded-full text-xs text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* মেসেজ লিস্ট */}
                <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain bg-white p-3.5 dark:bg-stone-950">
                  {msgs.map((m, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 7, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-[13px] ${
                        m.role === 'user'
                          ? 'self-end rounded-br-sm bg-stone-950 font-medium text-amber-300 shadow-xs dark:bg-amber-500 dark:text-stone-950'
                          : 'self-start rounded-bl-sm bg-stone-100 text-stone-800 dark:bg-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {m.content}
                    </motion.div>
                  ))}

                  {busy && (
                    <div className="flex w-fit items-center gap-1.5 self-start rounded-2xl rounded-bl-sm bg-stone-100 px-3.5 py-2.5 dark:bg-stone-900">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500 [animation-delay:-0.3s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500 [animation-delay:-0.15s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500" />
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                {/* ইনপুট বক্স */}
                <form
                  onSubmit={send}
                  className="flex items-center gap-2 border-t border-stone-200/80 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-900"
                >
                  <input
                    ref={chatInputRef}
                    name="m"
                    maxLength={500}
                    autoComplete="off"
                    placeholder={bn ? 'মেসেজ লিখুন...' : 'Write a message...'}
                    className={`${inp} min-w-0 flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    aria-label={bn ? 'পাঠান' : 'Send'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-sm font-bold text-stone-950 transition hover:bg-amber-400 active:scale-95 disabled:opacity-50"
                  >
                    ➤
                  </button>
                </form>
              </>
            )}

            {/* TRACK ORDER TAB */}
            {tab === 'track' && (
              <div className="flex flex-1 flex-col overflow-y-auto bg-white dark:bg-stone-950">
                <div className="flex items-center justify-between border-b border-stone-200/80 bg-gradient-to-r from-amber-100/70 via-white to-white px-4 py-3 dark:border-stone-800 dark:from-stone-900 dark:via-stone-950 dark:to-stone-950">
                  <div>
                    <p className="text-xs font-bold text-stone-950 dark:text-white">{t('track')}</p>
                    <p className="text-[10px] text-stone-500">
                      {bn ? 'ফোন ও অর্ডার আইডি দিয়ে খুঁজুন' : 'Check with phone & order ref'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                    className="grid h-8 w-8 place-items-center rounded-full text-xs text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={lookup} className="flex flex-col gap-3 p-4">
                  <input
                    name="phone"
                    required
                    pattern="01[3-9][0-9]{8}"
                    placeholder={t('phone')}
                    className={inp}
                  />
                  <input
                    name="ref"
                    required
                    pattern="#?[A-Fa-f0-9]{6}"
                    placeholder={t('ref')}
                    className={inp}
                  />
                  <button
                    type="submit"
                    disabled={trackBusy}
                    className="min-h-10 rounded-xl bg-amber-500 py-2.5 text-xs font-bold uppercase tracking-wider text-stone-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50"
                  >
                    {trackBusy ? (bn ? 'খুঁজছে...' : 'Checking...') : t('check')}
                  </button>

                  {trackError && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                      {trackError}
                    </p>
                  )}

                  {trackData && statusMeta && (
                    <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs dark:border-stone-800 dark:bg-stone-900">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.tone}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="font-bold text-stone-900 dark:text-amber-300">
                          ৳{Number(trackData.total || 0).toLocaleString(bn ? 'bn-BD' : 'en-US')}
                        </span>
                      </div>
                      <p className="leading-relaxed text-stone-700 dark:text-stone-200">
                        {trackData.items.join(', ')}
                      </p>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* বটম নেভিগেশন বার (Home / Messages / Track) */}
            <nav
              aria-label="Assistant Navigation"
              className="grid grid-cols-3 border-t border-stone-200/90 bg-white py-1.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <button
                type="button"
                onClick={() => setTab('home')}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] transition ${
                  tab === 'home'
                    ? 'font-bold text-stone-950 dark:text-amber-400'
                    : 'font-medium text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill={tab === 'home' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
                  <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" strokeLinejoin="round" />
                </svg>
                <span>{bn ? 'হোম' : 'Home'}</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('chat')}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] transition ${
                  tab === 'chat'
                    ? 'font-bold text-stone-950 dark:text-amber-400'
                    : 'font-medium text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill={tab === 'chat' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8l-4 4V6a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
                </svg>
                <span>{bn ? 'মেসেজ' : 'Messages'}</span>
                {msgs.length > 1 && tab !== 'chat' && (
                  <span className="absolute right-7 top-1 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setTab('track')}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] transition ${
                  tab === 'track'
                    ? 'font-bold text-stone-950 dark:text-amber-400'
                    : 'font-medium text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M21 8.5 12 4 3 8.5m18 0v7L12 20l-9-4.5v-7m18 0-9 4.5m0 7v-7M3 8.5l9 4.5" strokeLinejoin="round" />
                </svg>
                <span>{bn ? 'ট্র্যাক' : 'Track'}</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ডান কোণায় ফ্লোটিং অ্যাকশন বাটন */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="fixed bottom-3 right-2.5 z-30 flex flex-col items-end gap-2 sm:bottom-5 sm:right-5 sm:gap-2.5"
      >
        {!open && (
          <motion.a
            whileTap={{ scale: 0.92 }}
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={bn ? 'WhatsApp-এ মেসেজ দিন' : 'Message on WhatsApp'}
            className="group relative flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-[#25D366]/25 ring-2 ring-white transition-all duration-300 dark:ring-stone-900 sm:h-11 sm:w-11"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5 fill-current" aria-hidden="true">
              <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.256.59 4.46 1.71 6.404L3.09 29.06l6.826-1.79a12.74 12.74 0 0 0 6.088 1.55h.006c7.058 0 12.798-5.74 12.798-12.8 0-3.42-1.332-6.636-3.75-9.054A12.716 12.716 0 0 0 16.004 3.2zm0 23.456h-.004a10.6 10.6 0 0 1-5.404-1.48l-.388-.23-4.05 1.062 1.08-3.948-.252-.402a10.583 10.583 0 0 1-1.626-5.658c0-5.862 4.77-10.632 10.638-10.632 2.84 0 5.51 1.106 7.518 3.116a10.563 10.563 0 0 1 3.114 7.52c0 5.864-4.77 10.652-10.626 10.652zm5.834-7.966c-.32-.16-1.892-.934-2.186-1.04-.292-.108-.506-.16-.72.16-.212.32-.824 1.04-1.01 1.254-.186.212-.372.24-.692.08-.32-.16-1.35-.498-2.572-1.588-.95-.848-1.592-1.894-1.778-2.214-.186-.32-.02-.492.14-.652.144-.144.32-.374.48-.56.16-.186.212-.32.32-.534.106-.212.054-.4-.026-.56-.08-.16-.72-1.734-.986-2.374-.26-.624-.524-.54-.72-.55l-.614-.01c-.212 0-.558.08-.85.4-.292.32-1.118 1.092-1.118 2.664s1.144 3.09 1.304 3.304c.16.212 2.252 3.438 5.456 4.822.762.33 1.358.526 1.822.674.766.244 1.462.21 2.012.128.614-.092 1.892-.774 2.158-1.52.266-.746.266-1.386.186-1.52-.08-.134-.292-.214-.612-.374z" />
            </svg>
          </motion.a>
        )}

        <motion.button
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={aiLabel}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow-xl shadow-amber-500/30 ring-2 ring-white transition-transform hover:scale-105 dark:ring-stone-900"
        >
          {open ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <span className="text-lg font-black">✦</span>
          )}
        </motion.button>
      </motion.div>
    </>
  );
}