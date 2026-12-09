import nodemailer from 'nodemailer';
import { env } from './config';

const DEFAULT_BRAND = 'NOKSHI WEAR';
const DEFAULT_ADMIN_EMAIL = 'sr.sohan7815@gmail.com';
const DEFAULT_SUPPORT_PHONE = '01724247815';

const mail = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT || 587),
      secure: Number(env.SMTP_PORT) === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    })
  : null;

export type OrderItemSummary = {
  name: string;
  nameBn?: string;
  size?: string;
  qty: number;
  price?: number;
};

export type OrderNotifyPayload = {
  id: string;
  total: number;
  delivery?: number;
  discount?: number;
  pay: string;
  trx?: string;
  name: string;
  phone: string;
  address: string;
  zone?: string;
  email?: string;
  items?: OrderItemSummary[];
  brandName?: string;
  supportPhone?: string;
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  return digits;
}

function formatPaymentLabel(pay: string): string {
  const key = pay.toLowerCase();
  if (key === 'cod') return 'Cash on Delivery (COD)';
  if (key === 'bkash') return 'bKash';
  if (key === 'nagad') return 'Nagad';
  return pay.toUpperCase();
}

function buildOrderHtml(o: OrderNotifyPayload, isAdmin: boolean): string {
  const brand = escapeHtml((o.brandName || DEFAULT_BRAND).trim().toUpperCase());
  const supportPhone = escapeHtml((o.supportPhone || DEFAULT_SUPPORT_PHONE).trim());
  const shortId = escapeHtml(o.id.slice(-6).toUpperCase());
  const payLabel = escapeHtml(formatPaymentLabel(o.pay));

  const itemsHtml =
    o.items && o.items.length > 0
      ? `
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid #e7e5e4;text-align:left;color:#78716c;">
              <th style="padding:8px 0;">পণ্য (Item)</th>
              <th style="padding:8px 0;text-align:center;">পরিমাণ</th>
              <th style="padding:8px 0;text-align:right;">মূল্য</th>
            </tr>
          </thead>
          <tbody>
            ${o.items
              .map((item) => {
                const title = escapeHtml(item.nameBn ? `${item.nameBn} (${item.name})` : item.name);
                const sizeTag = item.size ? ` · সাইজ: ${escapeHtml(item.size)}` : '';
                const lineTotal =
                  typeof item.price === 'number' ? `৳${(item.price * item.qty).toLocaleString()}` : '—';
                return `
                  <tr style="border-bottom:1px solid #f5f5f4;">
                    <td style="padding:8px 0;color:#1c1917;">${title}${sizeTag}</td>
                    <td style="padding:8px 0;text-align:center;color:#44403c;">×${item.qty}</td>
                    <td style="padding:8px 0;text-align:right;font-weight:600;color:#1c1917;">${lineTotal}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      `
      : '';

  return `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e7e5e4;background:#ffffff;color:#1c1917;">
      <div style="background:#0c0a09;padding:20px 24px;text-align:center;border-bottom:2px solid #d97706;">
        <div style="font-size:11px;letter-spacing:0.28em;color:#fbbf24;font-weight:700;">${brand}</div>
        <h2 style="margin:6px 0 0;font-size:18px;color:#ffffff;font-weight:700;">
          ${isAdmin ? `নতুন অর্ডার এসেছে #${shortId}` : `আপনার অর্ডার গৃহীত হয়েছে #${shortId}`}
        </h2>
      </div>

      <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 12px;">
          ${
            isAdmin
              ? `কাস্টমার <strong>${escapeHtml(o.name)}</strong> একটি নতুন অর্ডার প্লেস করেছেন।`
              : `প্রিয় <strong>${escapeHtml(o.name)}</strong>, নকশি-তে অর্ডার করার জন্য আন্তরিক ধন্যবাদ! আমরা শীঘ্রই আপনার পার্সেল প্রস্তুত শুরু করছি।`
          }
        </p>

        ${itemsHtml}

        <div style="background:#fafaf9;border:1px solid #e7e5e4;padding:14px 16px;font-size:13px;">
          <div><strong>অর্ডার নম্বর:</strong> #${shortId}</div>
          <div><strong>পেমেন্ট মাধ্যম:</strong> ${payLabel}${o.trx ? ` (TrxID: ${escapeHtml(o.trx)})` : ''}</div>
          ${typeof o.delivery === 'number' ? `<div><strong>ডেলিভারি চার্জ:</strong> ${o.delivery === 0 ? 'ফ্রি' : `৳${o.delivery}`}</div>` : ''}
          ${typeof o.discount === 'number' && o.discount > 0 ? `<div><strong>কুপন ছাড়:</strong> -৳${o.discount}</div>` : ''}
          <div style="margin-top:6px;font-size:15px;color:#b45309;"><strong>সর্বমোট: ৳${o.total.toLocaleString()}</strong></div>
        </div>

        <div style="margin-top:14px;font-size:13px;color:#44403c;">
          <div><strong>গ্রাহকের নাম:</strong> ${escapeHtml(o.name)}</div>
          <div><strong>মোবাইল:</strong> ${escapeHtml(o.phone)}</div>
          <div><strong>ডেলিভারি ঠিকানা:</strong> ${escapeHtml(o.address)}</div>
        </div>

        <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c;">
          যেকোনো প্রয়োজনে কল বা WhatsApp করুন: <strong>${supportPhone}</strong>
        </p>
      </div>
    </div>
  `;
}

async function sendSms(phone: string, message: string): Promise<void> {
  if (!env.SMS_API_URL || !phone) return;
  const normalizedPhone = normalizeBdPhone(phone);

  await fetch(env.SMS_API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.SMS_API_KEY ?? ''}`,
    },
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify({
      to: normalizedPhone,
      phone: normalizedPhone,
      message,
    }),
  });
}

