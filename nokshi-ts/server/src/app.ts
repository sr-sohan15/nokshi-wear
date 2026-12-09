import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config';
import { csrf, errorHandler } from './middleware';
import auth from './auth.route';
import products from './product.route';
import orders from './order.route';
import ai from './ai.route';
import reviews from './review.route';
import auto from './automation.route';
import coupons from './coupon.route';
import settings from './settings.route';

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: false }));

// কমা-সেপারেটেড একাধিক প্রোডাকশন, প্রিভিউ ও লোকাল ডোমেইন সাপোর্ট
const rawOrigins = [
  ...(env.CLIENT_URL ? env.CLIENT_URL.split(',') : []),
  ...(env.ADMIN_URL ? env.ADMIN_URL.split(',') : []),
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : []),
  'https://nokshi-wear-ruddy.vercel.app',
  'https://nokshi-admin.vercel.app',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
]
  .map((u) => u.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set(rawOrigins);

app.use(
  cors({
    origin: (origin, callback) => {
      // Postman, সার্ভার-টু-সার্ভার বা একই অরিজিন রিকোয়েস্ট অনুমতি পাবে
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, '');
      if (
        allowedOrigins.has(cleanOrigin) ||
        /^https:\/\/nokshi-[a-z0-9-]+\.vercel\.app$/i.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      // ডেভেলপমেন্ট মোডে লোকাল নেটওয়ার্ক (মোবাইল টেস্ট) অনুমতি পাবে
      if (
        process.env.NODE_ENV !== 'production' &&
        /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+$/.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Not allowed by CORS: ${cleanOrigin}`));
    },
    credentials: true,
  })
);

app.use(
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 350,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে, কিছুক্ষণ পর চেষ্টা করুন' },
  })
);

// ইমেজ সার্চের জন্য ৪MB এবং পলিসি/প্রোডাক্ট আপডেটের জন্য ১০০KB বডি লিমিট
app.use('/api/ai/imgsearch', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// লাইভ সার্ভার ও ডাটাবেজ হেলথ চেক
app.get('/api/health', (_req, res) => {
  const dbStates: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  res.json({
    ok: true,
    service: 'nokshi-api',
    db: dbStates[mongoose.connection.readyState] || 'unknown',
    uptimeSec: Math.round(process.uptime()),
  });
});

// AI ও ইমেজ সার্চ রাউট
app.use('/api/ai', ai);

// CSRF সুরক্ষিত কোর API রাউটসমূহ
app.use('/api', csrf);
app.use('/api/auth', auth);
app.use('/api/products', products);
app.use('/api/orders', orders);
app.use('/api/reviews', reviews);
app.use('/api/auto', auto);
app.use('/api/coupons', coupons);
app.use('/api/settings', settings);

app.use((_req, res) => {
  res.status(404).json({ error: 'অনুরোধকৃত এন্ডপয়েন্ট পাওয়া যায়নি' });
});

app.use(errorHandler);

export default app;