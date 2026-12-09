import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Order, Product, Review } from './models';
import { admin, auth, optionalAuth, validate, wrap } from './middleware';

const r = Router();
const oid = z.string().regex(/^[a-f\d]{24}$/i, 'সঠিক আইডি দিন');

const createReviewSchema = z.object({
  pid: oid,
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(2, 'অন্তত ২ অক্ষরের রিভিউ লিখুন').max(300),
});

const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(2, 'অন্তত ২ অক্ষরের রিভিউ লিখুন').max(300),
});

// ১. সব পণ্যের গড় রেটিং ও রিভিউ সংখ্যা (Product Card-এ দেখানোর জন্য)
r.get(
  '/ratings',
  wrap(async (_q, res) => {
    const agg = await Review.aggregate([
      { $match: { ok: true } },
      { $group: { _id: '$product', avg: { $avg: '$rating' }, n: { $sum: 1 } } },
    ]);

    res.json(
      Object.fromEntries(
        agg.map((x) => [String(x._id), { avg: Math.round(x.avg * 10) / 10, n: x.n }])
      )
    );
  })
);

// ২. নির্দিষ্ট পণ্যের রিভিউ লিস্ট (+ Verified Buyer ব্যাজ ও স্টার ব্রেকডাউন)
r.get(
  '/product/:pid',
  optionalAuth,
  wrap(async (req, res) => {
    const parsed = oid.safeParse(req.params.pid);
    if (!parsed.success) {
      res.status(400).json({ error: 'সঠিক প্রোডাক্ট আইডি দিন' });
      return;
    }

    const productId = new Types.ObjectId(parsed.data);

    // ইউজার লগইন থাকলে তার নিজের পেন্ডিং রিভিউও দেখতে পাবে
    const filter = req.user?.id
      ? {
          product: productId,
          $or: [{ ok: true }, { user: new Types.ObjectId(req.user.id) }],
        }
      : { product: productId, ok: true };

    const list = await Review.find(filter)
      .sort({ createdAt: -1 })
      .limit(40)
      .select('user uname rating body ok adminReply createdAt')
      .lean();

    // কারা এই পণ্যটি আসলেই কিনে ডেলিভারি পেয়েছে তা যাচাই (Verified Buyer ব্যাজের জন্য)
    const reviewerIds = list.map((item) => item.user).filter(Boolean);
    const deliveredOrders = reviewerIds.length
      ? await Order.find({
          user: { $in: reviewerIds },
          status: 'delivered',
          'items.product': productId,
        })
          .select('user')
          .lean()
      : [];

    const verifiedUserSet = new Set(deliveredOrders.map((o) => String(o.user)));

    const enrichedList = list.map((item) => ({
      _id: item._id,
      uname: item.uname,
      rating: item.rating,
      body: item.body,
      ok: item.ok,
      adminReply: (item as { adminReply?: string }).adminReply,
      createdAt: item.createdAt,
      verifiedBuyer: verifiedUserSet.has(String(item.user)),
      isMine: req.user?.id ? String(item.user) === req.user.id : false,
    }));

    if (req.query.withStats === 'true') {
      const approved = enrichedList.filter((x) => x.ok);
      const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      let sum = 0;

      for (const rev of approved) {
        const star = Math.min(5, Math.max(1, Math.round(rev.rating || 5)));
        breakdown[star] = (breakdown[star] || 0) + 1;
        sum += rev.rating || 0;
      }

      const total = approved.length;
      const avg = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

      res.json({
        reviews: enrichedList,
        stats: { avg, total, breakdown },
      });
      return;
    }

    res.json(enrichedList);
  })
);

// ৩. নতুন রিভিউ জমা দেওয়া (লগইন ইউজার)
r.post(
  '/',
  auth,
  validate(createReviewSchema),
  wrap(async (req, res) => {
    const productExists = await Product.exists({ _id: req.body.pid });
    if (!productExists) {
      res.status(404).json({ error: 'পণ্যটি পাওয়া যায়নি' });
      return;
    }

    try {
      const created = await Review.create({
        product: req.body.pid,
        user: req.user!.id,
        uname: req.user!.name,
        rating: req.body.rating,
        body: req.body.body,
      });
      res.status(201).json({ ok: true, id: created._id });
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        res.status(409).json({ error: 'আপনি এই পণ্যে আগেই রিভিউ দিয়েছেন' });
        return;
      }
      throw err;
    }
  })
);

