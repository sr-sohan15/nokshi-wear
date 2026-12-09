import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { env } from './config';
import { Coupon, Product, Settings } from './models';

const CLOUDINARY_PREFIX = 'https://res.cloudinary.com/';

const SizeItemSchema = z.object({
  s: z.string().trim().min(1).max(12),
  stock: z.number().int().min(0),
});

const RawProductSchema = z.object({
  name: z.string().trim().min(1).max(80),
  nameBn: z.string().trim().min(1).max(80),
  price: z.number().int().positive(),
  oldPrice: z.number().int().min(0).optional(),
  category: z.enum(['men', 'women', 'kids', 'accessories']),
  stock: z.number().int().min(0).optional(),
  sizes: z.array(SizeItemSchema).max(12).default([]),
  info: z.string().max(500).default(''),
  infoEn: z.string().max(500).default(''),
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
  img: z.string().trim().optional(),
  images: z.array(z.string().trim()).max(6).optional(),
  color: z.string().trim().default('#222222'),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().default(true),
});

type RawProduct = z.infer<typeof RawProductSchema>;

function resolveProductImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('res.cloudinary.com/demo/')) return undefined;

  if (
    trimmed.startsWith(CLOUDINARY_PREFIX) ||
    trimmed.startsWith('https://images.unsplash.com/') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  // রিলেটিভ ফাইলের নাম দিলে .env-এর CLOUDINARY_CLOUD থাকলে সেটি ব্যবহার করবে, নতুবা লোকাল পাথ দেবে
  const cleanName = trimmed.replace(/^\/+/, '').replace(/[^a-zA-Z0-9._/-]+/g, '-');
  if (env.CLOUDINARY_CLOUD) {
    return `${CLOUDINARY_PREFIX}${env.CLOUDINARY_CLOUD}/image/upload/nokshi/${cleanName}`;
  }
  return `/products/${cleanName}`;
}

function normalizeColor(hex: string): string {
  const match = hex.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return '#222222';
  const raw = match[1];
  if (raw.length === 3) {
    return `#${raw
      .split('')
      .map((c) => c + c)
      .join('')}`.toLowerCase();
  }
  return `#${raw}`.toLowerCase();
}

function buildProductDoc(raw: RawProduct, index: number) {
  const computedStock =
    raw.sizes.length > 0
      ? raw.sizes.reduce((sum, item) => sum + item.stock, 0)
      : Math.max(0, raw.stock ?? 0);

  const normalizedImg =
    resolveProductImageUrl(raw.img) ?? resolveProductImageUrl(raw.images?.[0]);

  const extraImages = (raw.images ?? [])
    .map(resolveProductImageUrl)
    .filter((u): u is string => Boolean(u));

  const images = Array.from(
    new Set([...(normalizedImg ? [normalizedImg] : []), ...extraImages])
  ).slice(0, 6);

  const tags = Array.from(
    new Set([raw.category, ...raw.tags.map((t) => t.toLowerCase())])
  ).slice(0, 10);

  return {
    name: raw.name,
    nameBn: raw.nameBn,
    price: raw.price,
    ...(raw.oldPrice && raw.oldPrice > raw.price ? { oldPrice: raw.oldPrice } : {}),
    category: raw.category,
    stock: computedStock,
    sizes: raw.sizes,
    info: raw.info,
    infoEn: raw.infoEn,
    tags,
    ...(normalizedImg ? { img: normalizedImg } : {}),
    images,
    color: normalizeColor(raw.color),
    isFeatured: typeof raw.isFeatured === 'boolean' ? raw.isFeatured : index < 4,
    isActive: raw.isActive,
  };
}

async function ensureDefaultSettingsAndCoupons() {
  await Settings.updateOne(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        brandName: 'NOKSHI WEAR',
        bkashNumber: env.BKASH_NO || '01724247815',
        nagadNumber: env.NAGAD_NO || '01724247815',
        supportPhone: '01724247815',
        whatsappNumber: '01724247815',
        supportEmail: env.ADMIN_EMAIL || 'sr.sohan7815@gmail.com',
        addressBn: 'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা',
        addressEn: 'Mirpur 6, Block D, Road 23, House 15/16, Dhaka',
        insideDhakaFee: env.DELIVERY_DHAKA ?? 80,
        outsideDhakaFee: env.DELIVERY_OUTSIDE ?? 130,
        freeDeliveryAbove: env.FREE_ABOVE ?? 3000,
        exchangeDays: 7,
        bannerActive: true,
      },
    },
    { upsert: true }
  );

  // ওয়েলকাম কুপন না থাকলে তৈরি করবে
  await Coupon.updateOne(
    { code: 'NOKSHI10' },
    {
      $setOnInsert: {
        code: 'NOKSHI10',
        type: 'percent',
        value: 10,
        minOrder: 1500,
        maxDiscount: 500,
        maxUses: 0,
        active: true,
      },
    },
    { upsert: true }
  );
}

async function runSeed() {
  const args = process.argv.slice(2);
  const argSet = new Set(args);
  const isDryRun = argSet.has('--dry-run');
  const shouldClean = argSet.has('--clean');
  const skipMeta = argSet.has('--no-settings');

  // --file=custom.json দিলে সেটি নেবে, নতুবা winter-products.json
  const customFileArg = args.find((a) => a.startsWith('--file='));
  const fileName = customFileArg ? customFileArg.split('=')[1] : 'winter-products.json';

  const dataFile = path.resolve(__dirname, 'data', fileName);
  if (!fs.existsSync(dataFile)) {
    throw new Error(`JSON ফাইল পাওয়া যায়নি: ${dataFile}`);
  }

  const parsedJson = JSON.parse(fs.readFileSync(dataFile, 'utf-8'));
  const rawList = z.array(RawProductSchema).min(1).parse(parsedJson);
  const docs = rawList.map((item, idx) => buildProductDoc(item, idx));

  const categorySummary = docs.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + 1;
    return acc;
  }, {});

  console.log(`ফাইল: ${fileName} | মোট প্রোডাক্ট প্রস্তুত: ${docs.length}`, categorySummary);

  if (isDryRun) {
    console.log('Dry-run মোড সক্রিয়—ডাটাবেসে কোনো পরিবর্তন করা হয়নি।');
    return;
  }

  if (!env.MONGO_URI) {
    throw new Error('MONGO_URI সেট করা নেই। server/src/.env ফাইল যাচাই করুন।');
  }

  await mongoose.connect(env.MONGO_URI);
  console.log('MongoDB-এর সাথে সংযোগ সফল হয়েছে।');

  try {
    if (shouldClean) {
      const names = docs.map((d) => d.name);
      const deleted = await Product.deleteMany({ name: { $in: names } });
      console.log(`আগের ${deleted.deletedCount}টি ম্যাচিং প্রোডাক্ট মুছে ফেলা হয়েছে।`);
    }

    const bulkOps = docs.map((doc) => ({
      updateOne: {
        filter: { name: doc.name, category: doc.category },
        update: { $set: doc },
        upsert: true,
      },
    }));

    const bulkRes = await Product.bulkWrite(bulkOps);

    if (!skipMeta) {
      await ensureDefaultSettingsAndCoupons();
    }

    console.log('সিড সম্পন্ন হয়েছে:', {
      upserted: bulkRes.upsertedCount,
      modified: bulkRes.modifiedCount,
      matched: bulkRes.matchedCount,
      totalProcessed: docs.length,
      settingsAndCouponSeeded: !skipMeta,
    });
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB সংযোগ বিচ্ছিন্ন করা হয়েছে।');
  }
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});