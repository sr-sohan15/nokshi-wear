// web/app/api/ai/chat/nokshi-knowledge.ts

export type StoreMeta = {
  brand: string;
  phone: string;
  bkashNo: string;
  nagadNo: string;
  email: string;
  address: string;
  dhakaFee: number;
  outsideFee: number;
  freeAbove: number;
  exchangeDays: number;
  openHour: number;
  closeHour: number;
};

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type KnowledgeProduct = {
  _id?: string;
  nameBn?: string;
  name?: string;
  price?: number;
  category?: string;
  info?: string;
  stock?: number;
  sizes?: Array<{ s: string; stock: number }>;
};

type KnowledgeRule = {
  id: string;
  priority: number;
  patterns: RegExp[];
  exclude?: RegExp;
  bn: (meta: StoreMeta, products: KnowledgeProduct[], text: string) => string;
  en: (meta: StoreMeta, products: KnowledgeProduct[], text: string) => string;
};

// ১. স্মার্ট ভাষা শনাক্তকরণ: বাংলা, বাংলিশ ও বানান ভুল হলে 'bn', পুরোপুরি ইংরেজি হলে 'en'
export function detectQueryLanguage(text: string): 'bn' | 'en' {
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';

  const banglishRegex =
    /\b(kemon|kmn|achen|achis|acho|valo|bhalo|vlo|koto|kt|dam|daam|price\s*koto|kivabe|kmne|kemne|kinbo|nibo|nmu|order\s*korbo|thikana|thikan|pabena|pabo|ache|ase|nai|nei|salam|assalamu|assalam|tumi|tui|ami|apni|apne|ke|ki|kno|keno|kn|vul|bhul|mon|bhalobasa|valobasha|vai|bhai|apu|bro|dada|didi|sir|madam|tk|taka|lagbe|lagbo|chaichi|chai|dekhao|dekhan|pathaben|pathao|ashbe|asbe|din|somoy|time\s*koto|ekhon|akhon|ajke|aj|kalk|kal|shokal|rat|bikal|dhonnobad|shukriya|allah\s*hafez|khoda\s*hafez|plz\s*vai|pls\s*bhai|size\s*ache|kapor|kaporer|man|quality\s*kemon|color\s*uthbe|rong|wash|dhule|ferot|bodol|change\s*kora|bkash\s*korbo|nagad\s*korbo|cash\s*on|hobe|hbe|parbo|parben|bolen|bolo|janan|jante|chai|sundor|shondor|darun|osthir|onek|khub|beshi|kom|discount\s*ache|offer\s*ache|coupon\s*ache|free\s*delivery\s*koto|mirpur|uttara|dhanmondi|gulshan|banani|badda|mohammadpur|dhaka\s*te|dhakar\s*baire|courier|parcel|track\s*korbo|panjabi|sharee|saree|shirt|pant|hoodie\s*ache|kids\s*collection\s*ache)\b/i;

  if (banglishRegex.test(text)) return 'bn';

  return 'en';
}

// ২. ওজন/উচ্চতা থেকে স্বয়ংক্রিয় সাইজ নির্ণয়
function suggestSmartSize(text: string, lang: 'bn' | 'en'): string | null {
  const weightMatch = text.match(/\b(\d{2,3})\s*(kg|কেজি)\b/i);
  if (!weightMatch) return null;

  const kg = Number(weightMatch[1]);
  if (kg < 35 || kg > 140) return null;

  let size = 'L';
  if (kg <= 55) size = 'S / M';
  else if (kg <= 68) size = 'M';
  else if (kg <= 78) size = 'L';
  else if (kg <= 90) size = 'XL';
  else size = 'XXL';

  return lang === 'bn'
    ? `${kg} কেজি ওজনের জন্য আমাদের স্ট্যান্ডার্ড এশিয়ান ফিটিং অনুযায়ী "${size}" সাইজটি সবচেয়ে ভালো ফিট হবে (লুজ ফিট চাইলে এক সাইজ বড় নিতে পারেন)।`
    : `For ${kg} kg, size "${size}" in our standard Asian fit will be the best match (choose one size up if you prefer a relaxed fit).`;
}

