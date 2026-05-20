// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}
export async function fetchQRWorkflowBatch(batchId: string) {
  try { return await rpc('be_qr_workflow_batch', { p_batch_id: batchId }); }
  catch { return null; }
}
export async function submitQRScan(payload: any) {
  return rpc('be_qr_scan_submit', { p_payload: payload });
}
export async function fetchQRWorkflowList(filters: any = {}) {
  try { return await rpc('be_qr_workflow_list', { p_filters: filters }); }
  catch { return []; }
}

export async function recordQrWorkflowStep(payload: any) {
  return rpc('be_qr_record_step', { p_payload: payload });
}

export async function acknowledgeWorkflow(workflowId: string, actorId?: string) {
  return rpc('be_qr_acknowledge', { p_workflow_id: workflowId, p_actor_id: actorId || null });
}

export async function bumpReminder(workflowId: string) {
  return rpc('be_qr_bump_reminder', { p_workflow_id: workflowId });
}
