// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export type BranchCode = "MDY" | "NPT" | "YGN" | string;

export type BranchNode = {
  id?: string;
  branch_code: BranchCode;
  branch_name: string;
  city?: string | null;
  region?: string | null;
  active?: boolean;
  [key: string]: any;
};

export type BranchPickup = {
  id?: string;
  pickup_id: string;
  merchant_code?: string | null;
  merchant_name?: string | null;
  sender_name?: string | null;
  sender_phone?: string | null;
  pickup_address?: string | null;
  township?: string | null;
  city_region?: string | null;
  branch_code?: string | null;
  status?: string | null;
  warehouse_status?: string | null;
  parcel_count?: number | null;
  cod_amount?: number | null;
  rider_id?: string | null;
  driver_id?: string | null;
  helper_id?: string | null;
  vehicle_code?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: any;
};

export type BranchNotification = {
  id?: string;
  pickup_id?: string | null;
  wayplan_id?: string | null;
  target_role?: string | null;
  target_branch?: string | null;
  title?: string | null;
  body?: string | null;
  read_at?: string | null;
  created_at?: string | null;
  [key: string]: any;
};

export type BranchCargoEvent = {
  id?: string;
  pickup_id?: string | null;
  wayplan_id?: string | null;
  event_type?: string | null;
  status?: string | null;
  actor_role?: string | null;
  actor_id?: string | null;
  notes?: string | null;
  created_at?: string | null;
  [key: string]: any;
};

export type BranchTransfer = {
  id?: string;
  transfer_id?: string;
  transfer_number?: string;
  from_branch_code?: string | null;
  to_branch_code?: string | null;
  status?: string | null;
  pickup_count?: number | null;
  cod_amount?: number | null;
  vehicle_code?: string | null;
  bag_code?: string | null;
  seal_code?: string | null;
  created_at?: string | null;
  [key: string]: any;
};

export type BranchSnapshot = {
  branch: BranchNode | null;
  pickups: BranchPickup[];
  notifications: BranchNotification[];
  cargoEvents: BranchCargoEvent[];
  transfers: BranchTransfer[];
  metrics: {
    assignedPickups: number;
    received: number;
    outboundReady: number;
    exceptions: number;
    unreadNotifications: number;
    codExposure: number;
  };
  source: string;
  warnings: string[];
};

const FALLBACK_BRANCHES: BranchNode[] = [
  {
    branch_code: "MDY",
    branch_name: "Mandalay Branch Office",
    city: "Mandalay",
    region: "Mandalay",
    active: true,
  },
  {
    branch_code: "NPT",
    branch_name: "Naypyitaw Branch Office",
    city: "Naypyitaw",
    region: "Naypyitaw",
    active: true,
  },
];

function text(value: any, fallback = "") {
  const out = String(value ?? "").trim();
  if (!out || out.toLowerCase() === "undefined" || out.toLowerCase() === "null") return fallback;
  return out;
}

