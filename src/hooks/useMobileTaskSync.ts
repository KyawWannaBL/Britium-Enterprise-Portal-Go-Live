// @ts-nocheck
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', h); return () => window.removeEventListener('resize', h);
  }, []);
  return isMobile;
}
export async function pullActiveRiderManifest(riderName: string) {
  try {
    const { data } = await (supabase as any).rpc('be_rider_active_manifest', { p_rider_name: riderName });
    return Array.isArray(data) ? data : [];
  } catch {
    try {
      const { data } = await (supabase as any).from('be_customer_service_pickups').select('*').or(`assigned_rider_name.eq.${riderName},rider_name.eq.${riderName}`).order('created_at', { ascending: false }).limit(50);
      return data || [];
    } catch { return []; }
  }
}
export function useLiveMobileSyncEngine(riderName: string, onRefresh: () => void) {
  useEffect(() => {
    const channel = supabase.channel(`rider-sync-${riderName}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'be_customer_service_pickups' }, onRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'be_large_shipment_rows' }, onRefresh)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [riderName]);
}
