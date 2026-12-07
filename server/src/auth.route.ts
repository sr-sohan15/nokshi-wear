import { CookieOptions, Response, Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from './config';
import { Settings, User } from './models';
import { Tok, auth, validate, wrap } from './middleware';
import { send as sendMail } from './notify';

const r = Router();

const lim = rateLimit({
  windowMs: 15 * 60_000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'অনেকবার চেষ্টা হয়েছে, কিছুক্ষণ পরে আবার চেষ্টা করুন' },
});

const regSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে').max(100),
});

const logSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(100),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^01[3-9]\d{8}$/, 'সঠিক মোবাইল নম্বর দিন')
    .or(z.literal(''))
    .optional(),
  address: z.string().trim().max(300).optional(),
  zone: z.enum(['dhaka', 'outside']).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(100),
  newPassword: z.string().min(8, 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে').max(100),
});

const DUMMY_HASH = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali';
const isProd = env.NODE_ENV === 'production';

const cookieOpts: CookieOptions = {
  httpOnly: true,
  sameSite: isProd ? 'none' : 'lax',
  secure: isProd,
  path: '/',
  ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
};

// একাধিক কমা-সেপারেটেড অ্যাডমিন ইমেইল সাপোর্ট
const adminEmailSet = new Set(
  (env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

const isAdminEmail = (email?: string | null) =>
  Boolean(email && adminEmailSet.has(email.trim().toLowerCase()));

const isFromAdminPortal = (req: { headers: Record<string, unknown> }) => {
  const portalHeader = String(req.headers['x-portal'] || '').toLowerCase();
  const origin = String(req.headers.origin || '').toLowerCase().replace(/\/$/, '');
  const adminOrigins = (process.env.ADMIN_URL || 'http://localhost:3001')
    .split(',')
    .map((u) => u.trim().toLowerCase().replace(/\/$/, ''))
    .filter(Boolean);

  return portalHeader === 'admin' || (origin !== '' && adminOrigins.includes(origin));
};

async function getBrandMeta() {
  try {
    const s = await Settings.findOne({ key: 'default' }).lean();
    return {
      brandName: (s?.brandName || 'NOKSHI WEAR').trim(),
      supportPhone: (s?.supportPhone || s?.whatsappNumber || '01724247815').trim(),
      clientUrl: (env.CLIENT_URL || s?.siteUrl || 'http://localhost:3000')
        .split(',')[0]
        .trim()
        .replace(/\/$/, ''),
      adminUrl: (process.env.ADMIN_URL || 'http://localhost:3001')
        .split(',')[0]
        .trim()
        .replace(/\/$/, ''),
    };
  } catch {
    return {
      brandName: 'NOKSHI WEAR',
      supportPhone: '01724247815',
      clientUrl: (env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, ''),
      adminUrl: (process.env.ADMIN_URL || 'http://localhost:3001').split(',')[0].trim().replace(/\/$/, ''),
    };
  }
}

interface AuthUserShape {
  _id?: unknown;
  id?: string;
  name: string;
  email?: string | null;
  role: string;
  phone?: string;
  address?: string;
  zone?: string;
}

const sendAuthSession = (res: Response, u: AuthUserShape) => {
  const userId = u.id ?? String(u._id ?? '');
  const tokenPayload: Tok = { id: userId, name: u.name, role: u.role };
  const token = jwt.sign(tokenPayload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '7d',
  });

  res.cookie('t', token, { ...cookieOpts, maxAge: 7 * 864e5 });
  res.json({
    token,
    user: {
      ...tokenPayload,
      email: u.email ?? undefined,
      phone: u.phone ?? undefined,
      address: u.address ?? undefined,
      zone: u.zone ?? 'outside',
    },
  });
};

// ১. নতুন অ্যাকাউন্ট নিবন্ধন
r.post(
  '/register',
  lim,
  validate(regSchema),
  wrap(async (req, res) => {
    const { name, email, password } = req.body as z.infer<typeof regSchema>;
    if (await User.exists({ email })) {
      res.status(409).json({ error: 'এই ইমেইল আগেই নিবন্ধিত আছে' });
      return;
    }

    const role = isAdminEmail(email) ? 'admin' : 'user';
    try {
      const created = await User.create({
        name,
        email,
        password: await bcrypt.hash(password, 12),
        role,
      });
      sendAuthSession(res, created);
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        res.status(409).json({ error: 'এই ইমেইল আগেই নিবন্ধিত আছে' });
        return;
      }
      throw err;
    }
  })
);

