// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export type WayRow = {
  id: string;
  way_id: string;
  rider_code?: string;
  rider_name?: string;
  zone?: string;
  township?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
};

export type WayView = {
  ways: WayRow[];
  zones: string[];
  townships: string[];
  summary: Record<string, any>;
  warnings: string[];
};

async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}

export async function fetchWayManagementPlan(filters: any = {}): Promise<WayView> {
  try {
    const data = await rpc('be_way_management_plan', { p_filters: filters });
    return data || { ways: [], zones: [], townships: [], summary: {}, warnings: [] };
  } catch {
    return { ways: [], zones: [], townships: [], summary: {}, warnings: [] };
  }
}

export async function fetchWayManagementLookups() {
  try {
    return await rpc('be_way_management_lookups', {});
  } catch {
    return { riders: [], zones: [], townships: [] };
  }
}

export async function assignWay(payload: any) {
  return rpc('be_way_assign', { p_payload: payload });
}

export async function updateWayStatus(wayId: string, status: string, note = '') {
  return rpc('be_way_update_status', { p_way_id: wayId, p_status: status, p_note: note });
}

export async function saveWayRoute(payload: any) {
  return rpc('be_way_save_route', { p_payload: payload });
}

export async function saveWayZone(payload: any) {
  return rpc('be_way_save_zone', { p_payload: payload });
}

export function exportWaysCsv(filename: string, rows: WayRow[]) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const csv = [keys.join(','), ...rows.map(r => keys.map(k => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
