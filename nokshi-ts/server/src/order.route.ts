import { Router } from 'express';
import { z } from 'zod';
import { env } from './config';
import { Cart, Coupon, Order, Product, Settings, User } from './models';
import { discountFor } from './coupon.route';
import { notifyOrder, notifyOrderStatus } from './notify';
import { admin, auth, optionalAuth, validate, wrap } from './middleware';

const r = Router();
const oid = z.string().regex(/^[a-f\d]{24}$/i, 'অবৈধ আইডি');

const DEFAULT_BRAND = 'NOKSHI WEAR';
const DEFAULT_PHONE = '01724247815';
const DEFAULT_EMAIL = 'sr.sohan7815@gmail.com';

async function getLiveSettings() {
  let doc = await Settings.findOne({ key: 'default' }).lean();
  if (!doc) {
    doc = (
      await Settings.create({
        key: 'default',
        brandName: env.BRAND_NAME || DEFAULT_BRAND,
        bkashNumber: env.BKASH_NO || DEFAULT_PHONE,
        nagadNumber: env.NAGAD_NO || DEFAULT_PHONE,
        supportPhone: env.SUPPORT_PHONE || DEFAULT_PHONE,
        whatsappNumber: env.SUPPORT_PHONE || DEFAULT_PHONE,
        supportEmail: env.ADMIN_EMAIL || DEFAULT_EMAIL,
        insideDhakaFee: env.DELIVERY_DHAKA ?? 80,
        outsideDhakaFee: env.DELIVERY_OUTSIDE ?? 130,
        freeDeliveryAbove: env.FREE_ABOVE ?? 3000,
        exchangeDays: 7,
      })
    ).toObject();
  }
  return doc;
}

function isSafeImage(url?: string): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.includes('res.cloudinary.com/demo/')) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  );
}

function pickOrderImage(
  dbImg?: string,
  dbImages?: string[],
  clientImg?: string
): string | undefined {
  const candidates = [dbImg, ...(Array.isArray(dbImages) ? dbImages : []), clientImg];
  for (const u of candidates) {
    if (isSafeImage(u)) return u.trim();
  }
  return undefined;
}

async function restoreOrderStock(
  items: Array<{ product?: unknown; id?: string; qty: number; size?: string }>
) {
  for (const it of items) {
    const productId = it.id || (it.product ? String(it.product) : '');
    if (!productId || !it.qty) continue;
    await Product.updateOne(
      it.size ? { _id: productId, 'sizes.s': it.size } : { _id: productId },
      {
        $inc: it.size
          ? { 'sizes.$.stock': it.qty, stock: it.qty, soldCount: -it.qty }
          : { stock: it.qty, soldCount: -it.qty },
      }
    );
  }
}

async function deductOrderStock(
  items: Array<{ product?: unknown; id?: string; qty: number; size?: string }>
): Promise<{ ok: boolean; deducted: Array<{ id: string; qty: number; size?: string }> }> {
  const deducted: Array<{ id: string; qty: number; size?: string }> = [];

  for (const it of items) {
    const productId = it.id || (it.product ? String(it.product) : '');
    if (!productId || !it.qty) continue;

    const updated = it.size
      ? await Product.findOneAndUpdate(
          { _id: productId, sizes: { $elemMatch: { s: it.size, stock: { $gte: it.qty } } } },
          { $inc: { 'sizes.$.stock': -it.qty, stock: -it.qty, soldCount: it.qty } },
          { new: true }
        )
      : await Product.findOneAndUpdate(
          { _id: productId, 'sizes.0': { $exists: false }, stock: { $gte: it.qty } },
          { $inc: { stock: -it.qty, soldCount: it.qty } },
          { new: true }
        );

    if (!updated) {
      await restoreOrderStock(deducted);
      return { ok: false, deducted: [] };
    }
    deducted.push({ id: productId, qty: it.qty, size: it.size });
  }

  return { ok: true, deducted };
}

