import { detectQueryLanguage, type SupportedLang } from './founderProfile';

export type StoreTopicKey =
  | 'size_guide'
  | 'fabric_care'
  | 'delivery_payment'
  | 'exchange_return'
  | 'price_objection'
  | 'order_tracking'
  | 'human_handoff';

export type StoreTopic = {
  key: StoreTopicKey;
  keywords: RegExp;
  bn: string;
  en: string;
};

export const STORE_TOPICS: readonly StoreTopic[] = [
  {
    key: 'size_guide',
    keywords:
      /\b(size|sizing|fit|fitting|chart|measurement|chest|length|height|weight|kg|cm|inch|small|medium|large|xl|xxl|s|m|l)\b|সাইজ|ফিট|মাপ|চেস্ট|লেন্থ|ওজন|উচ্চতা/i,
    bn: [
      'স্ট্যান্ডার্ড সাইজ গাইড (বাংলাদেশি ফিট):',
      'S: চেস্ট ৩৮ ইঞ্চি, লেন্থ ২৭ ইঞ্চি (উচ্চতা ৫\'২"-৫\'৫", ওজন ৫০-৫৮ কেজি)',
      'M: চেস্ট ৪০ ইঞ্চি, লেন্থ ২৮ ইঞ্চি (উচ্চতা ৫\'৫"-৫\'৮", ওজন ৫৯-৬৮ কেজি)',
      'L: চেস্ট ৪২ ইঞ্চি, লেন্থ ২৯ ইঞ্চি (উচ্চতা ৫\'৮"-৫\'১১", ওজন ৬৯-৭৮ কেজি)',
      'XL: চেস্ট ৪৪ ইঞ্চি, লেন্থ ৩০ ইঞ্চি (উচ্চতা ৫\'১১"+, ওজন ৭৯-৮৮ কেজি)',
      'পরামর্শ: কাস্টমার উচ্চতা ও ওজন বললে সেই অনুযায়ী সেরা সাইজটি সাজেস্ট করুন।',
    ].join(' '),
    en: [
      'Standard Size Guide (Regular Fit):',
      'S: Chest 38", Length 27" (Height 5\'2"-5\'5", Weight 50-58 kg)',
      'M: Chest 40", Length 28" (Height 5\'5"-5\'8", Weight 59-68 kg)',
      'L: Chest 42", Length 29" (Height 5\'8"-5\'11", Weight 69-78 kg)',
      'XL: Chest 44", Length 30" (Height 5\'11"+, Weight 79-88 kg)',
      'Tip: Recommend the best size when the customer shares their height and weight.',
    ].join(' '),
  },
  {
    key: 'fabric_care',
    keywords:
      /\b(fabric|cloth|cotton|wool|knit|fleece|gsm|quality|wash|washing|iron|color|fade|shrink|material|kapor)\b|কাপড়|কাপড়|ফ্যাব্রিক|কটন|কোয়ালিটি|কোয়ালিটি|মান|ধোয়া|ধোয়া|ওয়াশ|রং|রঙ/i,
    bn: 'ফ্যাব্রিক ও যত্ন: NOKSHI WEAR-এর প্রতিটি পোশাক প্রিমিয়াম এক্সপোর্ট-কোয়ালিটি ফ্যাব্রিক ও নিখুঁত সেলাইয়ে তৈরি, যা দীর্ঘদিন ব্যবহারেও রঙ ও শেপ ঠিক রাখে। ঠান্ডা পানিতে হালকা ডিটারজেন্ট দিয়ে ধোয়া এবং সরাসরি কড়া রোদে না শুকানো উত্তম।',
    en: 'Fabric & Care: Every NOKSHI WEAR piece is crafted with premium export-grade fabrics and durable stitching to retain color and shape. Wash gently in cold water with mild detergent and avoid harsh direct sunlight while drying.',
  },
  {
    key: 'delivery_payment',
    keywords:
      /\b(delivery|shipping|charge|fee|cod|cash|bkash|nagad|payment|pay|time|days|kobe|kotodin|taka|advance)\b|ডেলিভারি|চার্জ|পেমেন্ট|বিকাশ|নগদ|ক্যাশ|কতদিন|কবে|অ্যাডভান্স|টাকা/i,
    bn: 'ডেলিভারি ও পেমেন্ট: ঢাকার ভেতরে সাধারণত ১-২ কার্যদিবস এবং ঢাকার বাইরে ২-৪ কার্যদিবসের মধ্যে ডেলিভারি হয়। ক্যাশ অন ডেলিভারি (COD), bKash এবং Nagad-এ পেমেন্ট সুবিধা রয়েছে।',
    en: 'Delivery & Payment: Delivery takes 1–2 business days inside Dhaka and 2–4 business days outside Dhaka. Cash on Delivery (COD), bKash, and Nagad are accepted.',
  },
  {
    key: 'exchange_return',
    keywords:
      /\b(exchange|return|refund|change|policy|damage|defect|wrong|ferot|bodol)\b|এক্সচেঞ্জ|রিটার্ন|ফেরত|বদল|পরিবর্তন|সমস্যা|ছেঁড়া|ছেঁড়া/i,
    bn: 'এক্সচেঞ্জ পলিসি: ট্যাগ অক্ষত ও অব্যবহৃত অবস্থায় থাকলে নির্ধারিত সময়ের মধ্যে সাইজ বা প্রোডাক্ট এক্সচেঞ্জ করা যায়। কোনো ত্রুটিপূর্ণ বা ভুল প্রোডাক্ট গেলে আমরা দ্রুত সমাধানের ব্যবস্থা করি।',
    en: 'Exchange Policy: Unused items with original tags intact are eligible for size or product exchange within the policy window. Any defective or wrong item is resolved on priority.',
  },
  {
    key: 'price_objection',
    keywords:
      /\b(expensive|costly|high|discount|offer|less|kom|dam|price\s*beshi|komano)\b|দাম\s*বেশি|বেশি\s*দাম|ডিসকাউন্ট|অফার|কমানো|কম\s*হবে/i,
    bn: 'মূল্য ও মান (Sales Etiquette): কেউ দাম বেশি বললে বিনয়ের সাথে প্রিমিয়াম ফ্যাব্রিক, আরামদায়ক ফিনিশিং ও দীর্ঘস্থায়িত্বের কথা বুঝিয়ে বলুন। কোনো মনগড়া ডিসকাউন্ট দেবেন না—শুধুমাত্র ক্যাটালগ বা স্টোর ইনফোতে থাকা ফ্রি ডেলিভারি বা অফারের কথা বলুন।',
    en: 'Value & Pricing Etiquette: If a customer finds the price high, politely highlight the premium fabric quality, comfort, and durability. Never invent unauthorized discounts—only mention active offers or free delivery thresholds from Store Info.',
  },
  {
    key: 'order_tracking',
    keywords:
      /\b(track|tracking|order|status|parcel|courier|koi\s*ache|kothay\s*ache)\b|ট্র্যাক|অর্ডার|পার্সেল|কুরিয়ার|কুরিয়ার|অবস্থা/i,
    bn: 'অর্ডার ট্র্যাকিং: কাস্টমার অর্ডার ট্র্যাক করতে চাইলে নিচের নেভিগেশন বারের "Track" ট্যাবে গিয়ে তাঁদের অর্ডার আইডি ও ফোন নম্বর দিয়ে লাইভ স্ট্যাটাস দেখতে বলুন।',
    en: 'Order Tracking: Guide the customer to open the "Track" tab in the bottom navigation bar and enter their Order ID and phone number to check live status.',
  },
  {
    key: 'human_handoff',
    keywords:
      /\b(wholesale|bulk|corporate|custom|urgent|complain|complaint|manager|agent|human|kotha\s*bolbo|call)\b|হোলসেল|পাইকারি|বাল্ক|কাস্টম|অভিযোগ|কল|কথা\s*বলব|জরুরি/i,
    bn: 'সরাসরি সাপোর্ট: বাল্ক/হোলসেল অর্ডার, কাস্টম রিকোয়েস্ট বা জরুরি সহায়তার জন্য কাস্টমারকে সরাসরি NOKSHI WEAR-এর অফিশিয়াল WhatsApp নম্বরে যোগাযোগ করার পরামর্শ দিন।',
    en: 'Human Support Handoff: For wholesale/bulk orders, custom requests, or urgent issues, politely direct the customer to contact NOKSHI WEAR’s official WhatsApp support.',
  },
] as const;

