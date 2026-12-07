import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Coupon } from './models';
import { admin, auth, validate, wrap } from './middleware';

const r = Router();
const idSchema = z.string().regex(/^[a-f\d]{24}$/i, 'অবৈধ কুপন আইডি');

export interface DiscountResult {
  discount: number;
  code?: string;
  type?: 'percent' | 'flat';
  value?: number;
  error?: string;
}

export async function discountFor(code: string, subtotal: number): Promise<DiscountResult> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return { discount: 0, error: 'কুপন কোড দিন' };

  const c = await Coupon.findOne({ code: cleanCode, active: true }).lean();
  if (!c) {
    return { discount: 0, error: 'কুপন কোডটি সঠিক নয় বা বর্তমানে বন্ধ আছে' };
  }

  if (c.expires && new Date(c.expires) < new Date()) {
    return { discount: 0, error: 'এই কুপনের মেয়াদ শেষ হয়ে গেছে' };
  }

  if (c.maxUses && c.maxUses > 0 && (c.uses ?? 0) >= c.maxUses) {
    return { discount: 0, error: 'এই কুপনের ব্যবহারের সীমা শেষ হয়ে গেছে' };
  }

  if (subtotal < (c.minOrder ?? 0)) {
    return {
      discount: 0,
      error: `এই কুপন ব্যবহার করতে কমপক্ষে ৳${Number(c.minOrder).toLocaleString()} কেনাকাটা করতে হবে`,
    };
  }

  let rawDiscount =
    c.type === 'percent'
      ? Math.floor((subtotal * Math.min(c.value, 100)) / 100)
      : c.value;

  const maxCap = (c as { maxDiscount?: number }).maxDiscount;
  if (c.type === 'percent' && maxCap && maxCap > 0) {
    rawDiscount = Math.min(rawDiscount, maxCap);
  }

  const finalDiscount = Math.max(0, Math.min(subtotal, rawDiscount));

  return {
    discount: finalDiscount,
    code: c.code,
    type: c.type as 'percent' | 'flat',
    value: c.value,
  };
}

const checkLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'অনেকবার চেষ্টা হয়েছে, কিছুক্ষণ পরে আবার চেষ্টা করুন' },
});

const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'কোড কমপক্ষে ২ অক্ষরের হতে হবে')
      .max(30)
      .transform((v) => v.toUpperCase()),
    type: z.enum(['percent', 'flat']),
    value: z.coerce.number().int().min(1).max(100000),
    minOrder: z.coerce.number().int().min(0).default(0),
    maxDiscount: z.coerce.number().int().min(0).default(0),
    maxUses: z.coerce.number().int().min(0).default(0),
    expires: z.string().datetime().or(z.string().min(8)).optional().nullable(),
    active: z.boolean().default(true),
  })
  .refine((d) => d.type !== 'percent' || d.value <= 100, {
    message: 'পার্সেন্টেজ ছাড় ১০০%-এর বেশি হতে পারবে না',
    path: ['value'],
  });

// ১. কার্ট/চেকআউটে কুপন যাচাই (Rate-limited)
r.post(
  '/check',
  checkLimiter,
  validate(
    z.object({
      code: z.string().trim().min(1).max(30),
      subtotal: z.coerce.number().min(0).max(10_000_000),
    })
  ),
  wrap(async (req, res) => {
    const result = await discountFor(req.body.code, Number(req.body.subtotal));
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.json({
      discount: result.discount,
      code: result.code,
      type: result.type,
      value: result.value,
      payable: Math.max(0, Number(req.body.subtotal) - result.discount),
    });
  })
);

// ২. পাবলিক: চলমান অ্যাকটিভ কুপন অফারসমূহ (কার্ট পেজে সাজেশন দেখানোর জন্য)
r.get(
  '/offers',
  wrap(async (_req, res) => {
    const now = new Date();
    const activeCoupons = await Coupon.find({
      active: true,
      $or: [{ expires: { $exists: false } }, { expires: null }, { expires: { $gt: now } }],
    })
      .select('code type value minOrder maxDiscount expires maxUses uses')
      .sort({ minOrder: 1 })
      .limit(10)
      .lean();

    const available = activeCoupons
      .filter((c) => !c.maxUses || c.maxUses === 0 || (c.uses ?? 0) < c.maxUses)
      .map(({ code, type, value, minOrder, maxDiscount, expires }) => ({
        code,
        type,
        value,
        minOrder,
        maxDiscount: maxDiscount || 0,
        expires: expires || null,
      }));

    res.json(available);
  })
);

// ৩. অ্যাডমিন: সব কুপন তালিকা
r.get(
  '/',
  auth,
  admin,
  wrap(async (_q, res) => {
    res.json(await Coupon.find().sort({ createdAt: -1 }).lean());
  })
);

// ৪. অ্যাডমিন: নতুন কুপন তৈরি
r.post(
  '/',
  auth,
  admin,
  validate(couponSchema),
  wrap(async (req, res) => {
    const payload = {
      ...req.body,
      expires: req.body.expires ? new Date(req.body.expires) : undefined,
    };

    try {
      const created = await Coupon.create(payload);
      res.status(201).json({ ok: true, coupon: created });
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        res.status(409).json({ error: 'এই কুপন কোডটি আগেই তৈরি করা আছে' });
        return;
      }
      throw err;
    }
  })
);

// ৫. অ্যাডমিন: কুপন সম্পাদনা
r.put(
  '/:id',
  auth,
  admin,
  validate(couponSchema),
  wrap(async (req, res) => {
    const couponId = idSchema.parse(req.params.id);
    const payload = {
      ...req.body,
      expires: req.body.expires ? new Date(req.body.expires) : null,
    };

    try {
      const updated = await Coupon.findByIdAndUpdate(
        couponId,
        { $set: payload },
        { new: true }
      );
      if (!updated) {
        res.status(404).json({ error: 'কুপন পাওয়া যায়নি' });
        return;
      }
      res.json({ ok: true, coupon: updated });
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        res.status(409).json({ error: 'এই কোডটি অন্য কুপনে ব্যবহৃত হচ্ছে' });
        return;
      }
      throw err;
    }
  })
);

// ৬. অ্যাডমিন: এক ক্লিকে কুপন চালু বা বন্ধ (Active Toggle)
r.patch(
  '/:id/toggle',
  auth,
  admin,
  wrap(async (req, res) => {
    const couponId = idSchema.parse(req.params.id);
    const existing = await Coupon.findById(couponId);
    if (!existing) {
      res.status(404).json({ error: 'কুপন পাওয়া যায়নি' });
      return;
    }

    existing.active = typeof req.body?.active === 'boolean' ? req.body.active : !existing.active;
    await existing.save();

    res.json({ ok: true, active: existing.active });
  })
);

// ৭. অ্যাডমিন: কুপন ডিলিট
r.delete(
  '/:id',
  auth,
  admin,
  wrap(async (req, res) => {
    const couponId = idSchema.parse(req.params.id);
    const deleted = await Coupon.findByIdAndDelete(couponId);
    if (!deleted) {
      res.status(404).json({ error: 'কুপন পাওয়া যায়নি' });
      return;
    }
    res.json({ ok: true });
  })
);

export default r;