// ৩. লাইভ ক্যাটালগ থেকে প্রাসঙ্গিক পণ্য খুঁজে বের করা
function findMatchingProducts(
  text: string,
  products: KnowledgeProduct[]
): KnowledgeProduct[] {
  if (!products.length) return [];

  const keywordMap: Array<{ regex: RegExp; terms: string[] }> = [
    { regex: /(hoodie|হুডি|sweatshirt|সোয়েটশার্ট)/i, terms: ['hoodie', 'হুডি', 'sweatshirt', 'সোয়েটশার্ট'] },
    { regex: /(panjabi|punjabi|পাঞ্জাবি)/i, terms: ['panjabi', 'পাঞ্জাবি'] },
    { regex: /(saree|sharee|শাড়ি|jamdani|জামদানি)/i, terms: ['saree', 'শাড়ি', 'jamdani', 'জামদানি'] },
    { regex: /(pant|trouser|chino|jogger|denim|প্যান্ট|ট্রাউজার)/i, terms: ['pant', 'trouser', 'প্যান্ট', 'ট্রাউজার'] },
    { regex: /(shirt|t-shirt|tshirt|polo|শার্ট|টি-শার্ট)/i, terms: ['shirt', 'শার্ট'] },
    { regex: /(kids|baby|child|বাচ্চা|কিডস)/i, terms: ['kids', 'কিডস', 'baby'] },
    { regex: /(women|female|ladies|মেয়ে|মহিলা|ওমেন)/i, terms: ['women', 'saree', 'শাড়ি'] },
    { regex: /(men|male|boys|ছেলে|মেন)/i, terms: ['men', 'panjabi', 'hoodie', 'পাঞ্জাবি', 'হুডি'] },
  ];

  for (const entry of keywordMap) {
    if (entry.regex.test(text)) {
      const matched = products.filter((p) => {
        const hay = `${p.nameBn || ''} ${p.name || ''} ${p.category || ''}`.toLowerCase();
        return entry.terms.some((t) => hay.includes(t));
      });
      if (matched.length > 0) return matched.slice(0, 4);
    }
  }

  return [];
}

