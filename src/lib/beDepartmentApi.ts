// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

async function rpc<T = any>(name: string, args: Record<string, any> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name as any, args as any);
  if (error) throw error;
  return data as T;
}

export const beDepartmentApi = {
  csSnapshot: (search?: string) => rpc('be_cs_snapshot', { p_search: search ?? null }),
  csCreateOrderBatch: (payload: { merchant_code: string; merchant_name: string; pickup_date: string; items: any[] }) =>
    rpc('be_cs_create_order_batch', { p_merchant_code: payload.merchant_code, p_merchant_name: payload.merchant_name, p_pickup_date: payload.pickup_date, p_items: payload.items }),
  csCreateTicket: (payload: { way_id: string; issue_type: string; title: string; description?: string; priority?: string; source?: string }) =>
    rpc('be_cs_create_ticket', { p_way_id: payload.way_id, p_issue_type: payload.issue_type, p_title: payload.title, p_description: payload.description ?? null, p_priority: payload.priority ?? 'medium', p_source: payload.source ?? 'manual' }),
  csLogCall: (payload: { way_id: string; direction: string; caller_name?: string; caller_phone?: string; category?: string; summary: string; call_required?: boolean }) =>
    rpc('be_cs_log_call', { p_way_id: payload.way_id, p_direction: payload.direction, p_caller_name: payload.caller_name ?? null, p_caller_phone: payload.caller_phone ?? null, p_category: payload.category ?? null, p_summary: payload.summary, p_call_required: payload.call_required ?? false }),
  riderFailedDeliveryToCsTicket: (payload: { way_id: string; reason_code: string; note?: string }) =>
    rpc('be_rider_failed_delivery_to_cs_ticket', { p_way_id: payload.way_id, p_reason_code: payload.reason_code, p_note: payload.note ?? null }),

  bdmSnapshot: (days = 30) => rpc('be_bdm_snapshot', { p_days: days }),
  bdmUpsertCustomTariff: (payload: { merchant_code: string; merchant_name?: string; city?: string; township?: string; base_fee: number; weight_fee?: number; rebate_percent?: number; note?: string }) =>
    rpc('be_bdm_upsert_custom_tariff', { p_merchant_code: payload.merchant_code, p_merchant_name: payload.merchant_name ?? null, p_city: payload.city ?? 'Yangon', p_township: payload.township ?? null, p_base_fee: payload.base_fee, p_weight_fee: payload.weight_fee ?? 0, p_rebate_percent: payload.rebate_percent ?? 0, p_note: payload.note ?? null }),

  marketingSnapshot: () => rpc('be_marketing_snapshot'),
  marketingCreateCampaign: (payload: { title: string; channel?: string; campaign_type?: string; start_date?: string; end_date?: string; budget?: number; target?: Record<string, any> }) =>
    rpc('be_marketing_create_campaign', { p_title: payload.title, p_channel: payload.channel ?? 'viber', p_campaign_type: payload.campaign_type ?? 'promotion', p_start_date: payload.start_date ?? null, p_end_date: payload.end_date ?? null, p_budget: payload.budget ?? 0, p_target: payload.target ?? {} }),
  marketingReceiveEscalation: (payload: { source_department: string; issue_type: string; title: string; description?: string; entity_type?: string; entity_name?: string; priority?: string }) =>
    rpc('be_marketing_receive_escalation', { p_source_department: payload.source_department, p_issue_type: payload.issue_type, p_title: payload.title, p_description: payload.description ?? null, p_entity_type: payload.entity_type ?? null, p_entity_name: payload.entity_name ?? null, p_priority: payload.priority ?? 'medium' }),

  warehouseOpsSnapshot: (search?: string) => rpc('be_warehouse_ops_snapshot', { p_search: search ?? null }),
  warehouseReceiveTempQr: (payload: { qr_text: string; checked_weight_kg?: number; status?: string; warehouse_location?: string; note?: string }) =>
    rpc('be_warehouse_receive_temp_qr', { p_qr_text: payload.qr_text, p_checked_weight_kg: payload.checked_weight_kg ?? null, p_status: payload.status ?? null, p_warehouse_location: payload.warehouse_location ?? null, p_note: payload.note ?? null }),
  dispatchScanLoad: (payload: { route_id: string; way_id: string; vehicle_no?: string }) =>
    rpc('be_dispatch_scan_load', { p_route_id: payload.route_id, p_way_id: payload.way_id, p_vehicle_no: payload.vehicle_no ?? null }),
  dispatchLockStatus: (route_id: string) => rpc('be_dispatch_lock_status', { p_route_id: route_id }),
  rtoIntake: (payload: { way_id: string; reason_code: string; note?: string }) =>
    rpc('be_rto_intake', { p_way_id: payload.way_id, p_reason_code: payload.reason_code, p_note: payload.note ?? null }),

  financeSnapshot: (search?: string) => rpc('be_finance_snapshot', { p_search: search ?? null }),
  financeSubmitCashHandover: (payload: { rider_id?: string; branch_code?: string; expected_amount: number; submitted_amount: number; receiver_role?: string; receiver_signature_file_id?: string; records?: any[]; checklist?: Record<string, any>; notes?: string }) =>
    rpc('be_finance_submit_cash_handover', { p_rider_id: payload.rider_id ?? null, p_branch_code: payload.branch_code ?? null, p_expected_amount: payload.expected_amount, p_submitted_amount: payload.submitted_amount, p_receiver_role: payload.receiver_role ?? 'finance_staff', p_receiver_signature_file_id: payload.receiver_signature_file_id ?? null, p_records: payload.records ?? [], p_checklist: payload.checklist ?? {}, p_notes: payload.notes ?? null }),
  financeDecideCashHandover: (payload: { handover_id: string; status: 'accepted' | 'rejected' | 'needs_review'; reason_code?: string; note?: string }) =>
    rpc('be_finance_decide_cash_handover', { p_handover_id: payload.handover_id, p_status: payload.status, p_reason_code: payload.reason_code ?? null, p_note: payload.note ?? null }),
  financeCreateMerchantRemittance: (payload: { merchant_code: string; period_start: string; period_end: string; rebates?: number }) =>
    rpc('be_finance_create_merchant_remittance', { p_merchant_code: payload.merchant_code, p_period_start: payload.period_start, p_period_end: payload.period_end, p_rebates: payload.rebates ?? 0 }),

  goLiveSnapshot: () => rpc('be_department_portal_go_live_snapshot')
};

export default beDepartmentApi;
