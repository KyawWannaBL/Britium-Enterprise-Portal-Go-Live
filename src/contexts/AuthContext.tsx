// @ts-nocheck
import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
interface AuthUser { id: string; email?: string; role?: string; full_name?: string; is_approved?: boolean; is_active?: boolean; }
interface AuthCtx { user: AuthUser | null; profile: any; loading: boolean; signOut: () => Promise<void>; }
const AuthContext = createContext<AuthCtx>({ user:null, profile:null, loading:true, signOut: async()=>{} });
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser|null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  async function loadProfile(uid: string) {
    try {
      const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
      setProfile(data || null);
    } catch { setProfile(null); }
  }
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user as any); loadProfile(session.user.id); }
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) { setUser(session.user as any); loadProfile(session.user.id); }
      else { setUser(null); setProfile(null); }
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);
  const signOut = async () => { await supabase.auth.signOut(); setUser(null); setProfile(null); };
  return <AuthContext.Provider value={{ user, profile, loading, signOut }}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }
