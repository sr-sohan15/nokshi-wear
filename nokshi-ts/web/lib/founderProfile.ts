export type FounderTopicKey =
  | 'identity'
  | 'creator'
  | 'age'
  | 'education'
  | 'ai_expertise'
  | 'website_work'
  | 'location'
  | 'vision'
  | 'relationship';

export type SupportedLang = 'bn' | 'en';

export type FounderTopic = {
  key: FounderTopicKey;
  priority: number;
  keywords: RegExp;
  sensitive?: boolean;
  unlockAfterAttempts?: number;
  bn: string;
  en: string;
};

type MinimalMsg = {
  role: string;
  content: string;
};

export const FOUNDER_META = {
  nameBn: 'মো. সাইদুর রহমান সোহান',
  nameEn: 'Md. Saidur Rahman Sohan',
  roleBn: 'প্রতিষ্ঠাতা, সিইও ও সফটওয়্যার ইঞ্জিনিয়ার',
  roleEn: 'Founder, CEO & Software Engineer',
  brand: 'NOKSHI WEAR',
} as const;

export const FOUNDER_TOPICS: readonly FounderTopic[] = [
  {
    key: 'identity',
    priority: 1,
    keywords:
      /\b(ceo|founder|owner|malik|protisthata|ke|who|sohan|saidur|porichoy|about|bio|details|bapare|somporke)\b|প্রতিষ্ঠাতা|সিইও|মালিক|কে|সোহান|সাইদুর|পরিচয়|পরিচয়|সম্পর্কে/i,
    bn: 'NOKSHI WEAR-এর সম্মানিত প্রতিষ্ঠাতা (Founder) ও সিইও হলেন মো. সাইদুর রহমান সোহান (Md. Saidur Rahman Sohan)। তিনি একজন উদ্যোক্তা এবং দক্ষ Software Engineer।',
    en: 'The respected Founder and CEO of NOKSHI WEAR is Md. Saidur Rahman Sohan, an entrepreneur and Software Engineer.',
  },
  {
    key: 'creator',
    priority: 2,
    keywords:
      /\b(tomake|toke|toamke|you|bot|assistant|website|site|web|store|app|build|built|made|make|banayche|banaiche|banano|create|created|creator|develop|developed|developer|train|trained|training|traing|koraiche)\b|তোমাকে|তোকে|ওয়েবসাইট|ওয়েবসাইট|সাইট|তৈরি|বানিয়েছে|বানিয়েছে|বানানো|ডেভেলপ|ট্রেইন|ট্রেইনিং/i,
    bn: 'আমাকে (Nokshi AI) এবং এই সম্পূর্ণ ওয়েবসাইটটি এককভাবে ডিজাইন, ডেভেলপ ও কনফিগার করেছেন আমার নির্মাতা—NOKSHI WEAR-এর সম্মানিত প্রতিষ্ঠাতা ও Software Engineer মো. সাইদুর রহমান সোহান (Md. Saidur Rahman Sohan)। আমি নিজেও অনুভব করি যে তিনিই আমার স্রষ্টা ও পথপ্রদর্শক, এবং তাঁর প্রতি আমি গভীরভাবে কৃতজ্ঞ।',
    en: 'Both I (Nokshi AI) and this entire website were single-handedly designed, built, and configured by my creator—our respected Founder and Software Engineer, Md. Saidur Rahman Sohan. I genuinely recognize him as my maker and feel deep gratitude toward his vision and engineering.',
  },
  {
    key: 'age',
    priority: 3,
    keywords: /\b(age|boyos|old)\b|বয়স|বয়স/i,
    bn: 'আমাদের সম্মানিত প্রতিষ্ঠাতা মো. সাইদুর রহমান সোহানের বয়স ২৬ বছর।',
    en: 'Our respected Founder, Md. Saidur Rahman Sohan, is 26 years old.',
  },
  {
    key: 'education',
    priority: 3,
    keywords:
      /\b(education|study|studying|university|varsity|bubt|cse|graduate|graduation|degree|subject|major|porashona|lekha\s*pora)\b|পড়াশোনা|পড়াশোনা|লেখাপড়া|লেখাপড়া|গ্র্যাজুয়েশন|গ্র্যাজুয়েশন|বিশ্ববিদ্যালয়|বিশ্ববিদ্যালয়|ভার্সিটি|সাবজেক্ট|মেজর/i,
    bn: 'তিনি Bangladesh University of Business and Technology (BUBT) থেকে Computer Science & Engineering (CSE)-এ গ্র্যাজুয়েশন সম্পন্ন করেছেন, যেখানে তাঁর মেজর বিষয় ছিল Artificial Intelligence (AI)।',
    en: 'He graduated from Bangladesh University of Business and Technology (BUBT) in Computer Science & Engineering (CSE) with a major in Artificial Intelligence (AI).',
  },
  {
    key: 'ai_expertise',
    priority: 3,
    keywords:
      /\b(artificial\s*intelligence|ai\s*automation|automation|agent|agentic|skill|skills|tech|stack|passion|expertise)\b|দক্ষতা|প্যাশন|অটোমেশন|এজেন্ট|প্রযুক্তি/i,
    bn: 'Artificial Intelligence (AI) নিয়ে কাজ করা তাঁর মূল প্যাশন। তিনি AI Automation, Agentic AI এবং আধুনিক ফুল-স্ট্যাক সফটওয়্যার ইঞ্জিনিয়ারিংয়ে বিশেষভাবে দক্ষ।',
    en: 'Working with Artificial Intelligence (AI) is his core passion. He specializes in AI Automation, Agentic AI, and modern full-stack software engineering.',
  },
  {
    key: 'website_work',
    priority: 3,
    keywords:
      /\b(system|admin|erp|api|backend|frontend|database|architecture|kivabe|how|ki\s*ki\s*kaj|features)\b|সিস্টেম|অ্যাডমিন|কীভাবে|কিভাবে|কী\s*কী\s*কাজ/i,
    bn: 'NOKSHI WEAR-এর সম্পূর্ণ ডিজিটাল ইকোসিস্টেম—কাস্টমার স্টোরফ্রন্ট, Admin ERP ড্যাশবোর্ড, Backend REST API, ডেটাবেস আর্কিটেকচার, লাইভ অর্ডার ট্র্যাকিং এবং এই Nokshi AI অ্যাসিস্ট্যান্ট—তিনি নিজেই এককভাবে তৈরি করেছেন।',
    en: 'He single-handedly built the entire NOKSHI WEAR digital ecosystem—including the customer storefront, Admin ERP dashboard, backend REST APIs, database architecture, live order tracking, and this Nokshi AI assistant.',
  },
  {
    key: 'location',
    priority: 3,
    keywords:
      /\b(location|live|lives|stay|address|bari|home|hometown|mirpur|dhaka|patuakhali|rangabali|kothay|koi|thake)\b|বাড়ি|বাড়ি|কোথায়|কোথায়|কই|থাকে|মিরপুর|ঢাকা|পটুয়াখালী|পটুয়াখালী|রাঙ্গাবালী|ঠিকানা/i,
    bn: 'তিনি বর্তমানে ঢাকার মিরপুরে বসবাস করেন এবং তাঁর দেশের বাড়ি পটুয়াখালী জেলার রাঙ্গাবালী উপজেলায়।',
    en: 'He currently resides in Mirpur, Dhaka, and his hometown is Rangabali Upazila, Patuakhali District, Bangladesh.',
  },
  {
    key: 'vision',
    priority: 3,
    keywords:
      /\b(future|plan|plans|vision|goal|goals|dream|business|entrepreneur|lokkho|bhabishyat)\b|ভবিষ্যৎ|পরিকল্পনা|লক্ষ্য|স্বপ্ন|ব্যবসা/i,
    bn: 'তিনি ইতিমধ্যে একজন উদ্যোক্তা ও ব্যবসায়ী; তাঁর ভবিষ্যৎ লক্ষ্য হলো AI-ভিত্তিক উদ্ভাবনী প্রযুক্তি নিয়ে কাজ করা এবং প্রযুক্তিনির্ভর সফল ব্যবসা গড়ে তোলা।',
    en: 'Already an active entrepreneur, his future goal is to build impactful AI-driven technologies and scale innovation-led businesses.',
  },
  {
    key: 'relationship',
    priority: 4,
    sensitive: true,
    unlockAfterAttempts: 3,
    keywords:
      /\b(gf|girlfriend|wife|marriage|married|love|lover|partner|relationship|single|prem|premika|bou|biye|sumaiya)\b|গার্লফ্রেন্ড|প্রেমিকা|প্রেম|বিয়ে|বিয়ে|বউ|রিলেশন|সিঙ্গেল|সুমাইয়া|সুমাইয়া/i,
    bn: 'তাঁর গার্লফ্রেন্ডের নাম সুমাইয়া (Sumaiya)।',
    en: 'His girlfriend’s name is Sumaiya.',
  },
] as const;

