// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}
export async function fetchDeliveryHubAuthority(filters: any = {}) {
  try { return await rpc('be_delivery_hub_authority', { p_filters: filters }); }
  catch { return { hubs: [], zones: [], summary: {} }; }
}
export async function assignDeliveryAuthority(payload: any) {
  return rpc('be_assign_delivery_authority', { p_payload: payload });
}
export async function revokeDeliveryAuthority(id: string) {
  return rpc('be_revoke_delivery_authority', { p_id: id });
}

// ── RBAC helpers needed by DeliveryHighDensityHubPage ──────────────────────
export type DeliveryHubResource =
  | 'waybill' | 'merchant' | 'rider' | 'township_pricing'
  | 'pickup_task' | 'route' | 'payment' | 'hub_entry';

const ROLE_PERMISSIONS: Record<string, DeliveryHubResource[]> = {
  superadmin:  ['waybill','merchant','rider','township_pricing','pickup_task','route','payment','hub_entry'],
  supervisor:  ['waybill','rider','pickup_task','route','hub_entry'],
  operations:  ['waybill','rider','pickup_task','hub_entry'],
  finance:     ['payment'],
  warehouse:   ['hub_entry','waybill'],
  cs:          ['merchant','waybill'],
};

export function normalizeDeliveryHubRole(role: string): string {
  return (role || '').toLowerCase().replace(/[\s-]/g, '_');
}

export function getDeliveryHubPermissions(role: string): DeliveryHubResource[] {
  const normalized = normalizeDeliveryHubRole(role);
  return ROLE_PERMISSIONS[normalized] ?? [];
}

export function canDeliveryHub(role: string, resource: DeliveryHubResource): boolean {
  return getDeliveryHubPermissions(role).includes(resource);
}

export function explainPermission(role: string, resource: DeliveryHubResource): string {
  if (canDeliveryHub(role, resource)) return `Role "${role}" has access to "${resource}".`;
  return `Role "${role}" does not have access to "${resource}".`;
}