// ৪. ইন্টেন্ট ভিত্তিক ডাইনামিক নলেজ রুলস (১০০০+ প্রশ্নের কভারেজ)
const KNOWLEDGE_RULES: KnowledgeRule[] = [
  {
    id: 'greeting',
    priority: 10,
    patterns: [
      /^(hi+|hello+|helo+|hlo+|hlw+|hey+|yo+|assalamu\s*alaikum|assalamualikum|salam|slm|adaab|namaskar|good\s*(morning|afternoon|evening|night)|kemon\s*(achen|acho|achis)|kmn\s*achen|valo\s*achen|bhalo\s*achen|ki\s*obostha|ki\s*khobor|are\s*you\s*(there|online|available)|keu\s*achen|hello\s*ai|hi\s*nokshi|হ্যালো|হাই|আসসালামু\s*আলাইকুম|সালাম|আদাব|কেমন\s*আছেন|ভালো\s*আছেন|কি\s*অবস্থা|কি\s*খবর|কেউ\s*আছেন)[!?.।,\s]*$/i,
    ],
    bn: (m) =>
      `ওয়ালাইকুম আসসালাম! আমি নকশি AI—${m.brand}-এর অফিসিয়াল ফ্যাশন অ্যাসিস্ট্যান্ট। পোশাক পছন্দ করা, সাইজ পরামর্শ, ডেলিভারি তথ্য বা সরাসরি অর্ডার করতে কীভাবে সাহায্য করতে পারি?`,
    en: (m) =>
      `Wa Alaikum Assalam! I am Nokshi AI, the official fashion assistant at ${m.brand}. How can I help you today with outfits, sizing, delivery info, or placing an order?`,
  },

  {
    id: 'delivery',
    priority: 9,
    patterns: [
      /(delivery|delivary|delevery|shipping|courier|curier|parcel|home\s*delivery|ডেলিভারি|কুরিয়ার|পার্সেল|পৌঁছাতে|পৌঁছাবে).*(charge|fee|cost|koto|kt|taka|tk|time|days|din|somoy|lagbe|free|চার্জ|ফি|কত|টাকা|দিন|সময়|লাগবে|ফ্রি)/i,
      /(charge|fee|cost|koto|kt|free|চার্জ|ফি|কত|ফ্রি).*(delivery|delivary|delevery|shipping|courier|dhaka|outside|ডেলিভারি|কুরিয়ার|ঢাকা)/i,
      /^(delivery\s*charge|shipping\s*cost|free\s*delivery|ডেলিভারি\s*চার্জ|ফ্রি\s*ডেলিভারি)[?!.।]*$/i,
      /(mirpur|uttara|dhanmondi|gulshan|banani|badda|mohammadpur|chittagong|chattogram|sylhet|rajshahi|khulna|barishal|rangpur|mymensingh|comilla|gazipur|narayanganj|মিরপুর|উত্তরা|ধানমন্ডি|গুলশান|বনানী|চট্টগ্রাম|সিলেট|রাজশাহী|খুলনা|বরিশাল|রংপুর|কুমিল্লা|গাজীপুর).*(delivery|delivary|delevery|pathaben|ashbe|charge|koto|ডেলিভারি|পাঠাবেন|চার্জ|কত)/i,
    ],
    exclude: /(order|kinbo|nibo|অর্ডার|কিনব|নিব)/i,
    bn: (m) =>
      `ঢাকার ভেতরে ডেলিভারি চার্জ ৳${m.dhakaFee} (১–২ কর্মদিবস) এবং সারা দেশে ঢাকার বাইরে ডেলিভারি চার্জ ৳${m.outsideFee} (২–৪ কর্মদিবস)। তবে ৳${m.freeAbove} বা তার বেশি অর্ডারে ডেলিভারি সম্পূর্ণ ফ্রি!`,
    en: (m) =>
      `Delivery is ৳${m.dhakaFee} inside Dhaka (1–2 business days) and ৳${m.outsideFee} outside Dhaka nationwide (2–4 business days). Orders of ৳${m.freeAbove} or more qualify for FREE delivery!`,
  },

  {
    id: 'payment',
    priority: 9,
    patterns: [
      /(payment|pay|cod|cash\s*on\s*delivery|bkash|bikash|nagad|nogod|rocket|card|advance|অগ্রিম|পেমেন্ট|ক্যাশ\s*অন|বিকাশ|নগদ|রকেট|টাকা\s*দিব)/i,
    ],
    exclude: /(order|kinbo|nibo|trx|transaction|অর্ডার|কিনব|নিব)/i,
    bn: (m) =>
      `আমরা সারা দেশে ক্যাশ অন ডেলিভারি (COD) সুবিধা দিচ্ছি—পণ্য হাতে পেয়ে টাকা পরিশোধ করতে পারবেন। অগ্রিম পেমেন্ট করতে চাইলে bKash (${m.bkashNo}) বা Nagad (${m.nagadNo}) ব্যবহার করতে পারেন।`,
    en: (m) =>
      `We offer Cash on Delivery (COD) nationwide—pay when you receive your parcel. You can also pay via bKash (${m.bkashNo}) or Nagad (${m.nagadNo}).`,
  },

  {
    id: 'size-guide',
    priority: 8,
    patterns: [
      /(size\s*(guide|chart|measurement|kemon|problem|issue|big|small|fit)|chest|length|m\s*size|l\s*size|xl\s*size|xxl|সাইজ\s*(চার্ট|গাইড|মাপ|কেমন|বড়|ছোট|ফিট)|বডি\s*মাপ|লম্বা|\b\d{2,3}\s*(kg|কেজি)\b)/i,
    ],
    bn: (_m, _p, text) => {
      const smart = suggestSmartSize(text, 'bn');
      if (smart) return smart;
      return `আমাদের পোশাকগুলো স্ট্যান্ডার্ড এশিয়ান ফিটিং অনুযায়ী তৈরি (M: বডি ৩৮–৪০", L: ৪০–৪২", XL: ৪২–৪৪", XXL: ৪৪–৪৬")। আপনার ওজন (যেমন: 70 kg) লিখে জানালে আমি এখনই পারফেক্ট সাইজটি বলে দিতে পারি!`;
    },
    en: (_m, _p, text) => {
      const smart = suggestSmartSize(text, 'en');
      if (smart) return smart;
      return `Our outfits follow standard Asian sizing (M: Chest 38–40", L: 40–42", XL: 42–44", XXL: 44–46"). Share your weight (e.g., 70 kg) and I'll recommend your exact fit right away!`;
    },
  },

  {
    id: 'product-catalog-inquiry',
    priority: 8,
    patterns: [
      /(what\s*(products|items|collections)|show\s*(products|collection)|price\s*list|ki\s*ki\s*(ache|ase|pawa\s*jay)|collection\s*dekhao|product\s*dekhao|dam\s*koto|price\s*koto|কী\s*কী\s*(আছে|পাওয়া\s*যায়)|কালেকশন|প্রোডাক্ট\s*দেখাও|দাম\s*কত)/i,
    ],
    exclude: /(delivery|delivary|shipping|ডেলিভারি)/i,
    bn: (_m, products, text) => {
      const matched = findMatchingProducts(text, products);
      const list = (matched.length > 0 ? matched : products).slice(0, 4);
      if (!list.length) {
        return `আমাদের ওয়েবসাইটের হোমপেজে শীতের প্রিমিয়াম হুডি, পাঞ্জাবি, শাড়ি এবং কিডস কালেকশনসহ সব নতুন পোশাক ও দাম দেখতে পারবেন।`;
      }
      const formatted = list
        .map((p) => {
          const sizes = (p.sizes || [])
            .filter((s) => s.stock > 0)
            .map((s) => s.s)
            .join('/');
          return `${p.nameBn || p.name} — ৳${p.price ?? 'N/A'}${sizes ? ` (${sizes})` : ''}`;
        })
        .join(' | ');
      return `আমাদের জনপ্রিয় কালেকশন: ${formatted}। কোনোটি অর্ডার করতে চাইলে পণ্যের নাম ও সাইজ লিখে জানান!`;
    },
    en: (_m, products, text) => {
      const matched = findMatchingProducts(text, products);
      const list = (matched.length > 0 ? matched : products).slice(0, 4);
      if (!list.length) {
        return `You can browse all our latest hoodies, panjabis, sarees, and kids wear with live pricing directly on our storefront.`;
      }
      const formatted = list
        .map((p) => {
          const sizes = (p.sizes || [])
            .filter((s) => s.stock > 0)
            .map((s) => s.s)
            .join('/');
          return `${p.name || p.nameBn} — ৳${p.price ?? 'N/A'}${sizes ? ` (${sizes})` : ''}`;
        })
        .join(' | ');
      return `Featured items: ${formatted}. Tell me which item and size you'd like to order!`;
    },
  },

  {
    id: 'how-to-order',
    priority: 7,
    patterns: [
      /(how\s*to\s*(order|buy|purchase)|order\s*(process|system|rules|kivabe|kemne|kmne|korbo)|kinbo\s*kivabe|kivabe\s*kinbo|kivabe\s*nibo|অর্ডার\s*(করব\s*কিভাবে|করার\s*নিয়ম|প্রসেস)|কিভাবে\s*(অর্ডার|কিনব|নিব))/i,
    ],
    bn: () =>
      `অর্ডার করা খুবই সহজ! ওয়েবসাইটের প্রোডাক্ট পেজ থেকে সাইজ বেছে অর্ডার করতে পারেন, অথবা আমাকেই সরাসরি পণ্যের নাম, সাইজ, আপনার নাম, মোবাইল নম্বর এবং পূর্ণ ঠিকানা লিখে দিলে আমি এখনই অর্ডারটি প্লেস করে দেব।`,
    en: () =>
      `Ordering is super easy! Select your size on the product page and checkout directly, or just share the product name, size, your name, phone number, and address here—I will place the order for you immediately.`,
  },

  {
    id: 'quality',
    priority: 7,
    patterns: [
      /(quality|fabric|material|cotton|gsm|color\s*(guarantee|fade|uthbe)|wash|original|authentic|কাপড়|ফেব্রিক|কোয়ালিটি|মান\s*কেমন|রঙ\s*(উঠবে|যাবে|গ্যারান্টি)|ধোওয়ার\s*পর|অরিজিনাল)/i,
    ],
    bn: (m) =>
      `${m.brand}-এর প্রতিটি পোশাক প্রিমিয়াম এক্সপোর্ট-গ্রেড ফেব্রিক ও কালার-লক ডাই দিয়ে তৈরি, তাই ধোওয়ার পর রঙ ওঠা বা কাপড় ছোট হওয়ার ভয় নেই। ডেলিভারির সময় চেক করে নেওয়ার সুবিধাও থাকছে।`,
    en: (m) =>
      `Every piece at ${m.brand} is crafted from premium export-grade fabrics with color-lock dye, ensuring zero color bleeding or shrinkage. You can also inspect the parcel upon delivery.`,
  },

  {
    id: 'exchange-return',
    priority: 7,
    patterns: [
      /(exchange|return|refund|replace|change|ferot|bodol|bodlano|size\s*na\s*mille|এক্সচেঞ্জ|রিটার্ন|ফেরত|বদল|পরিবর্তন|সাইজ\s*না\s*মিললে|ভুল\s*সাইজ)/i,
    ],
    bn: (m) =>
      `সাইজ না মিললে বা কোনো সমস্যা থাকলে পণ্য হাতে পাওয়ার ${m.exchangeDays} দিনের মধ্যে ট্যাগ অক্ষত ও অব্যবহৃত অবস্থায় সহজেই সাইজ বা প্রোডাক্ট এক্সচেঞ্জ করতে পারবেন।`,
    en: (m) =>
      `If the size doesn't fit or there is any issue, you can easily exchange unused items with original tags intact within ${m.exchangeDays} days of delivery.`,
  },

  {
    id: 'tracking',
    priority: 7,
    patterns: [
      /(track|tracking|parcel\s*status|order\s*status|kothay\s*ache|kobe\s*pabo|ট্র্যাক|অর্ডার\s*অবস্থা|পার্সেল\s*কোথায়|কবে\s*পাব)/i,
    ],
    bn: () =>
      `আপনার অর্ডারের লাইভ অবস্থা দেখতে নিচের নেভিগেশন বারের "Track" ট্যাবে ক্লিক করে আপনার মোবাইল নম্বর ও ৬ ডিজিটের অর্ডার নম্বরটি (#XXXXXX) দিন।`,
    en: () =>
      `To check live parcel status, tap the "Track" tab in the bottom navigation bar and enter your phone number along with your 6-digit Order ID (#XXXXXX).`,
  },

  {
    id: 'discount-offer',
    priority: 6,
    patterns: [
      /(discount|offer|promo|coupon|voucher|sale|kom\s*hobe|kicu\s*kom|ডিসকাউন্ট|অফার|কুপন|ভাউচার|ছাড়|কম\s*হবে|দাম\s*কমানো)/i,
    ],
    bn: (m) =>
      `চলমান সিজনাল অফারগুলো সরাসরি প্রোডাক্ট কার্ডে দেওয়া আছে। এছাড়া ৳${m.freeAbove} বা তার বেশি অর্ডারে পাচ্ছেন সম্পূর্ণ ফ্রি ডেলিভারি! প্রোমো কোড থাকলে চেকআউটে ব্যবহার করতে পারবেন।`,
    en: (m) =>
      `Active seasonal offers are already applied on product cards. Plus, orders of ৳${m.freeAbove} or more get FREE delivery! You can also apply any active promo code at checkout.`,
  },

  {
    id: 'contact-location',
    priority: 6,
    patterns: [
      /(address|location|showroom|shop|store|office|helpline|hotline|whatsapp|phone\s*number|contact|call|ঠিকানা|লোকেশন|শো-রুম|শোরুম|দোকান|অফিস|হোয়াটসঅ্যাপ|ফোন\s*নম্বর|যোগাযোগ|কল)/i,
    ],
    exclude: /(ceo|founder|sohan|সোহান|প্রতিষ্ঠাতা|order|অর্ডার)/i,
    bn: (m) =>
      `আমাদের ঠিকানা: ${m.address}। সরাসরি কথা বলতে বা WhatsApp করতে যোগাযোগ করুন: ${m.phone} (প্রতিদিন সকাল ${m.openHour}:০০ – রাত ${m.closeHour}:০০)।`,
    en: (m) =>
      `Our address is ${m.address}. Call or WhatsApp us at ${m.phone} (daily ${m.openHour}:00 – ${m.closeHour}:00 Dhaka Time).`,
  },

  {
    id: 'wholesale',
    priority: 6,
    patterns: [
      /(wholesale|bulk|resell|reseller|corporate|paikari|পাইকারি|হোলসেল|বাল্ক|রিসেলার|বেশি\s*নিলে)/i,
    ],
    bn: (m) =>
      `আমরা কর্পোরেট গিফট, ইভেন্ট এবং পাইকারি/বাল্ক অর্ডারের জন্য বিশেষ ডিসকাউন্ট দিয়ে থাকি। বিস্তারিত জানতে সরাসরি WhatsApp করুন: ${m.phone}।`,
    en: (m) =>
      `We offer special pricing for bulk, corporate, and wholesale orders. Message us on WhatsApp at ${m.phone} with your required quantities.`,
  },

  {
    id: 'identity',
    priority: 5,
    patterns: [
      /^(tumi\s*ke|apni\s*ke|who\s*are\s*you|what\s*are\s*you|তুমি\s*কে|আপনি\s*কে|তোমার\s*নাম\s*কি|bot\s*naki|মানুষ\s*নাকি|ai\s*naki)[?!.।]*$/i,
    ],
    bn: (m) =>
      `আমি নকশি AI—${m.brand}-এর অফিসিয়াল ফ্যাশন অ্যাসিস্ট্যান্ট। আমাকে তৈরি করেছেন আমাদের প্রতিষ্ঠাতা ও Software Engineer মো. সাইদুর রহমান সোহান। আমি আপনাকে পোশাক খুঁজে দিতে, সাইজ জানাতে এবং অর্ডার নিতে সাহায্য করতে পারি!`,
    en: (m) =>
      `I am Nokshi AI, the official fashion assistant of ${m.brand}, built by our Founder & Software Engineer Md. Saidur Rahman Sohan. I can help you browse outfits, check sizes, and place orders!`,
  },

  {
    id: 'thanks-bye',
    priority: 5,
    patterns: [
      /^(thanks+|thank\s*you+|tnx|thnx|dhonnobad|shukriya|ok\s*thanks|okay\s*bye|bye+|allah\s*hafez|khoda\s*hafez|ধন্যবাদ|শুকরিয়া|আল্লাহ\s*হাফেজ|খোদা\s*হাফেজ|আচ্ছা\s*ঠিক\s*আছে)[!?.।,\s]*$/i,
    ],
    bn: (m) =>
      `আপনাকেও অসংখ্য ধন্যবাদ! ${m.brand}-এর সাথে থাকার জন্য কৃতজ্ঞতা। যেকোনো প্রয়োজনে আবার নক করবেন—ভালো থাকবেন!`,
    en: (m) =>
      `You're very welcome! Thank you for choosing ${m.brand}. Feel free to message anytime you need help!`,
  },
];