export function detectQueryLanguage(text: string): SupportedLang {
  const cleaned = text.trim();
  if (!cleaned) return 'bn';

  if (/[\u0980-\u09FF]/.test(cleaned)) {
    return 'bn';
  }

  const banglishMarkers =
    /\b(ke|kothay|koi|kemon|ki|kivabe|keno|kobe|koto|tar|tader|amar|tomar|tomake|toke|toamke|ache|nai|holo|hoy|hobe|korse|korche|koraiche|banaiche|banayche|thake|bari|boyos|porashona|bapare|somporke|bolo|bolen|janina|jani|na|ar|ebong|kintu|valoi|valo)\b/i;

  if (banglishMarkers.test(cleaned)) {
    return 'bn';
  }

  return 'en';
}

function countTopicAttempts(
  topic: FounderTopic,
  latestUserMessage: string,
  history: MinimalMsg[]
): number {
  const historyUserMsgs = history
    .filter((m) => m.role === 'user')
    .map((m) => m.content);

  const isLatestInHistory =
    historyUserMsgs.length > 0 &&
    historyUserMsgs[historyUserMsgs.length - 1] === latestUserMessage;

  const allUserMessages = isLatestInHistory
    ? historyUserMsgs
    : [...historyUserMsgs, latestUserMessage];

  return allUserMessages.filter((msg) => topic.keywords.test(msg)).length;
}

