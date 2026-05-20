// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import {
  deliveryId,
  fetchWorkflowSnapshot,
  merchantName,
  mmk,
  safeText,
  toNumber,
  township,
} from "@/lib/workflowPortalApi";

async function rpc(name: string, args: Record<string, any> = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}

async function list(table: string, limit = 500) {
  const { data, error } = await (supabase as any).from(table).select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

function clean(value: any, fallback = "") {
  const text = String(value ?? "").trim();
  if (!text || text === "null" || text === "undefined" || text === "-") return fallback;
  return text;
}

function normalizeRows(value: any) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.rows)) return value.rows;
  if (Array.isArray(value?.data)) return value.data;
  return [];
}

function statusOf(row: any) {
  return clean(row?.status || row?.warehouse_status || row?.delivery_status || "pending").toLowerCase();
}

function isDelivered(row: any) {
  return ["delivered", "successful", "completed", "success"].includes(statusOf(row));
}

function isFailed(row: any) {
  return ["failed", "cancelled", "damaged", "lost", "exception", "delivery_failed"].includes(statusOf(row));
}

function isReturn(row: any) {
  return ["return", "returned", "returned_to_sender", "rts"].includes(statusOf(row));
}

export function normalizeWaybill(row: any) {
  const way = deliveryId(row);
  const itemPrice = toNumber(row?.item_price || row?.declared_value || row?.cod_item_amount || 0);
  const deliFee = toNumber(row?.deli_fee_os || row?.delivery_fee || row?.merchant_charge || row?.standard_charge || 0);
  const surcharge = toNumber(row?.surcharge || row?.weight_surcharge || 0);
  const finalCod = toNumber(row?.final_cod || row?.cod_amount || itemPrice + deliFee + surcharge);

  return {
    ...row,
    id: row?.id || way,
    way_id: way,
    deliver_way_id: row?.deliver_way_id || row?.delivery_way_id || row?.tracking_no || way,
    merchant_name: merchantName(row),
    receiver_name: safeText(row?.receiver_name || row?.recipient_name || row?.customer_name, ""),
    receiver_phone: safeText(row?.receiver_phone || row?.recipient_phone || row?.phone, ""),
    township: township(row),
    delivery_address: safeText(row?.delivery_address || row?.receiver_address || row?.recipient_address || row?.address, ""),
    status: statusOf(row),
    item_price: itemPrice,
    deli_fee_os: deliFee,
    delivery_fee: deliFee,
    surcharge,
    final_cod: finalCod,
    cod_amount: finalCod,
    weight_kg: toNumber(row?.weight_kg || row?.weight || 0),
    assigned_primary: safeText(row?.assigned_rider_code || row?.assigned_driver_code || row?.assigned_primary || "", ""),
    assigned_secondary: safeText(row?.assigned_helper_code || row?.assigned_secondary || "", ""),
  };
}

function summarize(waybills: any[], pickups: any[]) {
  const delivered = waybills.filter(isDelivered).length;
  const failed = waybills.filter(isFailed).length;
  const active = waybills.filter((r) => !isDelivered(r) && !isFailed(r) && !isReturn(r)).length;
  const successRate = waybills.length ? Math.round((delivered / waybills.length) * 100) : 0;
  const codToCollect = waybills.filter((r) => !isDelivered(r)).reduce((sum, row) => sum + toNumber(row.final_cod || row.cod_amount), 0);

  return {
    pending_pickups: pickups.filter((r) => !String(r?.assignment_status || r?.status || "").toLowerCase().includes("assigned")).length,
    hub_processing: waybills.filter((r) => ["draft", "hub_processing", "warehouse_received", "pending"].includes(statusOf(r))).length,
    active_dispatch: active,
    delivered,
    failed,
    returns: waybills.filter(isReturn).length,
    success_rate: `${successRate}%`,
    cod_to_collect: codToCollect,
    cod_to_collect_label: mmk(codToCollect),
  };
}

