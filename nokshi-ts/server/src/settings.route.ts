import { Router } from 'express';
import { z } from 'zod';
import { env } from './config';
import { Settings } from './models';
import { admin, auth, validate, wrap } from './middleware';

const r = Router();

const DEFAULT_SETTINGS = {
  key: 'default',
  brandName: 'NOKSHI WEAR',
  siteUrl: env.CLIENT_URL || 'https://axymart.com',
  appIconUrl: '/icon-512.png',
  loginBgUrl:
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1800&q=85',
  insideDhakaFee: env.DELIVERY_DHAKA ?? 80,
  outsideDhakaFee: env.DELIVERY_OUTSIDE ?? 130,
  freeDeliveryAbove: env.FREE_ABOVE ?? 3000,
  exchangeDays: 7,
  bkashNumber: env.BKASH_NO || '01724247815',
  nagadNumber: env.NAGAD_NO || '01724247815',
  supportPhone: '01724247815',
  whatsappNumber: '01724247815',
  supportEmail: env.ADMIN_EMAIL || 'sr.sohan7815@gmail.com',
  addressBn: 'মিরপুর ৬, ব্লক ডি, রোড ২৩, হাউজ ১৫/১৬, ঢাকা',
  addressEn: 'Mirpur 6, Block D, Road 23, House 15/16, Dhaka',
  careOpenHour: 10,
  careCloseHour: 22,
  bannerText: 'ATELIER LAUNCH EDITION · COMPLIMENTARY SHIPPING ON ORDERS ABOVE ৳3,000',
  bannerTextBn: 'নকশি এটেলিয়ার কালেকশন · ৳৩,০০০+ অর্ডারে ফ্রি হোম ডেলিভারি',
  bannerActive: true,
  returnPolicyBn: '',
  returnPolicyEn: '',
  privacyPolicyBn: '',
  privacyPolicyEn: '',
};

const settingsUpdateSchema = z.object({
  brandName: z.string().trim().min(1).max(60).optional(),
  siteUrl: z.string().trim().max(200).optional(),
  appIconUrl: z.string().trim().max(500).optional(),
  loginBgUrl: z.string().trim().max(1000).optional(),

  insideDhakaFee: z.coerce.number().min(0).max(5000).optional(),
  outsideDhakaFee: z.coerce.number().min(0).max(5000).optional(),
  freeDeliveryAbove: z.coerce.number().min(0).max(100000).optional(),
  exchangeDays: z.coerce.number().int().min(1).max(60).optional(),

  bkashNumber: z.string().trim().max(25).optional(),
  nagadNumber: z.string().trim().max(25).optional(),
  supportPhone: z.string().trim().max(25).optional(),
  whatsappNumber: z.string().trim().max(25).optional(),
  supportEmail: z.string().trim().email('সঠিক সাপোর্ট ইমেইল দিন').or(z.literal('')).optional(),

  addressBn: z.string().trim().max(300).optional(),
  addressEn: z.string().trim().max(300).optional(),
  careOpenHour: z.coerce.number().int().min(0).max(23).optional(),
  careCloseHour: z.coerce.number().int().min(0).max(23).optional(),

  bannerText: z.string().trim().max(300).optional(),
  bannerTextBn: z.string().trim().max(300).optional(),
  bannerActive: z.boolean().optional(),

  returnPolicyBn: z.string().max(4000).optional(),
  returnPolicyEn: z.string().max(4000).optional(),
  privacyPolicyBn: z.string().max(4000).optional(),
  privacyPolicyEn: z.string().max(4000).optional(),
});

async function getOrCreateSettings() {
  let doc = await Settings.findOne({ key: 'default' }).lean();
  if (!doc) {
    doc = (await Settings.create(DEFAULT_SETTINGS)).toObject();
  }
  return {
    ...DEFAULT_SETTINGS,
    ...doc,
    brandName: doc.brandName || DEFAULT_SETTINGS.brandName,
    bkashNumber: doc.bkashNumber || DEFAULT_SETTINGS.bkashNumber,
    nagadNumber: doc.nagadNumber || DEFAULT_SETTINGS.nagadNumber,
    supportPhone: doc.supportPhone || DEFAULT_SETTINGS.supportPhone,
    whatsappNumber: doc.whatsappNumber || doc.supportPhone || DEFAULT_SETTINGS.whatsappNumber,
    supportEmail: doc.supportEmail || DEFAULT_SETTINGS.supportEmail,
    addressBn: doc.addressBn || DEFAULT_SETTINGS.addressBn,
    addressEn: doc.addressEn || DEFAULT_SETTINGS.addressEn,
  };
}

// ১. পাবলিক লাইভ স্টোর সেটিংস (Navbar, Footer, Cart, Chat, Login ও Policy পেজের জন্য)
r.get(
  '/',
  wrap(async (_req, res) => {
    const settings = await getOrCreateSettings();
    res.json(settings);
  })
);

// ২. অ্যাডমিন: সম্পূর্ণ বা আংশিক সেটিংস আপডেট (PUT ও PATCH উভয়ই সাপোর্ট করে)
const handleUpdate = wrap(async (req, res) => {
  const incoming = req.body as z.infer<typeof settingsUpdateSchema>;

  // undefined ফিল্ড বাদ দিয়ে শুধু পাঠানো ফিল্ডগুলো আপডেট করবে যাতে পুরনো ডাটা মুছে না যায়
  const cleanSet: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(incoming)) {
    if (val !== undefined) {
      cleanSet[key] = val;
    }
  }

  const updated = await Settings.findOneAndUpdate(
    { key: 'default' },
    { $set: cleanSet },
    { new: true, upsert: true }
  ).lean();

  res.json({
    ...DEFAULT_SETTINGS,
    ...updated,
  });
});

r.put('/', auth, admin, validate(settingsUpdateSchema), handleUpdate);
r.patch('/', auth, admin, validate(settingsUpdateSchema), handleUpdate);

// ৩. অ্যাডমিন: ডিফল্ট সেটিংসে রিসেট করা
r.post(
  '/reset',
  auth,
  admin,
  wrap(async (_req, res) => {
    const resetDoc = await Settings.findOneAndUpdate(
      { key: 'default' },
      { $set: DEFAULT_SETTINGS },
      { new: true, upsert: true }
    ).lean();

    res.json(resetDoc);
  })
);

export default r;