const schema = z
  .object({
    items: z
      .array(
        z.object({
          id: oid,
          qty: z.number().int().min(1).max(10),
          size: z.string().max(16).optional(),
          img: z.string().max(1000).optional(),
        })
      )
      .min(1)
      .max(20),
    name: z.string().trim().min(1).max(60),
    phone: z.string().regex(/^01[3-9]\d{8}$/, 'সঠিক মোবাইল নম্বর দিন'),
    address: z.string().trim().min(5).max(300),
    email: z.string().email().optional(),
    zone: z.enum(['dhaka', 'outside']).default('outside'),
    note: z.string().trim().max(200).optional(),
    coupon: z.string().max(30).optional(),
    pay: z.enum(['cod', 'bkash', 'nagad']).default('cod'),
    trx: z.string().regex(/^[A-Za-z0-9]{8,12}$/, 'সঠিক TrxID দিন').optional(),
  })
  .refine((d) => d.pay === 'cod' || !!d.trx, {
    message: 'TrxID দিন',
    path: ['trx'],
  });

const trackSchema = z.object({
  phone: z.string().regex(/^01[3-9]\d{8}$/, 'সঠিক মোবাইল নম্বর দিন'),
  ref: z.string().trim().regex(/^[a-f\d]{6,24}$/i, 'সঠিক অর্ডার নম্বর দিন'),
});

// ১. লাইভ চেকআউট ও স্টোর কনফিগ
r.get(
  '/config',
  wrap(async (_q, res) => {
    const s = await getLiveSettings();
    res.json({
      brandName: s.brandName || DEFAULT_BRAND,
      bkash: s.bkashNumber || env.BKASH_NO || DEFAULT_PHONE,
      nagad: s.nagadNumber || env.NAGAD_NO || DEFAULT_PHONE,
      dhaka: s.insideDhakaFee ?? env.DELIVERY_DHAKA ?? 80,
      outside: s.outsideDhakaFee ?? env.DELIVERY_OUTSIDE ?? 130,
      freeAbove: s.freeDeliveryAbove ?? env.FREE_ABOVE ?? 3000,
      exchangeDays: s.exchangeDays ?? 7,
      supportPhone: s.supportPhone || DEFAULT_PHONE,
      whatsappNumber: s.whatsappNumber || s.supportPhone || DEFAULT_PHONE,
      supportEmail: s.supportEmail || DEFAULT_EMAIL,
      addressBn: s.addressBn,
      addressEn: s.addressEn,
      bannerText: s.bannerText,
      bannerTextBn: s.bannerTextBn,
      bannerActive: s.bannerActive,
    });
  })
);