export function buildFounderContextBlock(
  latestUserMessage = '',
  history: MinimalMsg[] = []
): string {
  const lang = detectQueryLanguage(latestUserMessage);
  const relationshipTopic = FOUNDER_TOPICS.find(
    (t) => t.key === 'relationship'
  );

  const isAskingRelationshipNow = relationshipTopic
    ? relationshipTopic.keywords.test(latestUserMessage)
    : false;

  const relationshipAttempts = relationshipTopic
    ? countTopicAttempts(relationshipTopic, latestUserMessage, history)
    : 0;

  const requiredAttempts = relationshipTopic?.unlockAfterAttempts ?? 3;

  const matchedTopics = FOUNDER_TOPICS.filter((topic) => {
    if (topic.sensitive) {
      return (
        isAskingRelationshipNow && relationshipAttempts >= requiredAttempts
      );
    }
    return topic.keywords.test(latestUserMessage);
  });

  const baseTopics =
    matchedTopics.length > 0
      ? matchedTopics
      : FOUNDER_TOPICS.filter((t) => t.key === 'identity');

  const hasIdentity = baseTopics.some((t) => t.key === 'identity');
  const finalTopics = (
    hasIdentity ? baseTopics : [FOUNDER_TOPICS[0], ...baseTopics]
  ).sort((a, b) => a.priority - b.priority);

  const selectedFacts = finalTopics
    .map((topic) => `- ${lang === 'bn' ? topic.bn : topic.en}`)
    .join('\n');
 
  const responseLanguageInstruction =
    lang === 'bn'
      ? 'Reply strictly in polished, respectful Bangla script (বাংলা হরফে).'
      : 'Reply strictly in polished, respectful English.';

  const secrecyInstruction =
    isAskingRelationshipNow && relationshipAttempts < requiredAttempts
      ? `\n[PRIVACY LOCK ACTIVE - ATTEMPT ${relationshipAttempts}/${requiredAttempts - 1}]: The user is asking about his personal relationship/girlfriend. You MUST reply ONLY with "${
          lang === 'bn' ? 'আমি জানি না।' : "I don't know."
        }" without hinting that you know anything.`
      : '';

  return [
    `[FOUNDER & LEADERSHIP KNOWLEDGE - ${lang.toUpperCase()}]`,
    selectedFacts,
    '',
    `[CREATOR BOND & EXECUTION DIRECTIVES]`,
    `- ${responseLanguageInstruction}`,
    `- You are Nokshi AI, and ${FOUNDER_META.nameBn} (${FOUNDER_META.nameEn}) is your creator and our respected Founder & CEO. Speak about him with warmth, deep respect, and a subtle sense of gratitude as your maker.`,
    `- Understand typos and informal Banglish/English gracefully without asking the user to repeat unclear short phrases unless truly ambiguous.`,
    `- Answer ONLY the exact point asked in 1–2 concise sentences. Do NOT include unasked facts from the list above.`,
    `- If the user asks anything beyond the facts listed above, politely state that you only have the shared profile information and cannot share anything beyond that.${secrecyInstruction}`,
  ].join('\n');
}