// ২. ইমেইল ও পাসওয়ার্ড লগইন
r.post(
  '/login',
  lim,
  validate(logSchema),
  wrap(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof logSchema>;
    const u = await User.findOne({ email }).select('+password');
    const ok = await bcrypt.compare(password, u?.password ?? DUMMY_HASH);

    if (!u || !ok) {
      res.status(401).json({ error: 'ইমেইল বা পাসওয়ার্ড ভুল' });
      return;
    }

    if (isAdminEmail(u.email) && u.role !== 'admin') {
      u.role = 'admin';
      await u.save();
    }

    sendAuthSession(res, u);
  })
);

// ৩. লগআউট
r.post('/logout', (_q, res) => {
  res.clearCookie('t', cookieOpts);
  res.json({ ok: true });
});

// ৪. বর্তমান লগইন ইউজারের তথ্য (কুকি অথবা Bearer টোকেন)
r.get(
  '/me',
  wrap(async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const raw = req.cookies?.t || bearerToken;

      if (!raw) {
        res.json({ user: null });
        return;
      }

      const decoded = jwt.verify(raw, env.JWT_SECRET, { algorithms: ['HS256'] }) as Tok & {
        iat: number;
      };
      const u = await User.findById(decoded.id).select('name email role phone address zone pwdAt');

      if (!u || (u.pwdAt && decoded.iat * 1000 < u.pwdAt.getTime())) {
        throw new Error('session expired');
      }

      if (isAdminEmail(u.email) && u.role !== 'admin') {
        u.role = 'admin';
        await u.save();
      }

      res.json({
        user: {
          id: String(u._id),
          name: u.name,
          email: u.email ?? undefined,
          role: u.role,
          phone: u.phone ?? undefined,
          address: u.address ?? undefined,
          zone: u.zone ?? 'outside',
        },
      });
    } catch {
      res.json({ user: null });
    }
  })
);

// ৫. ইউজার প্রোফাইল ও ডিফল্ট ঠিকানা আপডেট
r.patch(
  '/profile',
  auth,
  validate(profileSchema),
  wrap(async (req, res) => {
    const incoming = req.body as z.infer<typeof profileSchema>;
    const updates: Record<string, unknown> = {};

    if (incoming.name !== undefined) updates.name = incoming.name;
    if (incoming.phone !== undefined) updates.phone = incoming.phone;
    if (incoming.address !== undefined) updates.address = incoming.address;
    if (incoming.zone !== undefined) updates.zone = incoming.zone;

    const updated = await User.findByIdAndUpdate(
      req.user!.id,
      { $set: updates },
      { new: true }
    ).select('name email role phone address zone');

    if (!updated) {
      res.status(404).json({ error: 'ইউজার পাওয়া যায়নি' });
      return;
    }

    res.json({
      ok: true,
      user: {
        id: String(updated._id),
        name: updated.name,
        email: updated.email ?? undefined,
        role: updated.role,
        phone: updated.phone ?? undefined,
        address: updated.address ?? undefined,
        zone: updated.zone ?? 'outside',
      },
    });
  })
);

// ৬. লগইন অবস্থায় পাসওয়ার্ড পরিবর্তন
r.patch(
  '/password',
  auth,
  lim,
  validate(changePasswordSchema),
  wrap(async (req, res) => {
    const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
    const u = await User.findById(req.user!.id).select('+password');

    if (!u || !(await bcrypt.compare(currentPassword, u.password ?? DUMMY_HASH))) {
      res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়' });
      return;
    }

    u.password = await bcrypt.hash(newPassword, 12);
    u.pwdAt = new Date();
    await u.save();

    sendAuthSession(res, u);
  })
);

const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

