import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from './config';
import { Order, Product, Review } from './models';
import { admin, auth, optionalAuth, validate, wrap } from './middleware';

const r = Router();
const idSchema = z.string().regex(/^[a-f\d]{24}$/i, 'অবৈধ প্রোডাক্ট আইডি');

const imageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val.startsWith('https://res.cloudinary.com/') ||
      val.startsWith('https://images.unsplash.com/') ||
      val.startsWith('/'),
    'অনুমোদিত ইমেজ URL দিন'
  );

const baseSchema = z.object({
  name: z.string().trim().min(1).max(80),
  nameBn: z.string().trim().min(1).max(80),
  price: z.number().int().positive(),
  oldPrice: z.number().int().min(0).optional(),
  category: z.enum(['men', 'women', 'kids', 'accessories']),
  stock: z.number().int().min(0).default(0),
  info: z.string().max(500).default(''),
  infoEn: z.string().max(500).default(''),
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
  sizes: z
    .array(
      z.object({
        s: z.string().trim().min(1).max(12),
        stock: z.number().int().min(0),
      })
    )
    .max(12)
    .default([]),
  images: z.array(imageUrlSchema).max(6).default([]),
  img: imageUrlSchema.optional(),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default('#222222'),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const productSchema = baseSchema.transform((d) => {
  const computedStock = d.sizes.length
    ? d.sizes.reduce((sum, item) => sum + item.stock, 0)
    : d.stock;

  const primaryImg = d.img || (d.images.length > 0 ? d.images[0] : undefined);

  return {
    ...d,
    stock: computedStock,
    ...(primaryImg ? { img: primaryImg } : {}),
  };
});

// ১. ডাইনামিক প্রোডাক্ট লিস্ট (ক্যাটাগরি, সার্চ, দাম, স্টক, সর্টিং ও অ্যাডমিন ভিউ)
r.get(
  '/',
  optionalAuth,
  wrap(async (req, res) => {
    const isAdminUser = req.user?.role === 'admin' && req.query.all === 'true';
    const filter: Record<string, unknown> = isAdminUser ? {} : { isActive: { $ne: false } };

    const cat = String(req.query.cat || req.query.category || '').toLowerCase();
    if (['men', 'women', 'kids', 'accessories'].includes(cat)) {
      filter.category = cat;
    }

    if (req.query.featured === 'true') {
      filter.isFeatured = true;
    }

    if (req.query.inStock === 'true') {
      filter.stock = { $gt: 0 };
    }

    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    if (!Number.isNaN(minPrice) && minPrice > 0) {
      filter.price = { ...(filter.price as object), $gte: minPrice };
    }
    if (!Number.isNaN(maxPrice) && maxPrice > 0) {
      filter.price = { ...(filter.price as object), $lte: maxPrice };
    }

    const q = String(req.query.q || '').trim();
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { nameBn: regex }, { tags: regex }, { info: regex }];
    }

    const sortParam = String(req.query.sort || 'newest');
    const sortMap: Record<string, Record<string, 1 | -1>> = {
      newest: { isFeatured: -1, createdAt: -1 },
      price_asc: { price: 1, createdAt: -1 },
      price_desc: { price: -1, createdAt: -1 },
      popular: { soldCount: -1, createdAt: -1 },
    };
    const sortQuery = sortMap[sortParam] || sortMap.newest;

    const limitNum = Number(req.query.limit);
    const query = Product.find(filter).sort(sortQuery);
    if (!Number.isNaN(limitNum) && limitNum > 0) {
      query.limit(Math.min(limitNum, 200));
    }

    res.json(await query.lean());
  })
);

// ২. নতুন পণ্য যোগ (Admin)
r.post(
  '/',
  auth,
  admin,
  validate(productSchema),
  wrap(async (req, res) => {
    const created = await Product.create(req.body);
    res.status(201).json(created);
  })
);

// ৩. পণ্য আপডেট (Admin)
r.put(
  '/:id',
  auth,
  admin,
  validate(productSchema),
  wrap(async (req, res) => {
    const prodId = idSchema.parse(req.params.id);
    const updated = await Product.findByIdAndUpdate(prodId, req.body, { new: true });
    if (!updated) {
      res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
      return;
    }
    res.json({ ok: true, product: updated });
  })
);

// ৪. অ্যাডমিন কুইক আপডেট (স্টক, দাম, Featured বা Active টগল)
r.patch(
  '/:id/quick',
  auth,
  admin,
  validate(
    z.object({
      stock: z.number().int().min(0).optional(),
      isFeatured: z.boolean().optional(),
      isActive: z.boolean().optional(),
      price: z.number().int().positive().optional(),
      oldPrice: z.number().int().min(0).optional(),
    })
  ),
  wrap(async (req, res) => {
    const prodId = idSchema.parse(req.params.id);
    const updated = await Product.findByIdAndUpdate(prodId, { $set: req.body }, { new: true });
    if (!updated) {
      res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
      return;
    }
    res.json({ ok: true, product: updated });
  })
);

