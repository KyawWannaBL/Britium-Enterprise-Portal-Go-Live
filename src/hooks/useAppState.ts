// @ts-nocheck
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
export function useAppState() {
  const { user, profile } = useAuth();
  const [language, setLanguage] = useState<'en'|'my'>('en');
  const currentUser = profile ? {
    nameEn: profile.full_name || user?.email,
    zoneEn: profile.zone || profile.branch_name,
    shift: profile.shift || 'Day',
    role: profile.role,
  } : null;
  return { currentUser, user, profile, language, setLanguage };
}
