// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export type DataEntryTemplateRow = Record<string, any>;

function asArray<T = any>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export async function fetchDataEntryBatchTemplate(pickupId: string, search = "") {
  const { data, error } = await (supabase as any).rpc("be_data_entry_batch_template_snapshot", {
    p_pickup_id: pickupId,
    p_search: search || null,
  });
  if (error) throw new Error(error.message);
  return {
    pickup: data?.pickup || {},
    rows: asArray<DataEntryTemplateRow>(data?.rows),
    rule: data?.rule || "",
  };
}

export async function saveDataEntryBatchTemplateRows(params: {
  pickupId: string;
  rows: DataEntryTemplateRow[];
  submittedBy?: string;
}) {
  const { data, error } = await (supabase as any).rpc("be_save_data_entry_batch_template_rows", {
    p_pickup_id: params.pickupId,
    p_rows: params.rows,
    p_submitted_by: params.submittedBy || "data_entry",
  });
  if (error) throw new Error(error.message);
  return data;
}
