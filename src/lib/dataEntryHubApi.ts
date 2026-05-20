// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export async function getDataEntryHubSnapshot(pickupId?: string, search?: string) {
  const { data, error } = await supabase.rpc('be_data_entry_hub_snapshot' as any, {
    p_pickup_id: pickupId || null,
    p_search: search || null,
  });
  if (error) throw error;
  return data;
}

export async function saveDataEntryRow(input: {
  pickupId: string;
  merchantId: string;
  merchantName: string;
  customerName: string;
  customerPhone: string;
  township: string;
  deliveryAddress: string;
  pickerWeightKg: number;
  dataEntryWeightKg: number;
  photoUrl?: string;
  codAmount: number;
  rowId?: string | null;
}) {
  const { data, error } = await supabase.rpc('be_data_entry_save_row' as any, {
    p_pickup_id: input.pickupId,
    p_merchant_id: input.merchantId,
    p_merchant_name: input.merchantName,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_township: input.township,
    p_delivery_address: input.deliveryAddress,
    p_picker_weight_kg: input.pickerWeightKg || 0,
    p_data_entry_weight_kg: input.dataEntryWeightKg || 0,
    p_photo_url: input.photoUrl || null,
    p_cod_amount: input.codAmount || 0,
    p_row_id: input.rowId || null,
  });
  if (error) throw error;
  return data;
}

export async function finalizeDataEntryBatch(pickupId: string, actor = 'DATA_ENTRY') {
  const { data, error } = await supabase.rpc('be_data_entry_finalize_batch' as any, {
    p_pickup_id: pickupId,
    p_actor: actor,
  });
  if (error) throw error;
  return data;
}

export async function nextWayId(pickupId: string, merchantId: string) {
  const { data, error } = await supabase.rpc('be_data_entry_next_way_id' as any, {
    p_pickup_id: pickupId,
    p_merchant_id: merchantId,
    p_pickup_date: new Date().toISOString(),
  });
  if (error) throw error;
  return data as string;
}
