import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import app from './app';
import { env } from './config';
import { Coupon, Product, Settings, User } from './models';
import { startJobs } from './jobs';

mongoose.set('strictQuery', true);

const DEFAULT_PRODUCTS = [
  {
    name: 'Nokshi Panjabi',
    nameBn: 'নকশি পাঞ্জাবি',
    price: 2490,
    oldPrice: 2890,
    category: 'men',
    color: '#1f3a4d',
    stock: 15,
    isFeatured: true,
    isActive: true,
    tags: ['panjabi', 'nokshi', 'cotton', 'eid'],
    sizes: [
      { s: 'S', stock: 3 },
      { s: 'M', stock: 5 },
      { s: 'L', stock: 4 },
      { s: 'XL', stock: 3 },
    ],
    info: 'হাতের নকশা করা প্রিমিয়াম কটন পাঞ্জাবি',
    infoEn: 'Hand-embroidered premium cotton Panjabi with artisanal stitchwork',
  },
  {
    name: 'Jamdani Saree',
    nameBn: 'জামদানি শাড়ি',
    price: 8900,
    oldPrice: 9800,
    category: 'women',
    color: '#8b2e3c',
    stock: 10,
    isFeatured: true,
    isActive: true,
    tags: ['saree', 'jamdani', 'handloom', 'festive'],
    info: 'ঐতিহ্যবাহী তাঁতের নকশায় বোনা জামদানি শাড়ি',
    infoEn: 'Heritage handloom Jamdani saree woven with intricate floral motifs',
  },
  {
    name: 'Linen Shirt',
    nameBn: 'লিনেন শার্ট',
    price: 1890,
    category: 'men',
    color: '#6b705c',
    stock: 16,
    isFeatured: true,
    isActive: true,
    tags: ['shirt', 'linen', 'casual', 'summer'],
    sizes: [
      { s: 'S', stock: 4 },
      { s: 'M', stock: 5 },
      { s: 'L', stock: 4 },
      { s: 'XL', stock: 3 },
    ],
    info: 'সারা দিনের আরামের জন্য খাঁটি লিনেন শার্ট',
    infoEn: 'Breathable pure linen tailored shirt for effortless all-day comfort',
  },
  {
    name: 'Kids Fatua',
    nameBn: 'বাচ্চাদের ফতুয়া',
    price: 990,
    category: 'kids',
    color: '#2a6f97',
    stock: 18,
    isFeatured: true,
    isActive: true,
    tags: ['kids', 'fatua', 'cotton'],
    sizes: [
      { s: '2-4Y', stock: 6 },
      { s: '5-7Y', stock: 6 },
      { s: '8-10Y', stock: 6 },
    ],
    info: 'শিশুদের ত্বকের জন্য নরম সুতির আরামদায়ক ফতুয়া',
    infoEn: 'Soft, breathable cotton Fatua crafted gently for kids',
  },
];

function summarizeMongoUri(uri: string): string {
  try {
    const parsed = new URL(uri);
    const user = parsed.username ? `${parsed.username}:***@` : '';
    const dbName = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/default';
    return `${parsed.protocol}//${user}${parsed.host}${dbName}`;
  } catch {
    return 'configured-uri';
  }
}

