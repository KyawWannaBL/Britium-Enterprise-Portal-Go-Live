// @ts-nocheck

import { supabase } from "@/integrations/supabase/client";

export type JsonRecord = Record<string, any>;

export async function rpcJson<T = JsonRecord>(name: string, args: JsonRecord = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name as any, args as any);
  if (error) throw error;
  return data as T;
}

export const beApi = {
  auditSnapshot: (filters: JsonRecord = {}) =>
    rpcJson("be_audit_snapshot", {
      p_actor: filters.actor || null,
      p_action: filters.action || null,
      p_resource: filters.resource || null,
      p_date_from: filters.dateFrom || null,
      p_date_to: filters.dateTo || null,
    }),

  documentSnapshot: (entityType?: string, entityId?: string, search?: string) =>
    rpcJson("be_document_vault_snapshot", {
      p_entity_type: entityType || null,
      p_entity_id: entityId || null,
      p_search: search || null,
    }),

  submitDocument: (payload: JsonRecord) =>
    rpcJson("be_document_submit", { p_payload: payload }),

  approveDocument: (id: string, side: "britium" | "counterparty", approverName?: string, note?: string) =>
    rpcJson("be_document_approve", {
      p_document_id: id,
      p_side: side,
      p_approver_name: approverName || null,
      p_note: note || null,
    }),

  rejectDocument: (id: string, note?: string) =>
    rpcJson("be_document_reject", { p_document_id: id, p_note: note || null }),

  hrSnapshot: (search?: string) =>
    rpcJson("be_hr_detailed_snapshot", { p_search: search || null }),

  upsertEmployee: (payload: JsonRecord) =>
    rpcJson("be_hr_upsert_employee", { p_payload: payload }),

  departmentSnapshot: (department: "marketing" | "business_development", search?: string) =>
    rpcJson("be_department_portal_snapshot", { p_department: department, p_search: search || null }),

  departmentUpsert: (department: string, entity: string, payload: JsonRecord) =>
    rpcJson("be_department_upsert", { p_department: department, p_entity: entity, p_payload: payload }),

  createEscalation: (payload: JsonRecord) =>
    rpcJson("be_create_department_escalation", { p_payload: payload }),

  escalationAction: (id: string, action: string, note?: string) =>
    rpcJson("be_department_escalation_action", {
      p_escalation_id: id,
      p_action: action,
      p_note: note || null,
    }),

  exceptionSnapshot: (search?: string) =>
    rpcJson("be_exception_snapshot", { p_search: search || null }),

  exceptionAction: (id: string, action: string, note?: string) =>
    rpcJson("be_exception_action", { p_case_id: id, p_action: action, p_note: note || null }),

  fieldPortalSnapshot: (role: "rider" | "driver" | "helper", search?: string) =>
    rpcJson("be_field_portal_snapshot", { p_role: role, p_search: search || null }),

  settingsSnapshot: () => rpcJson("be_settings_snapshot"),
  updateProfile: (payload: JsonRecord) => rpcJson("be_settings_update_profile", { p_payload: payload }),
};

export async function uploadDocumentFile(file: File, pathPrefix = "general") {
  const safeName = `${Date.now()}-${file.name}`.replace(/[^A-Za-z0-9._-]+/g, "_");
  const path = `${pathPrefix}/${safeName}`;
  const { data, error } = await supabase.storage.from("be-documents").upload(path, file, { upsert: false });
  if (error) throw error;
  const { data: signed } = await supabase.storage.from("be-documents").createSignedUrl(data.path, 60 * 60 * 24 * 7);
  return {
    path: data.path,
    file_url: signed?.signedUrl || data.path,
    file_name: file.name,
    mime_type: file.type,
  };
}