export async function notifyOrder(o: OrderNotifyPayload): Promise<void> {
  try {
    const brand = (o.brandName || DEFAULT_BRAND).trim();
    const supportPhone = (o.supportPhone || DEFAULT_SUPPORT_PHONE).trim();
    const shortId = o.id.slice(-6).toUpperCase();
    const adminRecipient = (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim();
    const fromHeader = env.SMTP_USER ? `"${brand}" <${env.SMTP_USER}>` : undefined;

    const smsMsg = `${brand}: অর্ডার #${shortId} গৃহীত হয়েছে। মোট ৳${o.total} (${o.pay.toUpperCase()})। সহায়তা: ${supportPhone}`;

    const itemsText =
      o.items && o.items.length > 0
        ? `\nপণ্যসমূহ:\n${o.items
            .map((i) => `- ${i.nameBn || i.name}${i.size ? ` (${i.size})` : ''} × ${i.qty}`)
            .join('\n')}`
        : '';

    const plainBody = `${smsMsg}${itemsText}\nনাম: ${o.name}\nফোন: ${o.phone}\nঠিকানা: ${o.address}`;

    const tasks: Promise<unknown>[] = [];

    // ১. কাস্টমার ইমেইল (যদি ইমেইল দিয়ে থাকে)
    if (mail && fromHeader && o.email?.trim()) {
      tasks.push(
        mail.sendMail({
          from: fromHeader,
          to: o.email.trim(),
          subject: `${brand} — অর্ডার কনফার্মেশন #${shortId}`,
          text: plainBody,
          html: buildOrderHtml(o, false),
        })
      );
    }

    // ২. অ্যাডমিন অ্যালার্ট ইমেইল
    if (mail && fromHeader && adminRecipient) {
      tasks.push(
        mail.sendMail({
          from: fromHeader,
          to: adminRecipient,
          replyTo: o.email?.trim() || undefined,
          subject: `[নতুন অর্ডার #${shortId}] ৳${o.total} — ${o.name}`,
          text: plainBody,
          html: buildOrderHtml(o, true),
        })
      );
    }

    // ৩. কাস্টমার SMS নোটিফিকেশন
    if (env.SMS_API_URL && o.phone?.trim()) {
      tasks.push(sendSms(o.phone.trim(), smsMsg));
    }

    const results = await Promise.allSettled(tasks);
    for (const r of results) {
      if (r.status === 'rejected') {
        console.error('notify channel failed:', r.reason);
      }
    }
  } catch (e) {
    console.error('notifyOrder error:', (e as Error).message);
  }
}

// অ্যাডমিন অর্ডার স্ট্যাটাস আপডেট করলে কাস্টমারকে অটোমেটিক নোটিফাই করার জন্য
export async function notifyOrderStatus(params: {
  id: string;
  status: string;
  name: string;
  phone: string;
  email?: string;
  brandName?: string;
  supportPhone?: string;
}): Promise<void> {
  try {
    const brand = (params.brandName || DEFAULT_BRAND).trim();
    const supportPhone = (params.supportPhone || DEFAULT_SUPPORT_PHONE).trim();
    const shortId = params.id.slice(-6).toUpperCase();
    const statusKey = params.status.toLowerCase();

    const statusLabels: Record<string, string> = {
      confirmed: 'কনফার্ম করা হয়েছে',
      shipped: 'কুরিয়ারে পাঠানো হয়েছে',
      delivered: 'সফলভাবে ডেলিভারি সম্পন্ন হয়েছে',
      cancelled: 'বাতিল করা হয়েছে',
    };

    const statusBn = statusLabels[statusKey] || params.status;
    const msg = `${brand}: প্রিয় ${params.name}, আপনার অর্ডার #${shortId} এখন "${statusBn}"। প্রয়োজনে: ${supportPhone}`;

    const tasks: Promise<unknown>[] = [];

    if (mail && env.SMTP_USER && params.email?.trim()) {
      tasks.push(
        mail.sendMail({
          from: `"${brand}" <${env.SMTP_USER}>`,
          to: params.email.trim(),
          subject: `${brand} — অর্ডার #${shortId} আপডেট (${statusBn})`,
          text: msg,
        })
      );
    }

    if (env.SMS_API_URL && params.phone?.trim()) {
      tasks.push(sendSms(params.phone.trim(), msg));
    }

    await Promise.allSettled(tasks);
  } catch (e) {
    console.error('notifyOrderStatus error:', (e as Error).message);
  }
}

export async function send(
  to: string,
  subject: string,
  text: string,
  html?: string
): Promise<boolean> {
  if (!mail || !env.SMTP_USER) return false;
  try {
    await mail.sendMail({
      from: `"${DEFAULT_BRAND}" <${env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
    return true;
  } catch (e) {
    console.error('mail send error:', (e as Error).message);
    return false;
  }
}