async function bootstrapStoreData(): Promise<void> {
  await Settings.updateOne(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        brandName: env.BRAND_NAME || 'NOKSHI WEAR',
        bkashNumber: env.BKASH_NO || '01724247815',
        nagadNumber: env.NAGAD_NO || '01724247815',
        supportPhone: env.SUPPORT_PHONE || '01724247815',
        whatsappNumber: env.SUPPORT_PHONE || '01724247815',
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

  const adminEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (adminEmail && adminPass.length >= 6) {
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPass, 10);
      await User.create({
        name: 'Store Admin',
        email: adminEmail,
        password: passwordHash,
        role: 'admin',
      });
      console.log(`Admin account created: ${adminEmail}`);
    } else {
      let updated = false;
      if (existingAdmin.role !== 'admin') {
        existingAdmin.role = 'admin';
        updated = true;
      }
      const matchesCurrent = existingAdmin.password
        ? await bcrypt.compare(adminPass, existingAdmin.password).catch(() => false)
        : false;
      if (!matchesCurrent) {
        existingAdmin.password = await bcrypt.hash(adminPass, 10);
        updated = true;
      }
      if (updated) {
        await existingAdmin.save();
        console.log(`Admin account synced: ${adminEmail}`);
      }
    }
  }

  const existingProducts = await Product.countDocuments();
  if (existingProducts === 0) {
    const jsonPath = path.resolve(__dirname, 'data', 'winter-products.json');
    if (fs.existsSync(jsonPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
        if (Array.isArray(raw) && raw.length > 0) {
          const docs = raw.map((item, idx) => ({
            ...item,
            stock:
              Array.isArray(item.sizes) && item.sizes.length > 0
                ? item.sizes.reduce((s: number, sz: { stock?: number }) => s + (sz.stock || 0), 0)
                : item.stock || 0,
            isFeatured: typeof item.isFeatured === 'boolean' ? item.isFeatured : idx < 4,
            isActive: item.isActive !== false,
          }));
          await Product.insertMany(docs);
          console.log(`Seeded ${docs.length} products from winter-products.json`);
          return;
        }
      } catch (e) {
        console.warn('Could not load winter-products.json, falling back to default items:', e);
      }
    }

    await Product.insertMany(DEFAULT_PRODUCTS);
    console.log(`Seeded ${DEFAULT_PRODUCTS.length} default products`);
  }
}

let isInitialized = false;
let initPromise: Promise<void> | null = null;

async function ensureInitialized(): Promise<void> {
  if (isInitialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      if (!env.MONGO_URI) {
        throw new Error('MONGO_URI is missing in environment configuration');
      }

      if (mongoose.connection.readyState === 0) {
        mongoose.connection.on('disconnected', () => {
          console.warn('MongoDB disconnected. Attempting to reconnect...');
        });
        mongoose.connection.on('error', (err) => {
          console.error('MongoDB connection error:', err.message);
        });

        console.log(`Connecting to MongoDB (${summarizeMongoUri(env.MONGO_URI)})...`);
        await mongoose.connect(env.MONGO_URI, {
          serverSelectionTimeoutMS: 10000,
        });
        console.log('MongoDB connected');
      }

      await bootstrapStoreData();
      isInitialized = true;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      startJobs();
      const server = app.listen(env.PORT, () => {
        console.log(`API running at http://localhost:${env.PORT}`);
      });

      server.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') {
          console.error(
            `Port ${env.PORT} is already in use. Stop the existing process or change PORT.`
          );
        } else {
          console.error('HTTP server error:', err);
        }
        process.exit(1);
      });

      let shuttingDown = false;
      const shutdown = async (signal: string) => {
        if (shuttingDown) return;
        shuttingDown = true;
        console.log(`${signal} received. Shutting down gracefully...`);

        const forceExitTimer = setTimeout(() => {
          console.error('Forced exit after timeout');
          process.exit(1);
        }, 10_000);
        forceExitTimer.unref();

        server.close(async () => {
          await mongoose.connection.close().catch(() => {});
          console.log('Server and MongoDB connections closed');
          process.exit(0);
        });
      };

      process.once('SIGINT', () => void shutdown('SIGINT'));
      process.once('SIGTERM', () => void shutdown('SIGTERM'));
    })
    .catch((err) => {
      const mongoErr = err as { code?: number; codeName?: string };
      if (mongoErr?.code === 8000 || mongoErr?.codeName === 'AtlasError') {
        console.error(
          'MongoDB Atlas authentication failed (code 8000). Reset the password for "srsohan7815_db_user" in Atlas Database Access and update MONGO_URI in .env.'
        );
      }
      console.error('Server startup failed:', err);
      process.exit(1);
    });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  if (!process.env.VERCEL) {
    process.exit(1);
  }
});

export default async function handler(req: Request, res: Response) {
  try {
    await ensureInitialized();
    return app(req, res);
  } catch (err) {
    console.error('Serverless request initialization failed:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}