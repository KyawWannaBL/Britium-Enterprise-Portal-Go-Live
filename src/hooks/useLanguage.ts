// @ts-nocheck
import { useState } from 'react';
export function useLanguage() {
  const [language, setLanguage] = useState<'en'|'my'>('en');
  const toggleLanguage = () => setLanguage(l => l === 'en' ? 'my' : 'en');
  return { language, setLanguage, toggleLanguage };
}
export default useLanguage;
