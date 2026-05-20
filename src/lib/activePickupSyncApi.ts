// @ts-nocheck

import { supabase } from '@/integrations/supabase/client';

export type ActivePickupBatch = {
  pickup_id: string;
  upload_code?: string;
  merchant_code?: string;
  merchant_name?: string;
  sender_name?: string;
  sender_phone?: string;
  pickup_address?: string;
  pickup_township?: string;
  parcel_count?: number;
  cod_total?: number;
  actual_collect_total?: number;
  completed_proofs?: number;
  picked_count?: number;
  visibility_status?: string;
};

export type ActivePickupParcel = {
  tracking_no: string;
  pickup_id: string;
  upload_code?: string;
  merchant_name?: string;
  customer_name?: string;
  customer_phone?: string;
  township?: string;
  delivery_address?: string;
  item_value?: number;
  delivery_fee_os?: number;
  cod_amount?: number;
  actual_collect?: number;
  weight_kg?: number;
  picker_status?: string;
  picker_weight_kg?: number;
  picker_photo_paths?: string[];
  picker_photo_urls?: string[];
  sender_approval_status?: string;
  ground_proof_status?: string;
  picked_at?: string;
  sender_signed_at?: string;
};

export async function fetchActivePickupBatches(search = ''): Promise<ActivePickupBatch[]> {
  const { data, error } = await (supabase as any).rpc('be_field_pickup_batches', {
    p_search: search || null,
  });

  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function fetchActivePickupParcels(
  pickupId: string,
  search = ''
): Promise<ActivePickupParcel[]> {
  const { data, error } = await (supabase as any).rpc('be_field_pickup_parcels', {
    p_pickup_id: pickupId,
    p_search: search || null,
  });

  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function fetchPickupAutofill(pickupId: string) {
  const { data, error } = await (supabase as any).rpc('be_pickup_autofill_by_pickup_id', {
    p_pickup_id: pickupId,
  });

  if (error) throw error;
  return data;
}

export function subscribeOperationalRealtime(onChange: () => void) {
  const channel = supabase
    .channel('enterprise-rider-operational-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'be_large_shipment_rows' },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'shipments' },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'be_case_visibility_control' },
      onChange
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
