import { ErrorRequestHandler, Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ZodSchema } from 'zod';
import { env } from '../../server/src/config';
import { User } from '../../server/src/models';

export type Tok = { id: string; role: string; name: string };

declare global {
  namespace Express {
    interface Request {
      user?: Tok;
    }
  }
}

export const wrap =
  (fn: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

function extractToken(req: Request): string | null {
  if (req.cookies?.t && typeof req.cookies.t === 'string') {
    return req.cookies.t;
  }
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function verifySessionToken(token: string): Promise<Tok> {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
  }) as Tok & { iat: number };

  const u = await User.findById(decoded.id).select('pwdAt role name').lean();
  if (!u) {
    throw new Error('user not found');
  }

  // পাসওয়ার্ড বদলালে পুরনো সব সেশন স্বয়ংক্রিয়ভাবে বাতিল হবে
  if (u.pwdAt && decoded.iat * 1000 < new Date(u.pwdAt).getTime()) {
    throw new Error('old session');
  }

  return {
    id: decoded.id,
    role: u.role || decoded.role,
    name: u.name || decoded.name,
  };
}

// লগইন বাধ্যতামূলক রাউটের জন্য
export const auth: RequestHandler = wrap(async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'অনুগ্রহ করে লগইন করুন' });
      return;
    }
    req.user = await verifySessionToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ, আবার লগইন করুন' });
  }
});

// গেস্ট + লগইন করা উভয় ইউজারের রাউটের জন্য (যেমন: অর্ডার প্লেস)
export const optionalAuth: RequestHandler = wrap(async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      req.user = await verifySessionToken(token);
    }
  } catch {
    req.user = undefined;
  }
  next();
});

// অ্যাডমিন রোল যাচাই
export const admin: RequestHandler = wrap(async (req, res, next) => {
  if (!req.user?.id) {
    res.status(401).json({ error: 'লগইন করুন' });
    return;
  }
  const u = await User.findById(req.user.id).select('role').lean();
  if (u?.role === 'admin') {
    next();
    return;
  }
  res.status(403).json({ error: 'এই কাজের অনুমতি নেই' });
});

// ডাইনামিক Zod ভ্যালিডেশন (body, query বা params)
export const validate =
  (schema: ZodSchema, target: 'body' | 'query' | 'params' = 'body'): RequestHandler =>
  (req, res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        error: firstIssue?.message || 'তথ্য সঠিকভাবে পূরণ করুন',
      });
      return;
    }
    if (target === 'body') {
      req.body = parsed.data;
    }
    next();
  };

// CSRF সুরক্ষা (GET/HEAD/OPTIONS ও Bearer রিকোয়েস্ট সাপোর্টসহ)
export const csrf: RequestHandler = (req, res, next) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    next();
    return;
  }
  if (
    req.get('x-requested-with') === 'fetch' ||
    req.get('authorization')?.startsWith('Bearer ')
  ) {
    next();
    return;
  }
  res.status(403).json({ error: 'Blocked by CSRF protection' });
};

// সেন্ট্রালাইজড ডাইনামিক এরর হ্যান্ডলার
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) return;

  // ভুল MongoDB ObjectId (যেমন: /api/products/invalid-id)
  if (err?.name === 'CastError') {
    res.status(400).json({ error: 'অবৈধ আইডি বা অনুরোধ ফরম্যাট' });
    return;
  }

  // ডুপ্লিকেট কী এরর (যেমন: একই ইমেইল বা কুপন কোড)
  if (err?.code === 11000) {
    const dupField = Object.keys(err.keyPattern || {})[0];
    const msg =
      dupField === 'email'
        ? 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে'
        : dupField === 'code'
          ? 'এই কুপন কোডটি আগেই তৈরি করা হয়েছে'
          : 'এই তথ্যটি আগেই সংরক্ষিত আছে';
    res.status(409).json({ error: msg });
    return;
  }

  // Mongoose স্কিমা ভ্যালিডেশন এরর
  if (err?.name === 'ValidationError') {
    const firstMsg = Object.values(err.errors || {})[0] as { message?: string } | undefined;
    res.status(400).json({ error: firstMsg?.message || 'প্রদত্ত তথ্য সঠিক নয়' });
    return;
  }

  // JWT এরর
  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    res.status(401).json({ error: 'সেশন অবৈধ, অনুগ্রহ করে আবার লগইন করুন' });
    return;
  }

  const status = typeof err?.status === 'number' ? err.status : 500;
  if (status >= 500) {
    console.error('[Server Error]:', err);
  }

  res.status(status).json({
    error: status < 500 && err?.message ? err.message : 'সার্ভারে সাময়িক সমস্যা হয়েছে',
  });
};