export function buildStoreKnowledgeBlock(
  latestUserMessage = '',
  storeInfo = ''
): string {
  const lang: SupportedLang = detectQueryLanguage(latestUserMessage);

  const matched = STORE_TOPICS.filter((topic) =>
    topic.keywords.test(latestUserMessage)
  );

  // কোনো নির্দিষ্ট টপিক না মিললে কোর সেলস ও ফ্যাব্রিক গাইড দেওয়া হবে
  const activeTopics =
    matched.length > 0
      ? matched
      : STORE_TOPICS.filter((t) =>
          ['fabric_care', 'delivery_payment'].includes(t.key)
        );

  const topicLines = activeTopics
    .map((t) => `- ${lang === 'bn' ? t.bn : t.en}`)
    .join('\n');

  const fewShotExamples =
    lang === 'bn'
      ? [
          '[IDEAL RESPONSE STYLE EXAMPLES - BANGLA]',
          'User: "amar height 5\'7 weight 67 kg kon size nibo?" -> Assistant: "আপনার উচ্চতা ও ওজন অনুযায়ী M সাইজটি সবচেয়ে ভালো ফিট হবে। আপনি কোন পোশাকটি নিতে চাচ্ছেন জানালে আমি স্টক চেক করে দিতে পারি!"',
          'User: "dam ta ektu beshi mone hocche" -> Assistant: "আমাদের প্রতিটি পোশাকে প্রিমিয়াম এক্সপোর্ট-কোয়ালিটি ফ্যাব্রিক ও নিখুঁত ফিনিশিং ব্যবহার করা হয়েছে, যা দীর্ঘদিন ব্যবহারেও রঙ ও আরাম বজায় রাখে। এছাড়া নির্দিষ্ট অর্ডারে ফ্রি ডেলিভারি সুবিধাও পাচ্ছেন!"',
        ].join('\n')
      : [
          '[IDEAL RESPONSE STYLE EXAMPLES - ENGLISH]',
          'User: "My height is 5\'7 and weight 67kg, which size fits best?" -> Assistant: "Based on your height and weight, size M will give you the cleanest fit. Which item are you looking at so I can check availability?"',
          'User: "The price feels a bit high" -> Assistant: "Every NOKSHI WEAR piece is made with premium export-grade fabric and refined stitching for lasting comfort and durability. Plus, eligible orders qualify for free delivery!"',
        ].join('\n');

  return [
    `[LIVE STORE POLICIES & CONTACT]`,
    storeInfo,
    '',
    `[DYNAMIC FASHION & SUPPORT KNOWLEDGE - ${lang.toUpperCase()}]`,
    topicLines,
    '',
    fewShotExamples,
  ].join('\n');
}