// ৫. অ্যাডমিন বাল্ক অ্যাকশন (একাধিক পণ্যে একসাথে Featured/Active পরিবর্তন)
r.post(
  '/bulk-status',
  auth,
  admin,
  validate(
    z.object({
      ids: z.array(idSchema).min(1).max(100),
      isActive: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    })
  ),
  wrap(async (req, res) => {
    const { ids, isActive, isFeatured } = req.body as {
      ids: string[];
      isActive?: boolean;
      isFeatured?: boolean;
    };
    const updateFields: Record<string, boolean> = {};
    if (typeof isActive === 'boolean') updateFields.isActive = isActive;
    if (typeof isFeatured === 'boolean') updateFields.isFeatured = isFeatured;

    if (!Object.keys(updateFields).length) {
      res.status(400).json({ error: 'পরিবর্তনের জন্য কোনো অপশন নির্বাচন করুন' });
      return;
    }

    const result = await Product.updateMany(
      { _id: { $in: ids } },
      { $set: updateFields }
    );
    res.json({ ok: true, modified: result.modifiedCount });
  })
);

// ৬. পণ্য ডিলিট (Admin)
r.delete(
  '/:id',
  auth,
  admin,
  wrap(async (req, res) => {
    const prodId = idSchema.parse(req.params.id);
    const deleted = await Product.findByIdAndDelete(prodId);
    if (!deleted) {
      res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
      return;
    }
    res.json({ ok: true });
  })
);

// ৭. Cloudinary signed upload
r.get('/upload/sign', auth, admin, (_q, res) => {
  if (!env.CLOUDINARY_CLOUD || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    res.status(503).json({ error: 'Cloudinary সেট করুন' });
    return;
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'nokshi';
  const signature = crypto
    .createHash('sha1')
    .update(`folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`)
    .digest('hex');

  res.json({
    cloud: env.CLOUDINARY_CLOUD,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    folder,
    signature,
  });
});

// ৮. স্মার্ট ব্যক্তিগত রিকমেন্ডেশন
r.get(
  '/recommend',
  optionalAuth,
  wrap(async (req, res) => {
    const uid = req.user?.id;
    const excludeId = String(req.query.exclude || '');
    const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 12);

    const wantCats = new Set(
      String(req.query.cats ?? '')
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter((c) => ['men', 'women', 'kids', 'accessories'].includes(c))
    );

    const [salesAgg, userOrders, allActive] = await Promise.all([
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.product', n: { $sum: '$items.qty' } } },
      ]),
      uid ? Order.find({ user: uid }).select('items.product').lean() : Promise.resolve([]),
      Product.find({ stock: { $gt: 0 }, isActive: { $ne: false } }).lean(),
    ]);

    const salesMap: Record<string, number> = {};
    for (const row of salesAgg) {
      if (row._id) salesMap[String(row._id)] = row.n;
    }

    const purchasedIds = new Set<string>();
    for (const ord of userOrders) {
      for (const item of ord.items || []) {
        if (item.product) purchasedIds.add(String(item.product));
      }
    }

    for (const p of allActive) {
      if (purchasedIds.has(String(p._id))) {
        wantCats.add(p.category);
      }
    }

    const recommended = allActive
      .filter((p) => String(p._id) !== excludeId)
      .map((p) => {
        const pid = String(p._id);
        const score =
          (wantCats.has(p.category) ? 12 : 0) +
          (p.isFeatured ? 4 : 0) +
          (salesMap[pid] ?? p.soldCount ?? 0) -
          (purchasedIds.has(pid) ? 5 : 0);
        return { p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.p);

    res.json(recommended);
  })
);

// ৯. একক পণ্যের বিস্তারিত তথ্য (+ ঐচ্ছিক রিভিউ সামারি ও রিলেটেড প্রোডাক্ট)
r.get(
  '/:id',
  wrap(async (req, res) => {
    const parsed = idSchema.safeParse(req.params.id);
    if (!parsed.success) {
      res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
      return;
    }

    const p = await Product.findById(parsed.data).lean();
    if (!p) {
      res.status(404).json({ error: 'পণ্য পাওয়া যায়নি' });
      return;
    }

    if (req.query.withMeta === 'true') {
      const [reviews, related] = await Promise.all([
        Review.find({ product: p._id, ok: true }).select('rating').lean(),
        Product.find({
          _id: { $ne: p._id },
          category: p.category,
          isActive: { $ne: false },
          stock: { $gt: 0 },
        })
          .sort({ isFeatured: -1, soldCount: -1 })
          .limit(4)
          .lean(),
      ]);

      const reviewCount = reviews.length;
      const avgRating =
        reviewCount > 0
          ? Number(
              (reviews.reduce((sum, rev) => sum + (rev.rating || 0), 0) / reviewCount).toFixed(1)
            )
          : 0;

      res.json({
        ...p,
        reviewCount,
        avgRating,
        related,
      });
      return;
    }

    res.json(p);
  })
);

export default r;