// ৫. স্মার্ট মাল্টি-ইন্টেন্ট নলেজ ম্যাচিং ইঞ্জিন
export function matchPreTrainedKnowledge(
  latestUserMessage: string,
  history: ChatMessage[],
  meta: StoreMeta,
  products: KnowledgeProduct[] = []
): string | null {
  const text = latestUserMessage.trim();
  if (!text || text.length > 200) return null;

  // কাস্টমার যদি ইতিমধ্যে অর্ডার ফ্লো-তে থাকেন (নাম/ঠিকানা/ফোন দিচ্ছেন), তবে ইন্টারাপ্ট করবে না
  const lastAssistantMsg =
    [...history].reverse().find((m) => m.role === 'assistant')?.content || '';
  const isOngoingOrderFlow =
    /(অর্ডার|মোবাইল নম্বর|ঠিকানা|সাইজ|Confirm|কনফার্ম|TrxID|ডেলিভারি জোন|order\s*summary)/i.test(
      lastAssistantMsg
    );
  if (isOngoingOrderFlow) return null;

  const lang = detectQueryLanguage(text);

  // অগ্রাধিকার অনুযায়ী রুলগুলো সাজানো
  const sortedRules = [...KNOWLEDGE_RULES].sort(
    (a, b) => b.priority - a.priority
  );

  const matchedAnswers: string[] = [];

  for (const rule of sortedRules) {
    if (rule.exclude && rule.exclude.test(text)) {
      continue;
    }
    const isMatch = rule.patterns.some((regex) => regex.test(text));
    if (isMatch) {
      const answer =
        lang === 'bn'
          ? rule.bn(meta, products, text)
          : rule.en(meta, products, text);
      matchedAnswers.push(answer);

      // সর্বোচ্চ ২টি প্রশ্নের উত্তর একসাথে জোড়া দেবে (যেমন: ডেলিভারি চার্জ + পেমেন্ট মেথড)
      if (matchedAnswers.length >= 2) break;
    }
  }

  if (matchedAnswers.length > 0) {
    return matchedAnswers.join('\n\n');
  }

  return null;
}