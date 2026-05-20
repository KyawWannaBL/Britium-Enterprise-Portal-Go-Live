// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export type Lang = "en" | "my";

export type BdSummary = {
  accounts: number;
  prospects: number;
  marketing_roi: string;
  active_contracts: number;
  expected_revenue: number;
  actual_revenue: number;
  delivery_success: string;
  cs_resolution_rate: string;
  active_upload_code?: string;
  active_test_rows?: number;
};

export type BdMarketingReport = {
  id: string;
  campaign: string;
  spend: number;
  leads: number;
  converted: number;
  roi: string;
  status: string;
  created_at?: string;
};

export type BdCsActivity = {
  id: string;
  ticket_no: string;
  type: string;
  merchant: string;
  issue: string;
  status: string;
  time: string;
  activity_time?: string;
};

export type BdAccount = {
  id: string;
  account_no: string;
  entity_name: string;
  account_type: string;
  contact_name: string;
  phone: string;
  stage: string;
  expected_monthly_revenue: number;
  actual_revenue: number;
  status: string;
  volume_trend: string;
};

export type BdFunnelItem = {
  label_en: string;
  label_my: string;
  val: number;
  color: string;
};

export type BdSnapshot = {
  ok: boolean;
  summary: BdSummary;
  marketing_reports: BdMarketingReport[];
  cs_activities: BdCsActivity[];
  accounts: BdAccount[];
  funnel: BdFunnelItem[];
  strategic_note: string;
  generated_at?: string;
};

function clean(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function numberValue(value: unknown): number {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeSnapshot(raw: any): BdSnapshot {
  const summary = raw?.summary || {};

  return {
    ok: Boolean(raw?.ok ?? true),
    summary: {
      accounts: numberValue(summary.accounts),
      prospects: numberValue(summary.prospects),
      marketing_roi: clean(summary.marketing_roi || "0x"),
      active_contracts: numberValue(summary.active_contracts),
      expected_revenue: numberValue(summary.expected_revenue),
      actual_revenue: numberValue(summary.actual_revenue),
      delivery_success: clean(summary.delivery_success || "0%"),
      cs_resolution_rate: clean(summary.cs_resolution_rate || "0%"),
      active_upload_code: clean(summary.active_upload_code),
      active_test_rows: numberValue(summary.active_test_rows),
    },
    marketing_reports: asArray<any>(raw?.marketing_reports).map((row) => ({
      id: clean(row.id),
      campaign: clean(row.campaign),
      spend: numberValue(row.spend),
      leads: numberValue(row.leads),
      converted: numberValue(row.converted),
      roi: clean(row.roi || "0x"),
      status: clean(row.status || "requested"),
      created_at: clean(row.created_at),
    })),
    cs_activities: asArray<any>(raw?.cs_activities).map((row) => ({
      id: clean(row.id),
      ticket_no: clean(row.ticket_no),
      type: clean(row.type || "Query"),
      merchant: clean(row.merchant),
      issue: clean(row.issue),
      status: clean(row.status || "pending"),
      time: clean(row.time),
      activity_time: clean(row.activity_time),
    })),
    accounts: asArray<any>(raw?.accounts).map((row) => ({
      id: clean(row.id),
      account_no: clean(row.account_no),
      entity_name: clean(row.entity_name),
      account_type: clean(row.account_type || "Merchant"),
      contact_name: clean(row.contact_name),
      phone: clean(row.phone),
      stage: clean(row.stage || "prospect"),
      expected_monthly_revenue: numberValue(row.expected_monthly_revenue),
      actual_revenue: numberValue(row.actual_revenue),
      status: clean(row.status || "Review"),
      volume_trend: clean(row.volume_trend || "0%"),
    })),
    funnel: asArray<any>(raw?.funnel).map((row) => ({
      label_en: clean(row.label_en),
      label_my: clean(row.label_my),
      val: numberValue(row.val),
      color: clean(row.color || "bg-indigo-500"),
    })),
    strategic_note: clean(raw?.strategic_note),
    generated_at: clean(raw?.generated_at),
  };
}

export async function fetchBdBusinessSnapshot(params?: {
  search?: string;
  lang?: Lang;
}): Promise<BdSnapshot> {
  const { data, error } = await (supabase as any).rpc("be_bd_business_snapshot", {
    p_search: params?.search || null,
    p_lang: params?.lang || "en",
  });

  if (error) throw new Error(error.message);

  return normalizeSnapshot(data || {});
}

export async function registerBdAccount(params: {
  entityName: string;
  contactName?: string;
  phone?: string;
  stage?: string;
  expectedMonthlyRevenue?: number;
  notes?: string;
  createdBy?: string;
}) {
  const { data, error } = await (supabase as any).rpc("be_bd_register_account", {
    p_entity_name: params.entityName,
    p_contact_name: params.contactName || null,
    p_phone: params.phone || null,
    p_stage: params.stage || "prospect",
    p_expected_monthly_revenue: params.expectedMonthlyRevenue || 0,
    p_notes: params.notes || null,
    p_created_by: params.createdBy || "bd_manager",
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function createBdCampaignRequest(params: {
  campaign: string;
  spend?: number;
  notes?: string;
  requestedBy?: string;
}) {
  const { data, error } = await (supabase as any).rpc("be_bd_create_campaign_request", {
    p_campaign: params.campaign,
    p_spend: params.spend || 0,
    p_notes: params.notes || null,
    p_requested_by: params.requestedBy || "bd_manager",
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function registerBdCsActivity(params: {
  type?: string;
  merchant?: string;
  issue: string;
  status?: string;
  createdBy?: string;
}) {
  const { data, error } = await (supabase as any).rpc("be_bd_register_cs_activity", {
    p_type: params.type || "Query",
    p_merchant: params.merchant || null,
    p_issue: params.issue,
    p_status: params.status || "pending",
    p_created_by: params.createdBy || "bd_manager",
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function fetchBdMonthlyBusinessReport(month?: string) {
  const { data, error } = await (supabase as any).rpc("be_bd_monthly_business_report", {
    p_month: month || null,
  });

  if (error) throw new Error(error.message);
  return data;
}

export function downloadJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  anchor.click();

  URL.revokeObjectURL(url);
}
