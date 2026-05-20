// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}
export async function runFreshGoLiveReset(opts: any = {}) {
  try { return await rpc('be_golive_reset', opts); }
  catch (e) { console.error('GoLive reset error', e); return null; }
}
export async function fetchGoLiveSnapshot(filters: any = {}) {
  try { return await rpc('be_golive_snapshot', { p_filters: filters }); }
  catch { return { batches: [], summary: {}, total: 0 }; }
}
export async function submitGoLiveBatch(payload: any) {
  return rpc('be_golive_submit', { p_payload: payload });
}
