// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export type BatchTemplateRow = {
  upload_code?: string;
  pickup_id?: string;
  tracking_no: string;
  way_id?: string;
  merchant_name?: string;
  customer_name?: string;
  customer_phone?: string;
  township?: string;
  delivery_address?: string;
  item_value?: number;
  delivery_fee_os?: number;
  cod_amount?: number;
  actual_collect?: number;
  data_entry_weight_kg?: number;
  picker_weight_kg?: number;
  weight_variance_kg?: number;
  weight_alert?: boolean;
  picker_status?: string;
  photo_status?: string;
  photo_count?: number;
  picker_photo_urls?: string[];
  sender_approval_status?: string;
  sender_signature_url?: string | null;
  validation_status?: string;
  data_entry_note?: string;
};

export type BatchTemplateSnapshot = {
  pickup: {
    pickup_id: string;
    upload_code?: string;
    merchant_name?: string;
    merchant_code?: string;
    sender_name?: string;
    sender_phone?: string;
    pickup_address?: string;
    pickup_time?: string;
    parcel_count?: number;
    total_cod?: number;
    total_actual_collect?: number;
  };
  rows: BatchTemplateRow[];
  master_options?: Record<string, any[]>;
};

export async function fetchPickupAutofill(pickupId: string) {
  const { data, error } = await (supabase as any).rpc('be_pickup_autofill_by_pickup_id', {
    p_pickup_id: pickupId || null,
  });

  if (error) throw error;
  return data;
}

export async function fetchDataEntryBatchTemplate(pickupId: string, search = ''): Promise<BatchTemplateSnapshot> {
  const { data, error } = await (supabase as any).rpc('be_data_entry_batch_template_snapshot', {
    p_pickup_id: pickupId || null,
    p_search: search || null,
  });

  if (error) throw error;

  return {
    pickup: data?.pickup || { pickup_id: pickupId },
    rows: Array.isArray(data?.rows) ? data.rows : [],
    master_options: data?.master_options || {},
  };
}

export async function fetchDataEntryPhotoReview(pickupId: string) {
  const { data, error } = await (supabase as any).rpc('be_data_entry_parcel_photo_review', {
    p_pickup_id: pickupId || null,
  });

  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function saveDataEntryBatchRows(params: {
  pickupId: string;
  rows: BatchTemplateRow[];
  submittedBy?: string | null;
}) {
  const { data, error } = await (supabase as any).rpc('be_save_data_entry_batch_template_rows', {
    p_pickup_id: params.pickupId,
    p_rows: params.rows,
    p_submitted_by: params.submittedBy || 'data_entry',
  });

  if (error) throw error;
  return data;
}

export async function finalizeDataEntryBatch(pickupId: string, uploadCode = 'FULL-PICKUP-LIST-20260508') {
  const { data, error } = await (supabase as any).rpc('be_finalize_data_entry_submission', {
    p_upload_code: uploadCode,
    p_auto_generate_wayplan: true,
    p_group_by: 'township',
  });

  if (error) throw error;
  return data;
}