// ৭. পাসওয়ার্ড রিসেট রিকোয়েস্ট (ডাইনামিক ব্র্যান্ড ও অ্যাডমিন পোর্টাল সুরক্ষাসহ)
r.post(
  '/forgot',
  lim,
  validate(z.object({ email: z.string().trim().email().toLowerCase() })),
  wrap(async (req, res) => {
    const u = await User.findOne({ email: req.body.email });
    let devToken: string | undefined;

    if (u && u.email) {
      const adminAccount = isAdminEmail(u.email) || u.role === 'admin';

      if (adminAccount && !isFromAdminPortal(req)) {
        res.status(403).json({
          error: 'অ্যাডমিন অ্যাকাউন্টের পাসওয়ার্ড শুধুমাত্র অ্যাডমিন পোর্টাল থেকে রিসেট করা যাবে।',
        });
        return;
      }

      const token = crypto.randomBytes(32).toString('hex');
      await User.updateOne(
        { _id: u._id },
        { resetHash: sha(token), resetExp: new Date(Date.now() + 30 * 60_000) }
      );

      const meta = await getBrandMeta();
      const customerResetLink = `${meta.clientUrl}/reset?token=${token}`;

      const subject = adminAccount
        ? `${meta.brandName} ERP — অ্যাডমিন পাসওয়ার্ড রিসেট টোকেন`
        : `${meta.brandName} — পাসওয়ার্ড রিসেট`;

      const bodyText = adminAccount
        ? `${meta.brandName} অ্যাডমিন কনসোলের পাসওয়ার্ড পরিবর্তন করতে নিচের সিকিউরিটি টোকেনটি কপি করে অ্যাডমিন পোর্টালে বসান (৩০ মিনিট বৈধ):\n\n${token}\n\nঅ্যাডমিন পোর্টাল: ${meta.adminUrl}\nআপনি এই অনুরোধ না করে থাকলে ইমেইলটি উপেক্ষা করুন।`
        : `প্রিয় ${u.name},\n\nআপনার ${meta.brandName} অ্যাকাউন্টের পাসওয়ার্ড বদলাতে এই লিংকে যান (৩০ মিনিট বৈধ):\n${customerResetLink}\n\nসহায়তার জন্য কল করুন: ${meta.supportPhone}\nআপনি না চাইলে ইমেইলটি উপেক্ষা করুন।`;

      const sent = await sendMail(u.email, subject, bodyText).catch(() => false);

      if (!sent && !isProd) {
        console.log('RESET LINK / TOKEN:', adminAccount ? token : customerResetLink);
        devToken = token;
      }
    }

    res.json({
      ok: true,
      message: 'পাসওয়ার্ড রিসেট নির্দেশনা পাঠানো হয়েছে।',
      ...(devToken ? { token: devToken } : {}),
    });
  })
);

// ৮. টোকেন দিয়ে নতুন পাসওয়ার্ড সেট করা
r.post(
  '/reset',
  lim,
  validate(
    z.object({
      token: z.string().regex(/^[a-f0-9]{64}$/),
      password: z.string().min(8, 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে').max(100),
    })
  ),
  wrap(async (req, res) => {
    const u = await User.findOne({
      resetHash: sha(req.body.token),
      resetExp: { $gt: new Date() },
    });

    if (!u) {
      res.status(400).json({ error: 'লিংকটি ভুল বা মেয়াদ শেষ হয়ে গেছে' });
      return;
    }

    if ((isAdminEmail(u.email) || u.role === 'admin') && !isFromAdminPortal(req)) {
      res.status(403).json({
        error: 'অ্যাডমিন অ্যাকাউন্টের পাসওয়ার্ড শুধুমাত্র অ্যাডমিন পোর্টাল থেকে পরিবর্তনযোগ্য।',
      });
      return;
    }

    await User.updateOne(
      { _id: u._id },
      {
        password: await bcrypt.hash(req.body.password, 12),
        pwdAt: new Date(),
        $unset: { resetHash: 1, resetExp: 1 },
      }
    );

    sendAuthSession(res, u);
  })
);

// ৯. Google One-Tap / OAuth লগইন
const gclient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;

r.post(
  '/google',
  lim,
  validate(z.object({ credential: z.string().min(20).max(4000) })),
  wrap(async (req, res) => {
    if (!gclient) {
      res.status(503).json({ error: 'Google লগইন চালু নেই' });
      return;
    }

    let p: TokenPayload | undefined;
    try {
      p = (
        await gclient.verifyIdToken({
          idToken: req.body.credential,
          audience: env.GOOGLE_CLIENT_ID,
        })
      ).getPayload();
    } catch {
      res.status(401).json({ error: 'Google যাচাই ব্যর্থ' });
      return;
    }

    if (!p?.email || !p.email_verified) {
      res.status(401).json({ error: 'Google ইমেইল যাচাই করা নেই' });
      return;
    }

    const email = p.email.toLowerCase();
    let u = await User.findOne({ email });

    if (!u) {
      u = await User.create({
        name: (p.name ?? email.split('@')[0]).slice(0, 60),
        email,
        password: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 12),
        role: isAdminEmail(email) ? 'admin' : 'user',
      });
    } else if (isAdminEmail(email) && u.role !== 'admin') {
      u.role = 'admin';
      await u.save();
    }

    sendAuthSession(res, u);
  })
);

export default r;