export async function fetchDeliveryHubSnapshot() {
  const warnings: string[] = [];
  try {
    const data = await rpc("be_delivery_hub_snapshot", { p_limit: 1500 });
    const waybills = normalizeRows(data?.waybills || data?.shipments).map(normalizeWaybill);
    const pickups = normalizeRows(data?.pickups);
    return {
      waybills,
      pickups,
      merchants: normalizeRows(data?.merchants),
      riders: normalizeRows(data?.riders),
      drivers: normalizeRows(data?.drivers),
      helpers: normalizeRows(data?.helpers),
      townships: normalizeRows(data?.townships),
      routes: normalizeRows(data?.routes),
      financeRows: normalizeRows(data?.financeRows || data?.finance_rows),
      warnings: [],
      summary: data?.summary || summarize(waybills, pickups),
    };
  } catch (error: any) {
    warnings.push(error?.message || String(error));
  }

  const workflow = await fetchWorkflowSnapshot();
  const waybills = (workflow.waybills || []).map(normalizeWaybill);
  const pickups = workflow.pickups || [];
  const getFallback = async (table: string) => { try { return await list(table, 500); } catch { return []; } };
  const [merchants, riders, townships, routes] = await Promise.all([
    getFallback("delivery_hub_merchants"),
    getFallback("delivery_hub_riders"),
    getFallback("delivery_hub_township_pricing"),
    getFallback("delivery_hub_routes"),
  ]);

  return {
    waybills,
    pickups,
    merchants,
    riders,
    drivers: riders.filter((r: any) => String(r.role || r.type || "").toLowerCase().includes("driver")),
    helpers: riders.filter((r: any) => String(r.role || r.type || "").toLowerCase().includes("helper")),
    townships,
    routes,
    financeRows: waybills.filter(isDelivered),
    warnings: warnings.filter((w) => !String(w).toLowerCase().includes("schema cache")),
    summary: summarize(waybills, pickups),
  };
}

export async function saveDeliveryHubMerchant(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_save_merchant", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const row = {
      merchant_code: payload.merchant_code || payload.code || payload.business_name?.slice(0, 8)?.toUpperCase(),
      merchant_name: payload.business_name || payload.merchant_name,
      phone_primary: payload.phone_primary || payload.phone,
      pickup_township: payload.pickup_township,
      pickup_address: payload.pickup_address,
      payout_method: payload.payout_method,
      payout_account_ref: payload.account_ref,
      account_holder_name: payload.account_holder_name,
      billing_rules: payload.billing_rules || {},
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await (supabase as any).from("delivery_hub_merchants").upsert(row, { onConflict: "merchant_code" }).select("*").single();
    if (error) throw error; return data;
  }
}

export async function saveDeliveryHubRider(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_save_rider", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const employeeId = payload.employee_id || payload.employeeId || payload.rider_code || payload.code || `RD-${Date.now()}`;
    const row = {
      employee_id: employeeId, rider_code: employeeId, name: payload.name, phone: payload.phone,
      role: payload.role || payload.type || "rider", platform: payload.platform || "Android",
      status: payload.status || "online", zone: payload.zone || "Zone A", vehicle_no: payload.vehicle_no || payload.vehicle,
      is_rider_enabled: payload.is_rider_enabled ?? true, updated_at: new Date().toISOString(),
    };
    const { data, error } = await (supabase as any).from("delivery_hub_riders").upsert(row, { onConflict: "employee_id" }).select("*").single();
    if (error) throw error; return data;
  }
}

export async function saveTownshipPricing(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_save_township_pricing", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const row = { destination_name: payload.destination_name || payload.name, zone: payload.zone || "Zone A", base_fee: toNumber(payload.base_fee || payload.fee), destination_type: payload.destination_type || payload.category || "township", updated_at: new Date().toISOString() };
    const { data, error } = await (supabase as any).from("delivery_hub_township_pricing").upsert(row, { onConflict: "destination_name" }).select("*").single();
    if (error) throw error; return data;
  }
}

