// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
import type { Shipment, PlatformEvent } from './index';

export async function getDashboardMetrics() {
  try {
    const { data } = await (supabase as any).rpc('be_dashboard_metrics', {});
    return data || {};
  } catch {
    return { shipments_today:0, delivered_today:0, failed_attempts:0, pending_shipments:0, cod_collected_today:0, open_tickets:0 };
  }
}

export async function getShipments(limit = 10): Promise<Shipment[]> {
  try {
    const { data } = await (supabase as any).from('shipments').select('id,tracking_no,receiver_name,township,status,rider_name').order('created_at', { ascending: false }).limit(limit);
    return data || [];
  } catch {
    try {
      const { data } = await (supabase as any).from('be_large_shipment_rows').select('id,tracking_no,receiver_name,township,status,rider_name').order('created_at', { ascending: false }).limit(limit);
      return (data || []).map((r: any) => ({ id: r.id, tracking_no: r.tracking_no || r.waybill_no, receiver_name: r.receiver_name || r.customer_name, township: r.township, status: r.status, rider_name: r.rider_name }));
    } catch { return []; }
  }
}

export async function getPlatformEvents(limit = 10): Promise<PlatformEvent[]> {
  try {
    const { data } = await (supabase as any).from('platform_events').select('*').order('created_at', { ascending: false }).limit(limit);
    return data || [];
  } catch {
    try {
      const { data } = await (supabase as any).from('be_cargo_events').select('id,event_type,pickup_id,status,created_at').order('created_at', { ascending: false }).limit(limit);
      return (data || []).map((r: any) => ({ id: r.id, event_name: r.event_type, entity_type: 'pickup', entity_id: r.pickup_id, created_at: r.created_at }));
    } catch { return []; }
  }
}

// ── Additional exports needed by pages ──────────────────────────────────────
export async function getShipmentsLive(limit = 20): Promise<any[]> {
  try {
    const { data, error } = await supabase.from('shipments').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  } catch { return []; }
}

export async function getSupportTickets(limit = 20): Promise<any[]> {
  try {
    const { data, error } = await supabase.from('support_tickets').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  } catch { return []; }
}

export async function getCODReconciliation(filters: any = {}): Promise<any> {
  try {
    const { data, error } = await (supabase as any).rpc('be_cod_reconciliation', { p_filters: filters });
    if (error) throw error;
    return data || { batches: [], summary: {}, total: 0 };
  } catch { return { batches: [], summary: {}, total: 0 }; }
}

export async function getMarketingCampaigns(): Promise<any[]> {
  try {
    const { data, error } = await supabase.from('marketing_campaigns').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  } catch { return []; }
}

export async function createMarketingCampaign(payload: any): Promise<any> {
  try {
    const { data, error } = await supabase.from('marketing_campaigns').insert(payload).select().single();
    if (error) throw error;
    return data;
  } catch (e) { throw e; }
}

export async function updateMarketingCampaign(id: string, payload: any): Promise<any> {
  try {
    const { data, error } = await supabase.from('marketing_campaigns').update(payload).eq('id', id).select().single();
    if (error) throw error;
    return data;
  } catch (e) { throw e; }
}

export async function getRouteStops(routeId: string): Promise<any[]> {
  try {
    const { data, error } = await supabase.from('route_stops').select('*').eq('route_id', routeId).order('stop_order');
    if (error) throw error;
    return data || [];
  } catch { return []; }
}