// ৪. ইউজারের নিজের রিভিউ এডিট করা
r.put(
  '/:id',
  auth,
  validate(updateReviewSchema),
  wrap(async (req, res) => {
    const parsed = oid.safeParse(req.params.id);
    if (!parsed.success) {
      res.status(400).json({ error: 'সঠিক রিভিউ আইডি দিন' });
      return;
    }

    const updated = await Review.findOneAndUpdate(
      { _id: parsed.data, user: req.user!.id },
      {
        $set: {
          rating: req.body.rating,
          body: req.body.body,
          ok: false, // এডিট করলে আবার মডারেশন হবে
        },
      },
      { new: true }
    );

    if (!updated) {
      res.status(404).json({ error: 'রিভিউ পাওয়া যায়নি' });
      return;
    }

    res.json({ ok: true });
  })
);

// ৫. অ্যাডমিন: সব রিভিউ তালিকা (+ প্রোডাক্ট নাম ও ছবি সহ)
r.get(
  '/admin',
  auth,
  admin,
  wrap(async (req, res) => {
    const status = String(req.query.status || 'all');
    const filter: Record<string, unknown> = {};
    if (status === 'pending') filter.ok = false;
    if (status === 'approved') filter.ok = true;

    const reviews = await Review.find(filter)
      .sort({ ok: 1, createdAt: -1 })
      .limit(150)
      .lean();

    const productIds = Array.from(
      new Set(reviews.map((rev) => String(rev.product)).filter(Boolean))
    );

    const products = productIds.length
      ? await Product.find({ _id: { $in: productIds } })
          .select('_id name nameBn img')
          .lean()
      : [];

    const prodMap = new Map(products.map((p) => [String(p._id), p]));

    const enriched = reviews.map((rev) => {
      const prod = prodMap.get(String(rev.product));
      return {
        ...rev,
        productName: prod?.nameBn || prod?.name || 'অজানা পণ্য',
        productImg: prod?.img || '',
      };
    });

    res.json(enriched);
  })
);

// ৬. অ্যাডমিন: রিভিউ অ্যাপ্রুভ / হাইড বা অফিশিয়াল রিপ্লাই যোগ
r.patch(
  '/admin/:id',
  auth,
  admin,
  validate(
    z.object({
      ok: z.boolean().optional(),
      adminReply: z.string().trim().max(300).optional(),
    })
  ),
  wrap(async (req, res) => {
    const parsed = oid.safeParse(req.params.id);
    if (!parsed.success) {
      res.status(400).json({ error: 'সঠিক রিভিউ আইডি দিন' });
      return;
    }

    const updateDoc: Record<string, unknown> = {
      ok: typeof req.body?.ok === 'boolean' ? req.body.ok : true,
    };
    if (typeof req.body?.adminReply === 'string') {
      updateDoc.adminReply = req.body.adminReply;
    }

    const updated = await Review.findByIdAndUpdate(
      parsed.data,
      { $set: updateDoc },
      { new: true }
    );

    if (!updated) {
      res.status(404).json({ error: 'রিভিউ পাওয়া যায়নি' });
      return;
    }
    res.json({ ok: true });
  })
);

// ৭. অ্যাডমিন: একাধিক রিভিউ একসাথে অ্যাপ্রুভ
r.post(
  '/admin/bulk-approve',
  auth,
  admin,
  validate(z.object({ ids: z.array(oid).min(1).max(100) })),
  wrap(async (req, res) => {
    const result = await Review.updateMany(
      { _id: { $in: req.body.ids } },
      { $set: { ok: true } }
    );
    res.json({ ok: true, approved: result.modifiedCount });
  })
);

// ৮. অ্যাডমিন: রিভিউ ডিলিট
r.delete(
  '/admin/:id',
  auth,
  admin,
  wrap(async (req, res) => {
    const parsed = oid.safeParse(req.params.id);
    if (!parsed.success) {
      res.status(400).json({ error: 'সঠিক রিভিউ আইডি দিন' });
      return;
    }
    const deleted = await Review.findByIdAndDelete(parsed.data);
    if (!deleted) {
      res.status(404).json({ error: 'রিভিউ পাওয়া যায়নি' });
      return;
    }
    res.json({ ok: true });
  })
);

export default r;