export async function createPickupTask(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_create_pickup_task", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const row = {
      pickup_id: payload.pickup_id || `PU-${Date.now()}`, merchant_code: payload.merchant_code, merchant_name: payload.merchant_name,
      pickup_address: payload.pickup_address, pickup_township: payload.pickup_township,
      estimated_parcels: toNumber(payload.estimated_parcels || payload.parcel_count, 1), vehicle_type: payload.vehicle_type || "Motorbike",
      assigned_rider_code: payload.assigned_rider_code, dispatcher_notes: payload.notes,
      status: "pickup_assigned", updated_at: new Date().toISOString(),
    };
    const { data, error } = await (supabase as any).from("pickup_requests").insert(row).select("*").single();
    if (error) throw error; return data;
  }
}

export async function saveHubEntry(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_save_hub_entry", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const wayId = payload.deliver_way_id || payload.delivery_way_id || `D-${payload.pickup_id || "HUB"}-${Date.now()}`;
    const row = normalizeWaybill({ ...payload, deliver_way_id: wayId, delivery_way_id: wayId, tracking_no: wayId, status: payload.status || "hub_processing", updated_at: new Date().toISOString() });
    const { data, error } = await (supabase as any).from("delivery_waybills").upsert(row, { onConflict: "deliver_way_id" }).select("*").single();
    if (error) throw error; return data;
  }
}

export async function updateHubWaybill(wayId: string, payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_update_waybill", { p_way_id: wayId, p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const patch = { ...payload, updated_at: new Date().toISOString() };
    const { data, error } = await (supabase as any).from("delivery_waybills").update(patch).or(`deliver_way_id.eq.${wayId},delivery_way_id.eq.${wayId},tracking_no.eq.${wayId}`).select("*").maybeSingle();
    if (error) throw error; return data;
  }
}

export async function deleteHubWaybill(wayId: string, reason = "", actorRole?: string) {
  try { return await rpc("be_delivery_hub_delete_waybill", { p_way_id: wayId, p_reason: reason || null, p_actor_role: actorRole || null }); }
  catch { return updateHubWaybill(wayId, { status: "deleted", delete_reason: reason }, actorRole); }
}

export async function dispatchRoute(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_dispatch_route", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const routeId = payload.route_id || `RT-${Date.now()}`;
    const items = Array.isArray(payload.items) ? payload.items : [];
    const { data: route, error } = await (supabase as any).from("delivery_hub_routes").insert({
      route_id: routeId, assigned_rider_code: payload.assigned_rider_code, assigned_driver_code: payload.assigned_driver_code,
      assigned_helper_code: payload.assigned_helper_code, vehicle_plate: payload.vehicle_plate, status: "dispatched",
      total_cod: items.reduce((sum: number, row: any) => sum + toNumber(row.final_cod || row.cod_amount), 0), item_count: items.length,
    }).select("*").single();
    if (error) throw error;
    await Promise.allSettled(items.map((item: any) => updateHubWaybill(item.way_id || deliveryId(item), { status: "in-transit", route_id: routeId, assigned_rider_code: payload.assigned_rider_code, assigned_driver_code: payload.assigned_driver_code, assigned_helper_code: payload.assigned_helper_code })));
    return route;
  }
}

export async function confirmMerchantPayment(payload: Record<string, any>, actorRole?: string) {
  try { return await rpc("be_delivery_hub_confirm_payment", { p_payload: payload, p_actor_role: actorRole || null }); }
  catch {
    const { data, error } = await (supabase as any).from("delivery_hub_finance_settlements").insert({
      merchant_code: payload.merchant_code, merchant_name: payload.merchant_name, total_cod: toNumber(payload.total_cod),
      total_fees: toNumber(payload.total_fees), total_surcharge: toNumber(payload.total_surcharge), net_payout: toNumber(payload.net_payout),
      transaction_ref: payload.transaction_ref, status: "confirmed",
    }).select("*").single();
    if (error) throw error; return data;
  }
}

export function exportRowsToCsv(filename: string, rows: any[]) {
  const headers = ["Waybill ID","Merchant","Receiver","Phone","Township","Address","Status","COD","Assigned Primary","Assigned Secondary"];
  const csv = [headers.join(","), ...rows.map((row) => [
    row.way_id, row.merchant_name, row.receiver_name, row.receiver_phone, row.township, row.delivery_address, row.status, row.final_cod, row.assigned_primary, row.assigned_secondary,
  ].map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
}
