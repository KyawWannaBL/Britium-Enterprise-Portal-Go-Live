// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export function mmk(v: any) { return `${Number(v||0).toLocaleString()} MMK`; }
export function safeText(v: any, fb = '-') { const s = String(v??'').trim(); return s && s!=='null'&&s!=='undefined' ? s : fb; }
export function toNumber(v: any, fb = 0) { const n = Number(v); return isFinite(n) ? n : fb; }
export function canonicalPickupId(row: any) { return safeText(row?.pickup_id||row?.pickup_way_id||row?.id,''); }
export function deliveryId(row: any) { return safeText(row?.deliver_way_id||row?.delivery_way_id||row?.tracking_no||row?.waybill_no||row?.id,''); }
export function merchantName(row: any) { return safeText(row?.merchant_name||row?.sender_name||row?.business_name||row?.company_name,''); }
export function township(row: any) { return safeText(row?.township||row?.pickup_township||row?.delivery_township||row?.destination,''); }
export function pickupAddress(row: any) { return safeText(row?.pickup_address||row?.sender_address||row?.address,''); }

async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}

export async function fetchWorkflowSnapshot() {
  try {
    const data = await rpc('be_workflow_portal_snapshot', { p_limit: 1000 });
    return { pickups: data?.pickups||[], waybills: data?.waybills||data?.shipments||[], workforce: data?.workforce||[], processes: data?.processes||[], summary: data?.summary||{}, warnings: data?.warnings||[] };
  } catch (err: any) {
    const warnings = [err?.message||String(err)];
    try {
      const [{ data: p }, { data: w }] = await Promise.all([
        (supabase as any).from('be_customer_service_pickups').select('*').order('created_at',{ascending:false}).limit(500),
        (supabase as any).from('be_large_shipment_rows').select('*').order('created_at',{ascending:false}).limit(500),
      ]);
      return { pickups: p||[], waybills: w||[], workforce:[], processes:[], summary:{}, warnings };
    } catch (e2: any) { return { pickups:[], waybills:[], workforce:[], processes:[], summary:{}, warnings:[...warnings, e2?.message||String(e2)] }; }
  }
}

export async function updateWorkflowStatus(row: any, status: string, note = '') {
  const id = row?.id || deliveryId(row);
  try {
    const data = await rpc('be_update_workflow_status', { p_id: id, p_status: status, p_note: note });
    return { ok: true, data, warning: '' };
  } catch {
    try {
      await (supabase as any).from('be_large_shipment_rows').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
      return { ok: true, warning: 'Updated via direct table (RPC unavailable)' };
    } catch (e: any) { throw e; }
  }
}

// ── Additional exports needed by pages ──────────────────────────────────────
export async function fetchOperationsSnapshot(filters: any = {}) {
  try {
    const { data, error } = await (supabase as any).rpc('be_operations_snapshot', { p_filters: filters });
    if (error) throw error;
    return data || { summary: {}, shipments: [], workforce: [], warnings: [] };
  } catch {
    return { summary: { total_shipments: 0, pending: 0, in_transit: 0, delivered: 0, exceptions: 0 }, shipments: [], workforce: [], warnings: [] };
  }
}

export async function fetchWorkforceOptions() {
  try {
    const { data, error } = await (supabase as any).rpc('be_workforce_options', {});
    if (error) throw error;
    return data || { riders: [], drivers: [], helpers: [], warnings: [] };
  } catch {
    return { riders: [], drivers: [], helpers: [], warnings: [] };
  }
}

export async function fetchMerchantOptions() {
  try {
    const { data, error } = await (supabase as any).rpc('be_merchant_options', {});
    if (error) throw error;
    return data || { options: [], warnings: [] };
  } catch {
    return { options: [], warnings: [] };
  }
}

export function workforceCode(person: any): string {
  return safeText(person?.employee_code || person?.rider_code || person?.driver_code || person?.code || person?.id, '');
}

export function workforceName(person: any): string {
  return safeText(person?.name_en || person?.name || person?.full_name || person?.display_name, 'Unknown');
}

// ── Extra exports required by pages ─────────────────────────────────────────
export type AnyRow = Record<string, any>;
export type Option = { value: string; label: string; [key: string]: any };

export async function fetchRecentPickups(limit = 20): Promise<AnyRow[]> {
  try {
    const { data, error } = await (supabase as any).rpc('be_recent_pickups', { p_limit: limit });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function fetchTownshipOptions(): Promise<Option[]> {
  try {
    const { data, error } = await (supabase as any).rpc('be_township_options', {});
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function fetchMerchantSnapshot(merchantCode: string): Promise<AnyRow> {
  try {
    const { data, error } = await (supabase as any).rpc('be_merchant_snapshot', { p_merchant_code: merchantCode });
    if (error) throw error;
    return data || {};
  } catch { return {}; }
}

export async function fetchPickupParcels(pickupId: string): Promise<AnyRow[]> {
  try {
    const { data, error } = await (supabase as any).rpc('be_pickup_parcels', { p_pickup_id: pickupId });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function createPickupWorkflowRequest(payload: AnyRow): Promise<AnyRow> {
  const { data, error } = await (supabase as any).rpc('be_create_pickup_request', { p_payload: payload });
  if (error) throw error;
  return data || {};
}

export async function submitPickupToSupervisor(pickupId: string, note = ''): Promise<AnyRow> {
  const { data, error } = await (supabase as any).rpc('be_submit_pickup_to_supervisor', { p_pickup_id: pickupId, p_note: note });
  if (error) throw error;
  return data || {};
}

export async function saveParcelRow(payload: AnyRow): Promise<AnyRow> {
  const { data, error } = await (supabase as any).rpc('be_save_parcel_row', { p_payload: payload });
  if (error) throw error;
  return data || {};
}

export async function preparePickupTemplate(pickupId: string): Promise<AnyRow> {
  try {
    const { data, error } = await (supabase as any).rpc('be_prepare_pickup_template', { p_pickup_id: pickupId });
    if (error) throw error;
    return data || { rows: [], headers: [] };
  } catch { return { rows: [], headers: [] }; }
}

export function merchantCode(row: AnyRow): string {
  return safeText(row?.merchant_code || row?.code || row?.merchant_id || '', '');
}
