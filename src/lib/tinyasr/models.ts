export type ModelPack = {
  file: string;
  name: string;
  langs: string[];
  mb: number;
};

/** Quantized TinyASR packs (~30–38 MiB gzipped). Codes match the library language tags. */
export const MODELS: ModelPack[] = [
  { file: "en-ru-uk.tzf", name: "English, Russian, Ukrainian", langs: ["en", "ru", "uk"], mb: 33.4 },
  { file: "en-es-it-pt.tzf", name: "Spanish, Italian, Portuguese", langs: ["es", "it", "pt"], mb: 32.2 },
  { file: "uz.tzf", name: "Uzbek", langs: ["uz-Latn", "uz-Latin-Russian", "uz-Cyrl"], mb: 34.2 },
  { file: "fa.tzf", name: "Persian", langs: ["fa"], mb: 35.8 },
  { file: "en-km.tzf", name: "Khmer", langs: ["km"], mb: 30.1 },
  {
    file: "ar.tzf",
    name: "Arabic (standard + 11 dialects)",
    langs: [
      "ar", "ar-EG", "ar-Levantine", "ar-Gulf", "ar-IQ", "ar-MA", "ar-DZ", "ar-TN",
      "ar-LY", "ar-SD", "ar-YE", "ar-MR",
    ],
    mb: 31.3,
  },
  { file: "id-ms.tzf", name: "Indonesian, Malay", langs: ["id", "ms"], mb: 31.3 },
  { file: "fr-de.tzf", name: "French, German", langs: ["fr", "de"], mb: 32.3 },
  { file: "zh.tzf", name: "Chinese (Simplified, Traditional)", langs: ["zh-Hans", "zh-Hant"], mb: 37.2 },
  { file: "tr-az.tzf", name: "Turkish, Azerbaijani", langs: ["tr", "az"], mb: 31.3 },
  {
    file: "hi-mr-ur.tzf",
    name: "Hindi, Marathi, Urdu",
    langs: ["hi", "hi-Deva", "mr", "mr-Deva", "ur"],
    mb: 31.8,
  },
  { file: "pl-cs-sk.tzf", name: "Polish, Czech, Slovak", langs: ["pl", "cs", "sk"], mb: 31.8 },
  {
    file: "bg-sr-hr-bs-sl-mk.tzf",
    name: "South Slavic",
    langs: ["bg", "sr", "sr_latn", "hr", "bs", "sl", "mk"],
    mb: 35.8,
  },
  { file: "ko.tzf", name: "Korean", langs: ["ko"], mb: 36.0 },
  { file: "vi.tzf", name: "Vietnamese", langs: ["vi"], mb: 35.1 },
  {
    file: "nl-sv-no-da-is-af.tzf",
    name: "Dutch, Swedish, Norwegian, Danish, Icelandic, Afrikaans",
    langs: ["nl", "sv", "no-Bokmål", "no-Nynorsk", "da", "is", "af"],
    mb: 36.5,
  },
  {
    file: "ja.tzf",
    name: "Japanese (Standard, Hiragana, Katakana)",
    langs: ["ja", "ja-Hira", "ja-Kana"],
    mb: 37.0,
  },
  { file: "he.tzf", name: "Hebrew", langs: ["he"], mb: 36.1 },
  { file: "kk-ky.tzf", name: "Kazakh, Kyrgyz", langs: ["kk", "ky"], mb: 36.0 },
  { file: "th-lo.tzf", name: "Thai, Lao", langs: ["th", "lo"], mb: 35.1 },
  { file: "my.tzf", name: "Burmese", langs: ["my"], mb: 34.2 },
  {
    file: "gu-bn-pa-si-or-as.tzf",
    name: "Gujarati, Bengali, Punjabi, Sinhala, Odia, Assamese",
    langs: ["gu", "bn", "pa", "si", "or", "as"],
    mb: 36.5,
  },
  {
    file: "ta-te-kn-ml.tzf",
    name: "Tamil, Telugu, Kannada, Malayalam",
    langs: ["ta", "te", "kn", "ml"],
    mb: 37.0,
  },
  { file: "hu-fi-et.tzf", name: "Hungarian, Finnish, Estonian", langs: ["hu", "fi", "et"], mb: 36.2 },
  { file: "ro-sq.tzf", name: "Romanian, Albanian", langs: ["ro", "sq"], mb: 35.1 },
  { file: "el.tzf", name: "Greek", langs: ["el"], mb: 34.2 },
  { file: "ka-hy.tzf", name: "Georgian, Armenian", langs: ["ka", "hy"], mb: 35.1 },
  { file: "yue.tzf", name: "Cantonese", langs: ["yue"], mb: 37.9 },
  { file: "lt-lv.tzf", name: "Lithuanian, Latvian", langs: ["lt", "lv"], mb: 35.1 },
  { file: "ku.tzf", name: "Kurdish (Kurmanji, Sorani)", langs: ["ku-Kurmanji", "ku-Sorani"], mb: 35.1 },
  { file: "tt-ba.tzf", name: "Tatar, Bashkir", langs: ["tt", "ba"], mb: 36.0 },
  { file: "mn.tzf", name: "Mongolian", langs: ["mn"], mb: 35.0 },
  { file: "tg.tzf", name: "Tajik", langs: ["tg"], mb: 35.0 },
  { file: "tk.tzf", name: "Turkmen", langs: ["tk"], mb: 35.0 },
  { file: "am.tzf", name: "Amharic", langs: ["am"], mb: 35.0 },
  { file: "be.tzf", name: "Belarusian", langs: ["be"], mb: 35.1 },
  { file: "bn.tzf", name: "Bengali", langs: ["bn"], mb: 34.2 },
];

