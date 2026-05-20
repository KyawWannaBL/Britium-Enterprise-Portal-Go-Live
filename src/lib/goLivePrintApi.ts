// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export type PickupOption = {
  pickup_id: string;
  label: string;
  merchant_name?: string;
  parcel_count?: number;
};

async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}

export async function getPickupOptions(): Promise<PickupOption[]> {
  try {
    const data = await rpc('be_invoice_pickup_options', {});
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getInvoicePrintRows(pickupId: string) {
  try {
    const data = await rpc('be_invoice_print_rows', { p_pickup_id: pickupId });
    return data || { rows: [], summary: {} };
  } catch {
    return { rows: [], summary: {} };
  }
}

export async function generateInvoiceForPickup(pickupId: string, opts: any = {}) {
  try {
    return await rpc('be_generate_invoice', { p_pickup_id: pickupId, p_opts: opts });
  } catch (e) {
    throw e;
  }
}

export async function fetchPrintQueue(filters: any = {}) {
  try {
    return await rpc('be_print_queue_snapshot', { p_filters: filters });
  } catch {
    return { batches: [], summary: {} };
  }
}

export async function markPrinted(ids: string[]) {
  return rpc('be_mark_printed', { p_ids: ids });
}
