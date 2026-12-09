export type Msg = { role: 'user' | 'assistant'; content: string };

export type WidgetSettings = {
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

export type TrackResult = {
  status: string;
  items: string[];
  total: number;
} | null;

export const SL_BN: Record<string, { label: string; tone: string }> = {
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

export const SL_EN: Record<string, { label: string; tone: string }> = {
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

export const WIDGET_INPUT_CLASS =
  'min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 outline-none transition focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 sm:min-h-11 sm:px-3.5 sm:py-2.5 sm:text-sm';

export const DEFAULT_WHATSAPP_NUMBER = '8801724247815';
export const WIDGET_STORAGE_KEY = 'nokshi_ai_widget_v3';