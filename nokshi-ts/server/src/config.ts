import 'dotenv/config';
import { z } from 'zod';

const optStr = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().trim().optional()
);

const splitComma = (val: string): string[] =>
  val
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

// কমা-সেপারেটেড এক বা একাধিক URL ভ্যালিডেটর (যেমন: https://axymart.com,https://www.axymart.com)
const commaUrls = (fallback: string) =>
  z
    .string()
    .trim()
    .default(fallback)
    .refine(
      (val) => {
        const list = splitComma(val);
        return (
          list.length > 0 &&
          list.every((u) => {
            try {
              const parsed = new URL(u);
              return parsed.protocol === 'http:' || parsed.protocol === 'https:';
            } catch {
              return false;
            }
          })
        );
      },
      'সঠিক URL দিন (একাধিক হলে কমা দিয়ে আলাদা করুন)'
    );

// কমা-সেপারেটেড এক বা একাধিক অ্যাডমিন ইমেইল ভ্যালিডেটর
const commaEmails = z
  .string()
  .trim()
  .min(1, 'ADMIN_EMAIL সেট করা আবশ্যক')
  .transform((val) => splitComma(val).map((e) => e.toLowerCase()).join(','))
  .refine(
    (val) => {
      const list = splitComma(val);
      return list.length > 0 && list.every((email) => z.string().email().safeParse(email).success);
    },
    'সঠিক ADMIN_EMAIL দিন'
  );

const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

    // ডাটাবেজ ও সিকিউরিটি
    MONGO_URI: z.string().trim().min(1, 'MONGO_URI সেট করা আবশ্যক'),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET কমপক্ষে ৩২ অক্ষরের হতে হবে'),
    ADMIN_EMAIL: commaEmails,
    ADMIN_PASSWORD: optStr,
    COOKIE_DOMAIN: optStr,

    // ফ্রন্টএন্ড ও অ্যাডমিন পোর্টাল URL
    CLIENT_URL: commaUrls('http://localhost:3000'),
    ADMIN_URL: commaUrls('http://localhost:3001'),

    // AI কনফিগারেশন
    GEMINI_API_KEY: optStr,
    GROQ_API_KEY: optStr,
    ANTHROPIC_API_KEY: optStr,
    AI_MODEL: z.string().trim().min(1).default('gemini-2.5-flash'),

    // ইমেজ আপলোড (Cloudinary)
    CLOUDINARY_CLOUD: optStr,
    CLOUDINARY_API_KEY: optStr,
    CLOUDINARY_API_SECRET: optStr,

    // ইমেইল (SMTP) ও SMS গেটওয়ে
    SMTP_HOST: optStr,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: optStr,
    SMTP_PASS: optStr,
    SMS_API_URL: optStr,
    SMS_API_KEY: optStr,
    REPORT_HOUR: z.coerce.number().int().min(0).max(23).default(22),

    // Google OAuth
    GOOGLE_CLIENT_ID: optStr,

    // স্টোর ডিফল্ট ব্র্যান্ড, পেমেন্ট ও ডেলিভারি কনফিগ
    BRAND_NAME: z.string().trim().min(1).default('NOKSHI WEAR'),
    SUPPORT_PHONE: z.string().trim().default('01724247815'),
    BKASH_NO: z.string().trim().default('01724247815'),
    NAGAD_NO: z.string().trim().default('01724247815'),
    DELIVERY_DHAKA: z.coerce.number().min(0).default(80),
    DELIVERY_OUTSIDE: z.coerce.number().min(0).default(130),
    FREE_ABOVE: z.coerce.number().min(0).default(3000),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && /change_me|secret_123|example/i.test(data.JWT_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'Production পরিবেশে দুর্বল বা উদাহরণ JWT_SECRET ব্যবহার করা যাবে না',
      });
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const adminEmailList = splitComma(parsed.data.ADMIN_EMAIL);
const clientUrlList = splitComma(parsed.data.CLIENT_URL);
const adminUrlList = splitComma(parsed.data.ADMIN_URL);

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  adminEmails: adminEmailList,
  primaryAdminEmail: adminEmailList[0] || '',
  clientUrls: clientUrlList,
  adminUrls: adminUrlList,
  allowedOrigins: Array.from(new Set([...clientUrlList, ...adminUrlList])),
  hasAi: Boolean(
    parsed.data.GEMINI_API_KEY || parsed.data.GROQ_API_KEY || parsed.data.ANTHROPIC_API_KEY
  ),
  hasMail: Boolean(parsed.data.SMTP_HOST && parsed.data.SMTP_USER && parsed.data.SMTP_PASS),
  hasSms: Boolean(parsed.data.SMS_API_URL && parsed.data.SMS_API_KEY),
  hasCloudinary: Boolean(
    parsed.data.CLOUDINARY_CLOUD &&
      parsed.data.CLOUDINARY_API_KEY &&
      parsed.data.CLOUDINARY_API_SECRET
  ),
};