// ২. নতুন অর্ডার প্লেস (গেস্ট + লগইন ইউজার)
r.post(
  '/',
  optionalAuth,
  validate(schema),
  wrap(async (req, res) => {
    const userId = req.user?.id;
    const { items: want, name, phone, address, pay, trx, email, zone, note, coupon } =
      req.body as z.infer<typeof schema>;

    const taken: { id: string; qty: number; size?: string }[] = [];
    const items: {
      product: unknown;
      name: string;
      nameBn?: string;
      qty: number;
      price: number;
      size?: string;
      img?: string;
    }[] = [];
    let subtotal = 0;

    for (const it of want) {
      const p = it.size
        ? await Product.findOneAndUpdate(
            { _id: it.id, sizes: { $elemMatch: { s: it.size, stock: { $gte: it.qty } } } },
            { $inc: { 'sizes.$.stock': -it.qty, stock: -it.qty, soldCount: it.qty } },
            { new: true }
          )
        : await Product.findOneAndUpdate(
            { _id: it.id, 'sizes.0': { $exists: false }, stock: { $gte: it.qty } },
            { $inc: { stock: -it.qty, soldCount: it.qty } },
            { new: true }
          );

      if (!p) {
        await restoreOrderStock(taken);
        res.status(400).json({ error: 'দুঃখিত, নির্বাচিত পণ্যের পর্যাপ্ত স্টক নেই' });
        return;
      }

      const resolvedImg = pickOrderImage(p.img, p.images, it.img);

      taken.push(it);
      subtotal += p.price * it.qty;
      items.push({
        product: p._id,
        name: p.name,
        nameBn: p.nameBn,
        qty: it.qty,
        price: p.price,
        size: it.size,
        ...(resolvedImg ? { img: resolvedImg } : {}),
      });
    }

    // ফ্রড ও রিস্ক স্কোরিং
    const T = trx?.toUpperCase();
    const reasons: string[] = [];
    let score = 0;

    const dayOrders = await Order.countDocuments({
      phone,
      createdAt: { $gte: new Date(Date.now() - 864e5) },
    });
    if (dayOrders >= 1) {
      score += dayOrders >= 3 ? 50 : 25;
      reasons.push(`২৪ ঘণ্টায় একই নম্বর থেকে আরও ${dayOrders}টি অর্ডার`);
    }

    const cancelledOrders = await Order.countDocuments({ phone, status: 'cancelled' });
    if (cancelledOrders) {
      score += Math.min(cancelledOrders * 25, 50);
      reasons.push(`এই নম্বরের ${cancelledOrders}টি অর্ডার আগে বাতিল হয়েছে`);
    }

    if (pay !== 'cod' && T && (await Order.exists({ trx: T }))) {
      score += 60;
      reasons.push('এই TrxID আগেও ব্যবহৃত হয়েছে');
    }

    if (
      /^[\d\s]+$/.test(address) ||
      /(.)\1{4,}/.test(address) ||
      address.trim().split(/\s+/).length < 2
    ) {
      score += 20;
      reasons.push('ঠিকানা সন্দেহজনক বা অসম্পূর্ণ');
    }

    // কুপন যাচাই ও ব্যবহার কাউন্ট আপডেট
    let discount = 0;
    const cleanCoupon = coupon?.trim().toUpperCase();
    if (cleanCoupon) {
      const d = await discountFor(cleanCoupon, subtotal);
      const used =
        !d.error &&
        (await Coupon.findOneAndUpdate(
          {
            code: cleanCoupon,
            $or: [{ maxUses: 0 }, { $expr: { $lt: ['$uses', '$maxUses'] } }],
          },
          { $inc: { uses: 1 } }
        ));

      if (d.error || !used) {
        await restoreOrderStock(taken);
        res.status(400).json({ error: d.error ?? 'কুপন বৈধ নয়' });
        return;
      }
      discount = Math.max(0, d.discount);
    }

    const liveSettings = await getLiveSettings();
    const dhakaFee = liveSettings.insideDhakaFee ?? env.DELIVERY_DHAKA ?? 80;
    const outsideFee = liveSettings.outsideDhakaFee ?? env.DELIVERY_OUTSIDE ?? 130;
    const freeThreshold = liveSettings.freeDeliveryAbove ?? env.FREE_ABOVE ?? 3000;

    const delivery =
      subtotal >= freeThreshold ? 0 : zone === 'dhaka' ? dhakaFee : outsideFee;
    const total = Math.max(0, subtotal + delivery - discount);

    const o = await Order.create({
      user: userId,
      items,
      subtotal,
      total,
      delivery,
      discount,
      coupon: discount ? cleanCoupon : undefined,
      name,
      phone,
      address,
      zone,
      note,
      email,
      pay,
      trx: pay === 'cod' ? undefined : T,
      risk: { score, reasons },
      statusHistory: [{ status: 'pending', at: new Date() }],
    });

    if (userId) {
      await Promise.all([
        Cart.deleteOne({ user: userId }),
        User.updateOne({ _id: userId }, { $set: { phone, address, zone } }),
      ]);
    }

    void notifyOrder({
      id: o.id,
      total,
      delivery,
      discount,
      pay,
      trx: pay === 'cod' ? undefined : T,
      name,
      phone,
      address,
      zone,
      email,
      items: items.map((i) => ({
        name: i.name,
        nameBn: i.nameBn,
        size: i.size,
        qty: i.qty,
        price: i.price,
      })),
      brandName: liveSettings.brandName || DEFAULT_BRAND,
      supportPhone: liveSettings.supportPhone || DEFAULT_PHONE,
    });

    res.status(201).json({ id: o.id, total, delivery });
  })
);

// ৩. গেস্ট অর্ডার ট্র্যাকিং (ফোন + শেষ ৬ ডিজিট রেফারেন্স)
r.post(
  '/track',
  validate(trackSchema),
  wrap(async (req, res) => {
    const { phone, ref } = req.body as z.infer<typeof trackSchema>;
    const cleanRef = ref.toLowerCase();
    const candidates = await Order.find({ phone })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('_id status total delivery items address pay createdAt statusHistory')
      .lean();

    const found = candidates.find((o) => String(o._id).toLowerCase().endsWith(cleanRef));
    if (!found) {
      res.status(404).json({ error: 'এই নম্বর ও অর্ডার নম্বরের সাথে মিল পাওয়া যায়নি' });
      return;
    }

    res.json({
      id: found._id,
      status: found.status,
      total: found.total,
      delivery: found.delivery,
      pay: found.pay,
      address: found.address,
      items: found.items,
      createdAt: found.createdAt,
      statusHistory: found.statusHistory,
    });
  })
);

