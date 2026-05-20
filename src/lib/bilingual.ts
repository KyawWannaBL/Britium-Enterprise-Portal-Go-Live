// @ts-nocheck
import { useState } from 'react';

export const LANG = {
  en: 'en',
  my: 'my',
} as const;

export type Language = typeof LANG[keyof typeof LANG];

const translations: Record<string, { en: string; my: string }> = {
  'app.name': { en: 'Britium Express', my: 'Britium Express' },
  'app.subtitle': { en: 'Enterprise Portal', my: 'လုပ်ငန်းစီမံခန့်ခွဲမှု ပေါ်တယ်' },
  'auth.login': { en: 'Login', my: 'ဝင်ရောက်ရန်' },
  'auth.signup': { en: 'Sign Up', my: 'အကောင့်ဖွင့်ရန်' },
  'auth.forgot': { en: 'Forgot Password?', my: 'စကားဝှက်မေ့နေပါသလား?' },
  'auth.reset': { en: 'Reset Password', my: 'စကားဝှက်ပြန်လည်သတ်မှတ်ရန်' },
  'auth.email': { en: 'Email Address', my: 'အီးမေးလ်' },
  'auth.password': { en: 'Password', my: 'စကားဝှက်' },
  'auth.fullName': { en: 'Full Name', my: 'အမည်အပြည့်အစုံ' },
  'auth.phone': { en: 'Phone Number', my: 'ဖုန်းနံပါတ်' },
  'auth.requestAccess': { en: 'Request Access', my: 'ဝင်ခွင့်တောင်းဆိုရန်' },
  'auth.sendResetLink': { en: 'Send Reset Link', my: 'ပြန်လည်သတ်မှတ်ရန် လင့်ပို့မည်' },
  'auth.rememberEmail': { en: 'Remember email', my: 'အီးမေးလ်မှတ်ထားမည်' },
  'auth.downloadApk': { en: 'Download Rider App APK', my: 'Rider App APK ဒေါင်းလုဒ်' },
  'auth.magicLink': { en: 'Send Magic Link', my: 'Magic Link ပို့မည်' },
  'auth.welcome': { en: 'Welcome Back', my: 'ကြိုဆိုပါသည်' },
  'auth.secureAccess': { en: 'Secure access only', my: 'ခွင့်ပြုထားသူများသာ ဝင်ရောက်နိုင်သည်' },
};

export function t(key: string, language: Language = LANG.en): string {
  const item = translations[key];
  if (!item) return key;
  return item[language] || item.en || key;
}

export function getBilingualText(
  value: string | { en?: string; my?: string } | null | undefined,
  language: Language = LANG.en,
): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[language] || value.en || value.my || '';
}

export function useBilingual(initialLanguage: Language = LANG.en) {
  const [language, setLanguage] = useState<Language>(initialLanguage);

  const toggleLanguage = () => {
    setLanguage((current) => current === LANG.en ? LANG.my : LANG.en);
  };

  const translate = (key: string) => t(key, language);

  return {
    language,
    setLanguage,
    toggleLanguage,
    t: translate,
    translate,
    LANG,
    isMyanmar: language === LANG.my,
    isEnglish: language === LANG.en,
  };
}

export const bilingual = translations;

export default {
  LANG,
  t,
  translate: t,
  getBilingualText,
  useBilingual,
  bilingual,
};