export const LANG_NAMES: Record<string, string> = {
  en: "English",
  ru: "Русский",
  uk: "Українська",
  es: "Español",
  it: "Italiano",
  pt: "Português",
  uz: "Oʻzbekcha",
  fa: "فارسی",
  km: "ខ្មែរ",
  ar: "العربية",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
  fr: "Français",
  de: "Deutsch",
  zh: "中文",
  tr: "Türkçe",
  az: "Azərbaycan dili",
  hi: "हिन्दी",
  mr: "मराठी",
  ur: "اردو",
  pl: "Polski",
  cs: "Čeština",
  sk: "Slovenčina",
  bg: "Български",
  sr: "Српски",
  sr_latn: "Srpski (Latinica)",
  hr: "Hrvatski",
  bs: "Bosanski",
  sl: "Slovenščina",
  mk: "Македонски",
  gu: "ગુજરાતી",
  bn: "বাংলা",
  pa: "ਪੰਜਾਬੀ",
  si: "සිංහල",
  or: "ଓଡ଼ିଆ",
  as: "অসমীয়া",
  ta: "தமிழ்",
  te: "తెలుగు",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
  hu: "Magyar",
  fi: "Suomi",
  et: "Eesti",
  ro: "Română",
  sq: "Shqip",
  el: "Ελληνικά",
  ka: "ქართული",
  hy: "Հայերեն",
  yue: "廣東話",
  lt: "Lietuvių",
  lv: "Latviešu",
  ku: "Kurdî",
  kmr: "Kurmancî",
  ckb: "کوردیی ناوەندی",
  tt: "Татарча",
  ba: "Башҡортса",
  mn: "Монгол",
  tg: "Тоҷикӣ",
  tk: "Türkmençe",
  am: "አማርኛ",
  be: "Беларуская",
  ko: "한국어",
  vi: "Tiếng Việt",
  nl: "Nederlands",
  sv: "Svenska",
  no: "Norsk",
  nn: "Nynorsk",
  da: "Dansk",
  is: "Íslenska",
  af: "Afrikaans",
  ja: "日本語",
  he: "עברית",
  kk: "Қазақша",
  ky: "Кыргызча",
  th: "ไทย",
  lo: "ລາວ",
  my: "မြန်မာ",
  "no-Bokmål": "Norsk (Bokmål)",
  "no-Nynorsk": "Norsk (Nynorsk)",
};

const LID_ALIASES: Record<string, string> = {
  nn: "no-Nynorsk",
  kmr: "ku-Kurmanji",
  ckb: "ku-Sorani",
};

export function langBase(tag: string) {
  return tag.split(/[-_]/)[0].toLowerCase();
}

export function langName(tag: string) {
  if (LANG_NAMES[tag]) return LANG_NAMES[tag];
  const b = langBase(tag);
  if (LANG_NAMES[tag.replace("_", "-")]) return LANG_NAMES[tag.replace("_", "-")];
  const rest = tag.split(/[-_]/).slice(1);
  const base = LANG_NAMES[b] || b;
  return rest.length ? `${base} (${rest.join(", ")})` : base;
}

export function modelIndexForLang(lang: string): number | undefined {
  const mapped = LID_ALIASES[lang] || lang;
  const exact = MODELS.findIndex((m) => m.langs.includes(mapped));
  if (exact >= 0) return exact;
  const b = langBase(mapped);
  const i = MODELS.findIndex((m) => m.langs.some((l) => langBase(l) === b));
  return i >= 0 ? i : undefined;
}

export function sessionCode(file: string, lang: string) {
  const pack = MODELS.find((m) => m.file === file);
  if (!pack) return lang;
  const mapped = LID_ALIASES[lang] || lang;
  if (pack.langs.includes(mapped)) return mapped;
  const variants = pack.langs.filter((t) => langBase(t) === langBase(mapped));
  let picked: string | null = null;
  try {
    picked = localStorage.getItem("booth.variant." + langBase(mapped));
  } catch {
    /* ignore */
  }
  return variants.includes(picked || "") ? picked! : variants[0] || mapped;
}

export const MODEL_SOURCES = [
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models",
  "https://cdn.jsdelivr.net/gh/dkaraush/tinyasr@main/models",
  "https://dkaraush.github.io/tinyasr/models",
];

export const SUPPORT_FILES = {
  vad: "silero_vad.onnx",
  para: "tinypar.tpar",
  lid: "tinylid.bin",
} as const;