// ৪. লগইন করা ইউজারের অর্ডার তালিকা
r.get(
  '/mine',
  auth,
  wrap(async (req, res) => {
    const orders = await Order.find({ user: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('items total delivery discount status createdAt pay address phone')
      .lean();

    const formatted = orders.map((o) => ({
      ...o,
      paymentMethod: o.pay,
      items: (o.items || []).map((it) => ({
        ...it,
        productId: it.product ? String(it.product) : undefined,
      })),
    }));

    res.json(formatted);
  })
);

// ৫. অ্যাডমিন: সব অর্ডার তালিকা
r.get(
  '/',
  auth,
  admin,
  wrap(async (_q, res) => {
    const rawOrders = await Order.find().sort({ createdAt: -1 }).limit(200).lean();
    const productIds = Array.from(
      new Set(
        rawOrders.flatMap((o) =>
          (o.items || [])
            .map((it: { product?: unknown }) => (it.product ? String(it.product) : ''))
            .filter(Boolean)
        )
      )
    );

    const productDocs = productIds.length
      ? await Product.find({ _id: { $in: productIds } })
          .select('_id img images name nameBn')
          .lean()
      : [];

    const byId = new Map(productDocs.map((p) => [String(p._id), p]));

    const enriched = rawOrders.map((o) => ({
      ...o,
      items: (o.items || []).map(
        (it: { product?: unknown; img?: string; name?: string; nameBn?: string }) => {
          const prod = it.product ? byId.get(String(it.product)) : undefined;
          const img = pickOrderImage(prod?.img, prod?.images, it.img);
          return {
            ...it,
            name: it.name || prod?.name,
            nameBn: it.nameBn || prod?.nameBn,
            ...(img ? { img } : {}),
          };
        }
      ),
    }));

    res.json(enriched);
  })
);

// ৬. অ্যাডমিন: অর্ডার স্ট্যাটাস আপডেট + অটো স্টক সিঙ্ক + কাস্টমার নোটিফিকেশন
r.patch(
  '/:id',
  auth,
  admin,
  validate(
    z.object({
      status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']),
      note: z.string().max(150).optional(),
    })
  ),
  wrap(async (req, res) => {
    const orderId = oid.parse(req.params.id);
    const existing = await Order.findById(orderId);
    if (!existing) {
      res.status(404).json({ error: 'অর্ডার পাওয়া যায়নি' });
      return;
    }

    const prevStatus = existing.status;
    const nextStatus = req.body.status as
      | 'pending'
      | 'confirmed'
      | 'shipped'
      | 'delivered'
      | 'cancelled';

    if (prevStatus === nextStatus) {
      res.json({ ok: true, status: nextStatus });
      return;
    }

    const mappedItems = (existing.items || []).map((it) => ({
      product: it.product,
      qty: it.qty || 0,
      size: it.size || undefined,
    }));

    // বাতিল হলে স্টক ফেরত যোগ হবে
    if (nextStatus === 'cancelled' && prevStatus !== 'cancelled') {
      await restoreOrderStock(mappedItems);
    }

    // আগে বাতিল হওয়া অর্ডার পুনরায় সক্রিয় করলে স্টক চেক করে আবার কাটা হবে
    if (prevStatus === 'cancelled' && nextStatus !== 'cancelled') {
      const stockRes = await deductOrderStock(mappedItems);
      if (!stockRes.ok) {
        res.status(400).json({
          error: 'অর্ডারটি পুনরায় সক্রিয় করার মতো পর্যাপ্ত স্টক বর্তমানে নেই',
        });
        return;
      }
    }

    existing.status = nextStatus;
    existing.statusHistory.push({
      status: nextStatus,
      at: new Date(),
      note: req.body.note,
    });
    await existing.save();

    const liveSettings = await getLiveSettings();
    if (existing.phone || existing.email) {
      void notifyOrderStatus({
        id: existing.id,
        status: nextStatus,
        name: existing.name || 'গ্রাহক',
        phone: existing.phone || '',
        email: existing.email || undefined,
        brandName: liveSettings.brandName || DEFAULT_BRAND,
        supportPhone: liveSettings.supportPhone || DEFAULT_PHONE,
      });
    }

    res.json({ ok: true, status: nextStatus });
  })
);

export default r;