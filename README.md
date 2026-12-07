# নকশি (Nokshi) — Next.js + TypeScript + Tailwind + Express + MongoDB
## চালানো
1. `cd server && cp .env.example .env` → MONGO_URI, JWT_SECRET (৪৮+ র‍্যান্ডম), ADMIN_EMAIL, ANTHROPIC_API_KEY, CLOUDINARY_*, BKASH_NO/NAGAD_NO দিন
   `npm i && npm run dev` (http://localhost:5000)
2. `cd web && cp .env.example .env.local && npm i && npm run dev` (http://localhost:3000)
3. ADMIN_EMAIL দিয়ে রেজিস্টার করলে আপনি অ্যাডমিন → /admin
## নিরাপত্তা
bcrypt(12), httpOnly+SameSite=Strict কুকি, Zod ভ্যালিডেশন, rate limit, Helmet, CSRF হেডার, সার্ভার-সাইড দাম/স্টক যাচাই, রোল প্রতিবার DB থেকে, Cloudinary signed upload, লাইভে HTTPS বাধ্যতামূলক।

## AI অটোমেশন
- অ্যাডমিনে '✨ AI দিয়ে লিখুন' (বর্ণনা/ক্যাটাগরি/ট্যাগ), '📊 আজকের AI রিপোর্ট'; প্রতিদিন REPORT_HOUR (ঢাকা সময়) এ রিপোর্ট ইমেইল (SMTP লাগবে)
- ভুয়া অর্ডার স্কোর অর্ডার তালিকায়; চ্যাটে '📦 অর্ডার ট্র্যাক'; পণ্যে সাইজ সাজেশন; ফেলে যাওয়া কার্টের ইমেইল রিমাইন্ডার (লগইন করা ইউজার, ২ ঘণ্টা পরে)

## নতুন
সাইজ ভেরিয়েন্ট (অ্যাডমিনে `M:5, L:3`), ডেলিভারি চার্জ (.env DELIVERY_*), পণ্যের আলাদা পেজ, আমার অর্ডার, পাসওয়ার্ড রিসেট (/forgot), টোস্ট, স্কেলেটন, CSP।

## Google সাইন-ইন
Google Cloud Console → OAuth Client ID (Web) → Authorized JavaScript origins এ সাইটের ঠিকানা। server/.env এ GOOGLE_CLIENT_ID, web/.env.local এ NEXT_PUBLIC_GOOGLE_CLIENT_ID (একই মান)।
## কুপন, উইশলিস্ট, একাধিক ছবি, সর্টিং, ফুটার/পলিসি
অ্যাডমিনে কুপন; পণ্যে 🤍; ছবি একসাথে ৬টি পর্যন্ত; /policy এর লেখা নিজের নিয়মে বদলান।
