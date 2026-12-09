import { env } from './config';
import { Cart, Order, Product, Settings, User } from './models';
import { ask } from './claude';
import { send } from './notify';

const DEFAULT_BRAND = 'NOKSHI WEAR';
const DEFAULT_ADMIN_EMAIL = 'sr.sohan7815@gmail.com';
const DEFAULT_SUPPORT_PHONE = '01724247815';

type LiveStoreMeta = {
  brandName: string;
  adminEmail: string;
  supportPhone: string;
  clientUrl: string;
  freeDeliveryAbove: number;
};

async function getLiveStoreMeta(): Promise<LiveStoreMeta> {
  try {
    const s = await Settings.findOne({ key: 'default' }).lean();
    return {
      brandName: (s?.brandName || DEFAULT_BRAND).trim(),
      adminEmail: (env.ADMIN_EMAIL || s?.supportEmail || DEFAULT_ADMIN_EMAIL).trim(),
      supportPhone: (s?.supportPhone || s?.whatsappNumber || DEFAULT_SUPPORT_PHONE).trim(),
      clientUrl: (env.CLIENT_URL || s?.siteUrl || 'http://localhost:3000').replace(/\/$/, ''),
      freeDeliveryAbove: Number(s?.freeDeliveryAbove ?? 3000),
    };
  } catch {
    return {
      brandName: DEFAULT_BRAND,
      adminEmail: (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim(),
      supportPhone: DEFAULT_SUPPORT_PHONE,
      clientUrl: (env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, ''),
      freeDeliveryAbove: 3000,
    };
  }
}

export async function dailyReport(): Promise<string> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [orders, pendingCount, confirmedCount, lowStockProducts, meta] = await Promise.all([
    Order.find({ createdAt: { $gte: since } }).lean(),
    Order.countDocuments({ status: 'pending' }),
    Order.countDocuments({ status: 'confirmed' }),
    Product.find({ stock: { $lte: 3 }, isActive: { $ne: false } })
      .select('nameBn name stock')
      .sort({ stock: 1 })
      .limit(10)
      .lean(),
    getLiveStoreMeta(),
  ]);

  const liveOrders = orders.filter((o) => o.status !== 'cancelled');
  const cancelledCount = orders.length - liveOrders.length;

  const soldMap: Record<string, number> = {};
  for (const o of liveOrders) {
    for (const item of o.items || []) {
      const title = item.nameBn || item.name || 'অজানা পণ্য';
      soldMap[title] = (soldMap[title] ?? 0) + (item.qty ?? 0);
    }
  }

  const topProducts = Object.entries(soldMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const revenue24h = liveOrders.reduce((sum, o) => sum + (o.total ?? 0), 0);
  const riskyCount = orders.filter((o) => (o.risk?.score ?? 0) >= 50).length;

  const summaryPayload = {
    store: meta.brandName,
    orders24h: orders.length,
    liveOrders24h: liveOrders.length,
    cancelled24h: cancelledCount,
    revenue24h,
    pendingTotal: pendingCount,
    confirmedTotal: confirmedCount,
    riskyOrders24h: riskyCount,
    topSelling: topProducts,
    lowStock: lowStockProducts.map((p) => `${p.nameBn || p.name} (${p.stock})`),
  };

  const aiSummary = await ask(
    `You write a concise, practical daily business report in natural Bangla for the owner of "${meta.brandName}", a Bangladeshi clothing brand. Include key sales numbers, restock alerts, and 1-2 actionable tips. Plain text only, no markdown asterisks, under 130 words.`,
    JSON.stringify(summaryPayload),
    420
  ).catch(() => null);

  if (aiSummary && aiSummary.trim()) {
    return aiSummary.trim();
  }

  return [
    `${meta.brandName} — দৈনিক রিপোর্ট (গত ২৪ ঘণ্টা)`,
    `মোট অর্ডার: ${orders.length}টি (সফল: ${liveOrders.length}, বাতিল: ${cancelledCount})`,
    `মোট বিক্রি: ৳${revenue24h.toLocaleString()}`,
    `অপেক্ষমাণ (Pending): ${pendingCount}টি | কনফার্মড: ${confirmedCount}টি`,
    `ঝুঁকিপূর্ণ অর্ডার: ${riskyCount}টি`,
    `সেরা বিক্রিত: ${topProducts.map(([n, q]) => `${n} (${q}টি)`).join(', ') || '—'}`,
    `কম স্টক (≤৩): ${summaryPayload.lowStock.join(', ') || 'সব পর্যাপ্ত আছে'}`,
  ].join('\n');
}

async function remindCarts(): Promise<void> {
  if (!env.SMTP_HOST) return;

  const now = Date.now();
  const carts = await Cart.find({
    remindedAt: null,
    'items.0': { $exists: true },
    updatedAt: {
      $gte: new Date(now - 48 * 36e5),
      $lte: new Date(now - 2 * 36e5),
    },
  }).limit(50);

  if (!carts.length) return;

  const meta = await getLiveStoreMeta();

  // বাল্ক ইউজার ও প্রোডাক্ট ফেচ (N+1 কুয়েরি এড়াতে)
  const userIds = carts.map((c) => c.user);
  const productIds = carts.flatMap((c) => c.items.map((i) => i.product).filter(Boolean));

  const [users, products] = await Promise.all([
    User.find({ _id: { $in: userIds } }).select('name email').lean(),
    Product.find({ _id: { $in: productIds } }).select('nameBn name price').lean(),
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  for (const cart of carts) {
    const user = userMap.get(String(cart.user));
    if (!user?.email) {
      cart.remindedAt = new Date();
      await cart.save();
      continue;
    }

    const matchedItems = cart.items
      .map((item) => {
        const prod = productMap.get(String(item.product));
        if (!prod) return null;
        return {
          title: prod.nameBn || prod.name,
          size: item.size,
          qty: item.qty || 1,
          price: prod.price || 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (!matchedItems.length) {
      cart.remindedAt = new Date();
      await cart.save();
      continue;
    }

    const itemNames = matchedItems
      .map((i) => `${i.title}${i.size ? ` (${i.size})` : ''} ×${i.qty}`)
      .join(', ');
    const estTotal = matchedItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const cartUrl = `${meta.clientUrl}/cart`;

    const textBody = [
      `প্রিয় ${user.name},`,
      `আপনার ${meta.brandName} শপিং ব্যাগে পছন্দের পোশাকগুলো অপেক্ষা করছে: ${itemNames}।`,
      `মোট মূল্য: ৳${estTotal.toLocaleString()} (৳${meta.freeDeliveryAbove.toLocaleString()}+ অর্ডারে ফ্রি ডেলিভারি)।`,
      `অর্ডার সম্পন্ন করতে ভিজিট করুন: ${cartUrl}`,
      `সহায়তায়: ${meta.supportPhone}`,
    ].join('\n');

    const htmlBody = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;border:1px solid #e7e5e4;background:#ffffff;color:#1c1917;">
        <div style="background:#0c0a09;padding:18px 22px;text-align:center;border-bottom:2px solid #d97706;">
          <span style="font-size:11px;font-weight:700;letter-spacing:0.26em;color:#fbbf24;">${meta.brandName}</span>
          <h2 style="margin:6px 0 0;font-size:17px;color:#ffffff;">আপনার ব্যাগে পোশাক অপেক্ষা করছে 🛍️</h2>
        </div>
        <div style="padding:20px 22px;font-size:14px;line-height:1.6;">
          <p style="margin:0 0 10px;">প্রিয় <strong>${user.name}</strong>,</p>
          <p style="margin:0 0 12px;color:#44403c;">আপনার পছন্দের পোশাকগুলো স্টক শেষ হওয়ার আগেই অর্ডারটি সম্পন্ন করে ফেলুন:</p>
          <div style="background:#fafaf9;border:1px solid #e7e5e4;padding:12px 14px;font-size:13px;">
            <strong>নির্বাচিত পণ্য:</strong> ${itemNames}<br/>
            <strong>আনুমানিক মূল্য:</strong> ৳${estTotal.toLocaleString()}
          </div>
          <div style="margin-top:18px;text-align:center;">
            <a href="${cartUrl}" style="display:inline-block;background:#0c0a09;color:#fbbf24;text-decoration:none;padding:12px 24px;font-size:12px;font-weight:700;letter-spacing:0.16em;">
              অর্ডার সম্পন্ন করুন →
            </a>
          </div>
          <p style="margin:18px 0 0;font-size:12px;color:#78716c;text-align:center;">
            যেকোনো প্রয়োজনে কল বা WhatsApp করুন: <strong>${meta.supportPhone}</strong>
          </p>
        </div>
      </div>
    `;

    await send(
      user.email,
      `${meta.brandName} — আপনার ব্যাগে পোশাক অপেক্ষা করছে 🛍️`,
      textBody,
      htmlBody
    ).catch(() => false);

    cart.remindedAt = new Date();
    await cart.save();
  }
}

export function startJobs(): void {
  let lastReportDay = '';
  let isRunning = false;

  const runTick = async () => {
    if (isRunning) return;
    isRunning = true;

    try {
      // ঢাকা সময় (UTC+6)
      const dhakaNow = new Date(Date.now() + 6 * 36e5);
      const todayKey = dhakaNow.toISOString().slice(0, 10);
      const reportHour = Number(env.REPORT_HOUR ?? 22);

      if (dhakaNow.getUTCHours() === reportHour && todayKey !== lastReportDay) {
        lastReportDay = todayKey;
        const meta = await getLiveStoreMeta();
        if (meta.adminEmail) {
          const reportText = await dailyReport();
          await send(
            meta.adminEmail,
            `${meta.brandName} — দৈনিক বিজনেস রিপোর্ট (${todayKey})`,
            reportText
          );
        }
      }

      await remindCarts();
    } catch (e) {
      console.error('[Jobs Error]:', (e as Error).message);
    } finally {
      isRunning = false;
    }
  };

  // সার্ভার চালুর ১৫ সেকেন্ড পর প্রথমবার চেক করবে, এরপর প্রতি ১০ মিনিটে চলবে
  setTimeout(runTick, 15_000);
  setInterval(runTick, 10 * 60_000);
}