function n(value: any) {
  const parsed = Number(String(value ?? 0).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function valueOf(row: any, keys: string[], fallback: any = null) {
  for (const key of keys) {
    const value = row?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") return value;
  }
  return fallback;
}

function arrayOf(value: any) {
  return Array.isArray(value) ? value : [];
}

function lower(value: any) {
  return text(value).toLowerCase();
}

function normalizeBranch(row: any): BranchNode {
  return {
    ...row,
    id: valueOf(row, ["id"]),
    branch_code: text(valueOf(row, ["branch_code", "code", "node_code"], "")),
    branch_name: text(valueOf(row, ["branch_name", "name", "node_name"], "")),
    city: valueOf(row, ["city", "location", "township"]),
    region: valueOf(row, ["region", "state"]),
    active: row.active !== false && row.is_active !== false,
  };
}

function normalizePickup(row: any): BranchPickup {
  const pickupId = valueOf(row, ["pickup_id", "pickup_way_id", "pickup_request_id", "way_id", "id"], "");
  return {
    ...row,
    id: row.id,
    pickup_id: String(pickupId),
    merchant_code: valueOf(row, ["merchant_code", "customer_code", "client_code"]),
    merchant_name: valueOf(row, ["merchant_name", "customer_name", "sender_name", "business_name"]),
    sender_name: valueOf(row, ["sender_name", "merchant_name", "customer_name"]),
    sender_phone: valueOf(row, ["sender_phone", "phone", "merchant_phone", "customer_phone"]),
    pickup_address: valueOf(row, ["pickup_address", "sender_address", "address"]),
    township: valueOf(row, ["township", "pickup_township", "sender_township"]),
    city_region: valueOf(row, ["city_region", "city", "region"]),
    branch_code: valueOf(row, ["branch_code", "assigned_branch", "destination_branch", "target_branch"]),
    status: valueOf(row, ["status", "pickup_status", "workflow_status"], "submitted"),
    warehouse_status: valueOf(row, ["warehouse_status", "branch_status"]),
    parcel_count: n(valueOf(row, ["parcel_count", "expected_parcel_count", "count"], 0)),
    cod_amount: n(valueOf(row, ["cod_amount", "cod", "total_cod"], 0)),
    rider_id: valueOf(row, ["rider_id", "assigned_rider_id"]),
    driver_id: valueOf(row, ["driver_id", "assigned_driver_id"]),
    helper_id: valueOf(row, ["helper_id", "assigned_helper_id"]),
    vehicle_code: valueOf(row, ["vehicle_code", "vehicle_plate", "fleet_code"]),
    created_at: valueOf(row, ["created_at"]),
    updated_at: valueOf(row, ["updated_at"]),
  };
}

function normalizeNotification(row: any): BranchNotification {
  return {
    ...row,
    id: valueOf(row, ["id"]),
    pickup_id: valueOf(row, ["pickup_id", "source_key"]),
    wayplan_id: valueOf(row, ["wayplan_id"]),
    target_role: valueOf(row, ["target_role"]),
    target_branch: valueOf(row, ["target_branch", "branch_code"]),
    title: valueOf(row, ["title", "notification_title"], "Notification"),
    body: valueOf(row, ["body", "message", "notification_body"]),
    read_at: valueOf(row, ["read_at"]),
    created_at: valueOf(row, ["created_at"]),
  };
}

function normalizeTransfer(row: any): BranchTransfer {
  return {
    ...row,
    id: valueOf(row, ["id"]),
    transfer_id: valueOf(row, ["transfer_id", "id"]),
    transfer_number: valueOf(row, ["transfer_number", "transfer_id"]),
    from_branch_code: valueOf(row, ["from_branch_code", "from_branch"]),
    to_branch_code: valueOf(row, ["to_branch_code", "to_branch", "destination_branch"]),
    status: valueOf(row, ["status", "transfer_status"], "prepared"),
    pickup_count: n(valueOf(row, ["pickup_count", "shipment_count", "total_pickups"], 0)),
    cod_amount: n(valueOf(row, ["cod_amount", "cod_total_mmks", "total_cod"], 0)),
    vehicle_code: valueOf(row, ["vehicle_code", "vehicle_id", "vehicle_plate"]),
    bag_code: valueOf(row, ["bag_code"]),
    seal_code: valueOf(row, ["seal_code"]),
    created_at: valueOf(row, ["created_at"]),
  };
}

function branchMatches(row: any, branchCode: string) {
  const code = branchCode.toUpperCase();
  const hay = [
    row.branch_code,
    row.assigned_branch,
    row.destination_branch,
    row.target_branch,
    row.city_region,
    row.city,
    row.region,
    row.township,
    row.pickup_address,
  ]
    .map((v) => text(v).toUpperCase())
    .join(" ");

  if (!code || code === "ALL") return true;
  if (hay.includes(code)) return true;
  if (code === "MDY" && hay.includes("MANDALAY")) return true;
  if (code === "NPT" && (hay.includes("NAYPYITAW") || hay.includes("NAYPYIDAW"))) return true;
  return false;
}

async function tryRpc(fn: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw error;
  return data;
}

async function tryTable(table: string, limit = 500) {
  const { data, error } = await (supabase as any).from(table).select("*").limit(limit);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

async function tryOrderedTable(table: string, limit = 500) {
  const base = (supabase as any).from(table).select("*").limit(limit);
  try {
    const { data, error } = await base.order("created_at", { ascending: false });
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  } catch {
    return tryTable(table, limit);
  }
}

function computeMetrics(snapshot: Omit<BranchSnapshot, "metrics">) {
  const pickups = arrayOf(snapshot.pickups);
  const notifications = arrayOf(snapshot.notifications);

  return {
    assignedPickups: pickups.length,
    received: pickups.filter((p) => lower(p.status).includes("received") || lower(p.warehouse_status).includes("received")).length,
    outboundReady: pickups.filter((p) => lower(p.status).includes("ready") || lower(p.status).includes("handover")).length,
    exceptions: pickups.filter((p) => lower(p.status).includes("exception") || lower(p.status).includes("failed") || lower(p.warehouse_status).includes("exception")).length,
    unreadNotifications: notifications.filter((n) => !n.read_at).length,
    codExposure: pickups.reduce((sum, row) => sum + n(row.cod_amount), 0),
  };
}

export async function fetchBranchNodes(): Promise<{
  branches: BranchNode[];
  source: string;
  warnings: string[];
}> {
  const warnings: string[] = [];

  try {
    const data = await tryRpc("be_branch_nodes_list");
    const branches = arrayOf(data?.branches || data).map(normalizeBranch).filter((b) => b.branch_code);
    if (branches.length) return { branches, source: "rpc:be_branch_nodes_list", warnings };
  } catch (error: any) {
    warnings.push(`be_branch_nodes_list unavailable: ${error?.message || String(error)}`);
  }

  for (const table of ["be_branch_nodes", "branch_nodes", "branches"]) {
    try {
      const rows = await tryTable(table, 100);
      const branches = rows.map(normalizeBranch).filter((b) => b.branch_code && b.active !== false);
      if (branches.length) return { branches, source: `table:${table}`, warnings };
    } catch (error: any) {
      warnings.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  return {
    branches: FALLBACK_BRANCHES,
    source: "safe-default-branch-nodes",
    warnings: [
      ...warnings,
      "Backend branch list is unavailable. Using safe MDY/NPT branch options only; no operational rows are mocked.",
    ],
  };
}

export async function fetchBranchOfficeSnapshot(branchCode: BranchCode): Promise<BranchSnapshot> {
  const warnings: string[] = [];
  const code = text(branchCode, "MDY").toUpperCase();

  try {
    const data = await tryRpc("be_branch_office_snapshot", { p_branch_code: code });
    const branchRaw = data?.branch || null;
    const base = {
      branch: branchRaw ? normalizeBranch(branchRaw) : null,
      pickups: arrayOf(data?.pickups).map(normalizePickup),
      notifications: arrayOf(data?.notifications).map(normalizeNotification),
      cargoEvents: arrayOf(data?.cargo_events || data?.cargoEvents),
      transfers: arrayOf(data?.transfers).map(normalizeTransfer),
      source: "rpc:be_branch_office_snapshot",
      warnings,
    };
    return { ...base, metrics: computeMetrics(base) };
  } catch (error: any) {
    warnings.push(`be_branch_office_snapshot unavailable: ${error?.message || String(error)}`);
  }

  const branchesResult = await fetchBranchNodes();
  const branchNodes = arrayOf(branchesResult?.branches);
  warnings.push(...arrayOf(branchesResult?.warnings));
  const branch = branchNodes.find((b) => b.branch_code === code) || branchNodes[0] || null;

  let pickups: BranchPickup[] = [];
  for (const table of ["be_portal_pickup_requests", "pickup_requests", "cs_pickup_requests"]) {
    try {
      const rows = await tryOrderedTable(table, 1000);
      pickups = rows.map(normalizePickup).filter((row) => row.pickup_id && branchMatches(row, code));
      break;
    } catch (error: any) {
      warnings.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  let notifications: BranchNotification[] = [];
  for (const table of ["be_app_notifications", "app_notifications", "notifications"]) {
    try {
      const rows = await tryOrderedTable(table, 500);
      notifications = rows
        .map(normalizeNotification)
        .filter((row) => text(row.target_branch).toUpperCase() === code || lower(row.target_role).includes("branch"));
      break;
    } catch (error: any) {
      warnings.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  let cargoEvents: BranchCargoEvent[] = [];
  for (const table of ["be_portal_cargo_events", "cargo_events"]) {
    try {
      const rows = await tryOrderedTable(table, 200);
      const pickupIds = new Set(pickups.map((p) => p.pickup_id));
      cargoEvents = rows.filter((row) => !row.pickup_id || pickupIds.has(row.pickup_id));
      break;
    } catch (error: any) {
      warnings.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  let transfers: BranchTransfer[] = [];
  for (const table of ["be_branch_transfers", "branch_transfers"]) {
    try {
      const rows = await tryOrderedTable(table, 500);
      transfers = rows.map(normalizeTransfer).filter((row) => {
        return text(row.from_branch_code).toUpperCase() === code || text(row.to_branch_code).toUpperCase() === code;
      });
      break;
    } catch (error: any) {
      warnings.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  const base = {
    branch,
    pickups,
    notifications,
    cargoEvents,
    transfers,
    source: "backend-table-fallback",
    warnings,
  };

  return { ...base, metrics: computeMetrics(base) };
}

export async function updateBranchPickupStatus(params: {
  branchCode: string;
  pickupId: string;
  status: string;
  notes?: string | null;
  actorId?: string | null;
}) {
  if (!params.pickupId) throw new Error("Pickup ID is required.");

  try {
    return await tryRpc("be_branch_office_update_pickup_status", {
      p_branch_code: params.branchCode,
      p_pickup_id: params.pickupId,
      p_status: params.status,
      p_notes: params.notes || null,
      p_actor_id: params.actorId || null,
    });
  } catch {
    // table fallback below
  }

  for (const table of ["be_portal_pickup_requests", "pickup_requests", "cs_pickup_requests"]) {
    try {
      const { data, error } = await (supabase as any)
        .from(table)
        .update({
          status: params.status,
          warehouse_status: params.status,
          updated_at: new Date().toISOString(),
        })
        .or(`pickup_id.eq.${params.pickupId},pickup_way_id.eq.${params.pickupId},id.eq.${params.pickupId}`)
        .select("*");
      if (error) throw error;
      return data;
    } catch {
      // try next
    }
  }

  throw new Error("Unable to update pickup status. Branch backend RPC/table is not available.");
}

export async function receiveBranchPickup(params: {
  branchCode: string;
  pickupId: string;
  condition?: string | null;
  shelfBin?: string | null;
  notes?: string | null;
  actorId?: string | null;
}) {
  try {
    return await tryRpc("be_branch_office_receive_pickup", {
      p_branch_code: params.branchCode,
      p_pickup_id: params.pickupId,
      p_condition: params.condition || "good",
      p_shelf_bin: params.shelfBin || null,
      p_notes: params.notes || null,
      p_actor_id: params.actorId || null,
    });
  } catch {
    return updateBranchPickupStatus({
      branchCode: params.branchCode,
      pickupId: params.pickupId,
      status: "branch_received",
      notes: params.notes,
      actorId: params.actorId,
    });
  }
}

export async function createBranchTransfer(params: {
  fromBranchCode: string;
  toBranchCode: string;
  pickupIds: string[];
  vehicleCode?: string | null;
  bagCode?: string | null;
  sealCode?: string | null;
  actorId?: string | null;
  notes?: string | null;
}) {
  const pickupIds = arrayOf(params.pickupIds).map(String).filter(Boolean);
  if (!pickupIds.length) throw new Error("Select at least one pickup for transfer.");

  return tryRpc("be_branch_office_create_transfer", {
    p_from_branch_code: params.fromBranchCode,
    p_to_branch_code: params.toBranchCode,
    p_pickup_ids: pickupIds,
    p_vehicle_code: params.vehicleCode || null,
    p_bag_code: params.bagCode || null,
    p_seal_code: params.sealCode || null,
    p_actor_id: params.actorId || null,
    p_notes: params.notes || null,
  });
}

export function exportBranchCsv(rows: BranchPickup[], branchCode: string) {
  const headers = [
    "Pickup ID",
    "Merchant",
    "Sender Phone",
    "Address",
    "Township",
    "Status",
    "Warehouse Status",
    "Parcels",
    "COD",
    "Rider",
    "Driver",
    "Helper",
    "Vehicle",
    "Created",
    "Updated",
  ];

  const escape = (value: any) => {
    const out = String(value ?? "");
    return /[",\n\r]/.test(out) ? `"${out.replace(/"/g, '""')}"` : out;
  };

  const body = arrayOf(rows).map((row) => [
    row.pickup_id,
    row.merchant_name || row.sender_name,
    row.sender_phone,
    row.pickup_address,
    row.township,
    row.status,
    row.warehouse_status,
    row.parcel_count,
    row.cod_amount,
    row.rider_id,
    row.driver_id,
    row.helper_id,
    row.vehicle_code,
    row.created_at,
    row.updated_at,
  ]);

  const csv = [headers, ...body].map((line) => line.map(escape).join(",")).join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `Britium_Branch_${branchCode}_${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
