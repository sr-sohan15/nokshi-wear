'use client';

import { FormEvent, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { User } from '@/lib/types';
import {
  ActivityEntry,
  AdminTab,
  CouponItem,
  ReviewItem,
  StoreSettings,
  btnGold,
  btnOutline,
  btnPrimary,
  inp,
} from './types';

interface OperationsTabProps {
  tab: Extract<AdminTab, 'coupons' | 'reviews' | 'settings' | 'security'>;
  adminUser: User;
  coupons: CouponItem[];
  reviews: ReviewItem[];
  storeSettings: StoreSettings;
  setStoreSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  activityLog: ActivityEntry[];
  reloadData: (silent?: boolean) => Promise<void>;
  onSignOut: () => void;
  logAction: (action: string, detail: string, level?: ActivityEntry['level']) => void;
  notify: (text: string, type?: 'info' | 'error') => void;
}

export default function OperationsTab({
  tab,
  adminUser,
  coupons,
  reviews,
  storeSettings,
  setStoreSettings,
  activityLog,
  reloadData,
  onSignOut,
  logAction,
  notify,
}: OperationsTabProps) {
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (reviewFilter === 'pending') return !r.ok;
      if (reviewFilter === 'approved') return r.ok;
      return true;
    });
  }, [reviews, reviewFilter]);

  async function saveStoreSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await api<StoreSettings>('/settings', {
        method: 'PUT',
        body: storeSettings,
      });
      setStoreSettings((prev) => ({ ...prev, ...updated }));
      try {
        localStorage.setItem('nokshi_store_settings_v1', JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      logAction(
        'STORE SETTINGS SAVED',
        `Dhaka ৳${updated.insideDhakaFee} · Outside ৳${updated.outsideDhakaFee}`
      );
      notify('স্টোর সেটিংস ডাটাবেজে লাইভ সেভ হয়েছে ✓');
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setSavingSettings(false);
    }
  }

  async function resetStoreSettings() {
    if (!confirm('সব স্টোর সেটিংস ডিফল্ট অবস্থায় রিসেট করতে চান?')) return;
    setSavingSettings(true);
    try {
      const resetDoc = await api<StoreSettings>('/settings/reset', { method: 'POST' });
      setStoreSettings((prev) => ({ ...prev, ...resetDoc }));
      logAction('SETTINGS RESET', 'Restored default store settings', 'warn');
      notify('ডিফল্ট স্টোর সেটিংস ফিরিয়ে আনা হয়েছে ✓');
    } catch (x) {
      notify((x as Error).message, 'error');
    } finally {
      setSavingSettings(false);
    }
  }

  // ১. কুপন ও প্রমোশন ক্যাম্পেইন ট্যাব
  if (tab === 'coupons') {
    return (
      <div className="grid gap-5 sm:gap-6">
        <section className="border border-stone-200 bg-white p-4 sm:p-6 dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-4">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em]">
              Create Promotional Campaign Code
            </h2>
            <p className="text-[11px] text-stone-400">
              শতাংশ বা ফ্ল্যাট ডিসকাউন্ট, সর্বোচ্চ ছাড়ের সীমা এবং মেয়াদ নির্ধারণ করুন
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const formEl = e.currentTarget;
              const f = Object.fromEntries(new FormData(formEl)) as Record<string, string>;
              const code = f.code.trim().toUpperCase();
              try {
                await api('/coupons', {
                  method: 'POST',
                  body: {
                    code,
                    type: f.type,
                    value: Number(f.value),
                    minOrder: Number(f.minOrder) || 0,
                    maxDiscount: Number(f.maxDiscount) || 0,
                    maxUses: Number(f.maxUses) || 0,
                    ...(f.expires ? { expires: new Date(f.expires).toISOString() } : {}),
                  },
                });
                formEl.reset();
                logAction('COUPON CREATED', `Launched promo code "${code}"`);
                notify(`নতুন কুপন "${code}" চালু হয়েছে ✓`);
                await reloadData(true);
              } catch (x) {
                notify((x as Error).message, 'error');
              }
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              name="code"
              required
              placeholder="কোড (যেমন EID20)"
              className={`${inp} uppercase`}
            />
            <select name="type" className={inp}>
              <option value="percent">শতাংশ ছাড় (%)</option>
              <option value="flat">ফ্ল্যাট ছাড় (৳)</option>
            </select>
            <input
              name="value"
              type="number"
              min={1}
              required
              placeholder="ছাড়ের পরিমাণ"
              className={inp}
            />
            <input
              name="minOrder"
              type="number"
              min={0}
              placeholder="ন্যূনতম অর্ডার (৳)"
              className={inp}
            />
            <input
              name="maxDiscount"
              type="number"
              min={0}
              placeholder="সর্বোচ্চ ছাড় ক্যাপ (৳ Optional)"
              className={inp}
            />
            <input
              name="maxUses"
              type="number"
              min={0}
              placeholder="সর্বোচ্চ ব্যবহার (0 = আনলিমিটেড)"
              className={inp}
            />
            <input
              name="expires"
              type="date"
              title="Expiry Date (Optional)"
              className={inp}
            />
            <button type="submit" className={btnPrimary}>
              + Launch Code
            </button>
          </form>
        </section>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c) => {
            const isActive = c.active !== false;
            const isExpired = Boolean(c.expires && new Date(c.expires) < new Date());
            return (
              <div
                key={c._id}
                className={`flex flex-col justify-between gap-4 border bg-white p-4 sm:p-5 dark:bg-stone-900 ${
                  isActive && !isExpired
                    ? 'border-stone-200 dark:border-stone-800'
                    : 'border-stone-300 opacity-70 dark:border-stone-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="bg-amber-500/15 px-2.5 py-1 font-mono text-sm font-black tracking-widest text-amber-600 dark:text-amber-400">
                      {c.code}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[9px] font-bold uppercase ${
                        isExpired
                          ? 'bg-red-600 text-white'
                          : isActive
                            ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-stone-500/20 text-stone-400'
                      }`}
                    >
                      {isExpired ? 'EXPIRED' : isActive ? 'ACTIVE' : 'PAUSED'}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs font-bold">
                    {c.type === 'percent' ? `${c.value}% OFF` : `৳${c.value} FLAT OFF`}
                    {c.maxDiscount ? ` (Max ৳${c.maxDiscount})` : ''}
                  </p>
                  <p className="mt-1 text-[11px] text-stone-400">
                    ন্যূনতম অর্ডার: ৳{c.minOrder || 0} · ব্যবহৃত: {c.uses}
                    {c.maxUses ? `/${c.maxUses}` : ''} বার
                  </p>
                  {c.expires && (
                    <p className="mt-0.5 text-[10px] text-stone-400">
                      মেয়াদ: {new Date(c.expires).toLocaleDateString('bn-BD')}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api(`/coupons/${c._id}/toggle`, { method: 'PATCH' });
                        logAction('COUPON TOGGLED', `${c.code} → ${!isActive ? 'ACTIVE' : 'PAUSED'}`);
                        notify(isActive ? 'কুপন সাময়িকভাবে বন্ধ করা হয়েছে' : 'কুপন আবার চালু হয়েছে ✓');
                        await reloadData(true);
                      } catch (x) {
                        notify((x as Error).message, 'error');
                      }
                    }}
                    className="min-h-[36px] border border-stone-300 px-2 py-1 text-[10px] font-bold uppercase hover:border-amber-500 dark:border-stone-700"
                  >
                    {isActive ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`"${c.code}" কুপনটি স্থায়ীভাবে মুছে ফেলতে চান?`)) return;
                      try {
                        await api(`/coupons/${c._id}`, { method: 'DELETE' });
                        logAction('COUPON REVOKED', `Deleted "${c.code}"`, 'warn');
                        notify('কুপন মুছে ফেলা হয়েছে');
                        await reloadData(true);
                      } catch (x) {
                        notify((x as Error).message, 'error');
                      }
                    }}
                    className="min-h-[36px] border border-red-500/40 px-2 py-1 text-[10px] font-bold uppercase text-red-500 hover:bg-red-600 hover:text-white"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ২. কাস্টমার রিভিউ মডারেশন ও রিপ্লাই ট্যাব
  if (tab === 'reviews') {
    return (
      <div className="grid gap-4">
        <div className="flex flex-col justify-between gap-3 border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900 sm:flex-row sm:items-center">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em]">
            Review Moderation ({filteredReviews.length})
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:flex">
            {(['all', 'pending', 'approved'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setReviewFilter(f)}
                className={`min-h-[38px] px-3 py-1.5 text-[11px] font-bold uppercase ${
                  reviewFilter === f
                    ? 'bg-amber-500 text-stone-950'
                    : 'border border-stone-300 text-stone-500 dark:border-stone-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3">
          {filteredReviews.map((r) => {
            const replyText = replyDrafts[r._id] ?? r.adminReply ?? '';
            return (
              <div
                key={r._id}
                className="grid gap-3 border border-stone-200 bg-white p-4 text-xs sm:p-5 dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                      <strong>{r.uname}</strong>
                      {r.productName && (
                        <span className="bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                          {r.productName}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-[9px] font-bold uppercase ${
                          r.ok
                            ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {r.ok ? 'Published' : 'Pending'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-stone-600 dark:text-stone-300">{r.body}</p>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    {!r.ok && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api(`/reviews/admin/${r._id}`, {
                              method: 'PATCH',
                              body: { ok: true, adminReply: replyText.trim() },
                            });
                            logAction('REVIEW APPROVED', `Approved review by ${r.uname}`);
                            notify('রিভিউ প্রকাশিত হয়েছে ✓');
                            await reloadData(true);
                          } catch (x) {
                            notify((x as Error).message, 'error');
                          }
                        }}
                        className={btnGold}
                      >
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api(`/reviews/admin/${r._id}`, { method: 'DELETE' });
                          logAction('REVIEW DELETED', `Deleted review by ${r.uname}`, 'warn');
                          notify('রিভিউ মুছে ফেলা হয়েছে');
                          await reloadData(true);
                        } catch (x) {
                          notify((x as Error).message, 'error');
                        }
                      }}
                      className="min-h-[40px] border border-red-500/40 px-3 py-2 text-[11px] font-bold uppercase text-red-500 hover:bg-red-600 hover:text-white"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* অফিশিয়াল স্টোর রিপ্লাই বক্স */}
                <div className="flex flex-col gap-2 border-t border-stone-100 pt-3 sm:flex-row dark:border-stone-800">
                  <input
                    value={replyText}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [r._id]: e.target.value }))
                    }
                    placeholder="কাস্টমারের রিভিউতে অফিশিয়াল উত্তর লিখুন..."
                    className={`${inp} h-9 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api(`/reviews/admin/${r._id}`, {
                          method: 'PATCH',
                          body: { ok: true, adminReply: replyText.trim() },
                        });
                        logAction('REVIEW REPLIED', `Replied to ${r.uname}`);
                        notify('অফিশিয়াল উত্তর সেভ হয়েছে ✓');
                        await reloadData(true);
                      } catch (x) {
                        notify((x as Error).message, 'error');
                      }
                    }}
                    className={`${btnOutline} h-9 shrink-0`}
                  >
                    Save Reply
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ৩. লাইভ স্টোর কনফিগারেশন ট্যাব (MongoDB Settings সিঙ্ক)
  if (tab === 'settings') {
    return (
      <form
        onSubmit={saveStoreSettings}
        className="grid gap-5 border border-stone-200 bg-white p-4 sm:gap-6 sm:p-6 dark:border-stone-800 dark:bg-stone-900"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-stone-200 pb-3 sm:flex-row sm:items-center dark:border-stone-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-500">
              LIVE CLOUD STOREFRONT CONFIG
            </span>
            <h2 className="text-base font-bold">
              ব্র্যান্ড, ডেলিভারি চার্জ, পেমেন্ট নম্বর ও ঘোষণা ব্যানার সেটিংস
            </h2>
          </div>
          <button
            type="button"
            disabled={savingSettings}
            onClick={resetStoreSettings}
            className={btnOutline}
          >
            ↺ Reset Defaults
          </button>
        </div>

        {/* ব্র্যান্ড ও ডেলিভারি */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Brand Name
            </label>
            <input
              value={storeSettings.brandName || 'NOKSHI WEAR'}
              onChange={(e) => setStoreSettings((s) => ({ ...s, brandName: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Inside Dhaka Delivery (৳)
            </label>
            <input
              type="number"
              min={0}
              value={storeSettings.insideDhakaFee}
              onChange={(e) =>
                setStoreSettings((s) => ({ ...s, insideDhakaFee: Number(e.target.value) }))
              }
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Outside Dhaka Delivery (৳)
            </label>
            <input
              type="number"
              min={0}
              value={storeSettings.outsideDhakaFee}
              onChange={(e) =>
                setStoreSettings((s) => ({ ...s, outsideDhakaFee: Number(e.target.value) }))
              }
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Free Delivery Above (৳)
            </label>
            <input
              type="number"
              min={0}
              value={storeSettings.freeDeliveryAbove}
              onChange={(e) =>
                setStoreSettings((s) => ({ ...s, freeDeliveryAbove: Number(e.target.value) }))
              }
              className={inp}
            />
          </div>
        </div>

        {/* পেমেন্ট ও কন্ট্যাক্ট */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              bKash Number
            </label>
            <input
              value={storeSettings.bkashNumber}
              onChange={(e) => setStoreSettings((s) => ({ ...s, bkashNumber: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Nagad Number
            </label>
            <input
              value={storeSettings.nagadNumber}
              onChange={(e) => setStoreSettings((s) => ({ ...s, nagadNumber: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Support Phone
            </label>
            <input
              value={storeSettings.supportPhone}
              onChange={(e) => setStoreSettings((s) => ({ ...s, supportPhone: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              WhatsApp Number
            </label>
            <input
              value={storeSettings.whatsappNumber || storeSettings.supportPhone}
              onChange={(e) => setStoreSettings((s) => ({ ...s, whatsappNumber: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Official Email
            </label>
            <input
              value={storeSettings.supportEmail}
              onChange={(e) => setStoreSettings((s) => ({ ...s, supportEmail: e.target.value }))}
              className={inp}
            />
          </div>
        </div>

        {/* ঠিকানা ও এক্সচেঞ্জ */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Showroom / Office Address (বাংলা)
            </label>
            <input
              value={storeSettings.addressBn || ''}
              onChange={(e) => setStoreSettings((s) => ({ ...s, addressBn: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Showroom / Office Address (English)
            </label>
            <input
              value={storeSettings.addressEn || ''}
              onChange={(e) => setStoreSettings((s) => ({ ...s, addressEn: e.target.value }))}
              className={inp}
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
              Easy Exchange Window (Days)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={storeSettings.exchangeDays ?? 7}
              onChange={(e) =>
                setStoreSettings((s) => ({ ...s, exchangeDays: Number(e.target.value) || 7 }))
              }
              className={inp}
            />
          </div>
        </div>

        {/* অ্যানাউন্সমেন্ট ব্যানার */}
        <div className="grid gap-3 border-t border-stone-200 pt-4 dark:border-stone-800">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={storeSettings.bannerActive}
              onChange={(e) =>
                setStoreSettings((s) => ({ ...s, bannerActive: e.target.checked }))
              }
              className="h-4 w-4 accent-amber-500"
            />
            <span>Show Top Campaign Banner</span>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
                Banner Text (English)
              </label>
              <input
                value={storeSettings.bannerText}
                onChange={(e) => setStoreSettings((s) => ({ ...s, bannerText: e.target.value }))}
                className={inp}
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-stone-400">
                Banner Text (বাংলা)
              </label>
              <input
                value={storeSettings.bannerTextBn || ''}
                onChange={(e) => setStoreSettings((s) => ({ ...s, bannerTextBn: e.target.value }))}
                className={inp}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={savingSettings} className={btnPrimary}>
            {savingSettings ? 'Saving to Cloud...' : 'Save Store Configuration'}
          </button>
        </div>
      </form>
    );
  }

  // ৪. সিকিউরিটি ও লাইভ অডিট ট্রেইল ট্যাব
  return (
    <div className="grid gap-5">
      <div className="border border-stone-200 bg-white p-4 sm:p-6 dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em]">
              Live Executive Audit Trail ({activityLog.length})
            </h3>
            <p className="text-[11px] text-stone-400">
              বর্তমান অ্যাডমিন সেশন: {adminUser.name} ({adminUser.email})
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-[11px] font-bold uppercase text-red-500 hover:bg-red-600 hover:text-white"
          >
            Terminate Session
          </button>
        </div>
        <div className="grid gap-2">
          {activityLog.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col justify-between gap-1 border border-stone-100 bg-stone-50 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center dark:border-stone-800 dark:bg-stone-950"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] text-stone-400">{entry.time}</span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                    entry.level === 'warn'
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'bg-emerald-500/15 text-emerald-500'
                  }`}
                >
                  {entry.action}
                </span>
                <span>{entry.detail}</span>
              </div>
              <span className="font-mono text-[10px] text-stone-500">{adminUser.email}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}