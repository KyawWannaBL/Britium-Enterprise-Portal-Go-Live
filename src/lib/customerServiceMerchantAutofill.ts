// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export type CsMerchantOption = {
  id: string;
  merchant_code: string;
  merchant_name: string;
  sender_name: string;
  sender_phone: string;
  pickup_address: string;
  address_line_1?: string;
  address?: string;
  township: string;
  city_region: string;
  city?: string;
  region_state?: string;
  payment_terms: string;
  tariff_code: string;
  assigned_branch: string;
  business_type?: string;
  is_active?: boolean;
  raw?: Record<string, any>;
};

export type CsPickupRequest = {
  id?: string;
  pickup_id?: string;
  pickup_way_id?: string;
  pickup_request_id?: string;
  source?: string;
  requester_type?: string;
  merchant_code?: string;
  merchant_name?: string;
  sender_name?: string;
  sender_phone?: string;
  pickup_address?: string;
  township?: string;
  city_region?: string;
  branch_code?: string;
  assigned_branch?: string;
  parcel_count?: number;
  cod_amount?: number;
  payment_terms?: string;
  tariff_code?: string;
  priority?: string;
  special_instructions?: string;
  pickup_date?: string;
  pickup_time?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
};

function clean(value: any, fallback = "") {
  const out = String(value ?? "").trim();
  if (!out || out.toLowerCase() === "null" || out.toLowerCase() === "undefined") return fallback;
  return out;
}

function first(row: any, keys: string[], fallback = "") {
  for (const key of keys) {
    const value = row?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") return value;
  }
  return fallback;
}

function numberValue(value: any, fallback = 0) {
  const parsed = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseAddress(value: any): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    const parts = [
      value.line1,
      value.line_1,
      value.address1,
      value.address_1,
      value.street,
      value.street_address,
      value.ward,
      value.landmark,
      value.township,
      value.city,
      value.region,
    ]
      .map((item) => clean(item))
      .filter(Boolean);

    return parts.join(", ");
  }

  const text = clean(value);
  if (!text) return "";

  if ((text.startsWith("{") && text.endsWith("}")) || (text.startsWith("[") && text.endsWith("]"))) {
    try {
      return parseAddress(JSON.parse(text));
    } catch {
      return text;
    }
  }

  return text;
}

export function normalizeCsMerchant(row: any): CsMerchantOption {
  const raw = row || {};

  const merchant_code = clean(
    first(raw, [
      "merchant_code",
      "merchantCode",
      "customer_code",
      "client_code",
      "code",
      "merchant_id",
      "merchantId",
      "id",
    ]),
  );

  const merchant_name = clean(
    first(raw, [
      "merchant_name",
      "merchantName",
      "business_name",
      "businessName",
      "customer_name",
      "shop_name",
      "store_name",
      "name",
      "sender_name",
    ]),
  );

  const sender_name = clean(
    first(raw, [
      "sender_name",
      "senderName",
      "contact_person",
      "contactPerson",
      "owner_name",
      "ownerName",
      "primary_contact_name",
      "merchant_name",
      "business_name",
      "name",
    ]),
    merchant_name,
  );

  const sender_phone = clean(
    first(raw, [
      "sender_phone",
      "senderPhone",
      "contact_phone",
      "contactPhone",
      "phone_primary",
      "phonePrimary",
      "phone",
      "phone_number",
      "phoneNumber",
      "mobile",
      "mobile_no",
      "primary_phone",
      "merchant_phone",
      "default_pickup_phone",
      "pickup_phone",
    ]),
  );

  const pickup_address = parseAddress(
    first(raw, [
      "default_pickup_address",
      "defaultPickupAddress",
      "pickup_address",
      "pickupAddress",
      "registered_pickup_address",
      "registeredPickupAddress",
      "registered_address",
      "registeredAddress",
      "business_address",
      "businessAddress",
      "sender_address",
      "senderAddress",
      "address_line_1",
      "addressLine1",
      "address",
      "full_address",
      "fullAddress",
      "location_address",
      "locationAddress",
    ]),
  );

  const township = clean(
    first(raw, [
      "township",
      "pickup_township",
      "pickupTownship",
      "sender_township",
      "senderTownship",
      "default_township",
      "business_township",
    ]),
  );

  const city = clean(first(raw, ["city", "pickup_city", "pickupCity", "sender_city", "senderCity"]));

  const city_region = clean(
    first(raw, ["city_region", "cityRegion", "city", "pickup_city", "pickupCity", "sender_city", "senderCity", "region", "state", "division"]),
    city,
  );

  const assigned_branch = clean(
    first(raw, ["assigned_branch", "assignedBranch", "branch_code", "branchCode", "branch", "default_branch", "service_branch"]),
  );

  const finalBranch =
    assigned_branch ||
    (city.toLowerCase().includes("mandalay")
      ? "MDY"
      : city.toLowerCase().includes("naypy") || city.toLowerCase().includes("nay pyi")
        ? "NPT"
        : "YGN");

  return {
    id: clean(first(raw, ["id", "merchant_id", "merchantId", "merchant_code", "code"]), merchant_code || merchant_name),
    merchant_code,
    merchant_name,
    sender_name,
    sender_phone,
    pickup_address,
    address_line_1: clean(first(raw, ["address_line_1", "addressLine1"]), pickup_address),
    address: clean(first(raw, ["address"]), pickup_address),
    township,
    city_region,
    city,
    region_state: clean(first(raw, ["region_state", "regionState", "state", "region"])),
    payment_terms: clean(first(raw, ["payment_terms", "paymentTerms", "payment_type", "paymentType"]), "COD"),
    tariff_code: clean(first(raw, ["tariff_code", "tariffCode", "rate_card_code", "rateCardCode"])),
    assigned_branch: finalBranch,
    business_type: clean(first(raw, ["business_type", "businessType"])),
    is_active: raw.is_active === undefined ? true : Boolean(raw.is_active),
    raw,
  };
}

export async function fetchCsMerchantOptions(limit = 1000): Promise<CsMerchantOption[]> {
  try {
    const { data, error } = await (supabase as any).rpc("be_customer_service_merchant_options", {
      p_limit: limit,
    });

    if (!error && Array.isArray(data)) {
      return data.map(normalizeCsMerchant).filter((m) => m.merchant_code || m.merchant_name);
    }
  } catch {
    // Fall through to direct table loading.
  }

  const tables = ["merchant_master", "merchants", "merchant_profiles", "customer_master", "customers", "master_merchants"];
  const errors: string[] = [];

  for (const table of tables) {
    try {
      const { data, error } = await (supabase as any).from(table).select("*").limit(limit);
      if (error) throw error;

      const rows = Array.isArray(data) ? data : [];
      const normalized = rows.map(normalizeCsMerchant).filter((m) => m.merchant_code || m.merchant_name);

      if (normalized.length) return normalized;
    } catch (error: any) {
      errors.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  throw new Error(`No merchant master data found. ${errors.join(" | ")}`);
}

/**
 * BUILD FIX:
 * CustomerServicePage imports fetchCsPickupRequests, so it must be exported here.
 * This function reads the Customer Service pickup queue from RPC first, then safe table fallbacks.
 */
export async function fetchCsPickupRequests(limit = 50): Promise<CsPickupRequest[]> {
  try {
    const { data, error } = await (supabase as any).rpc("be_customer_service_pickup_requests", {
      p_limit: limit,
    });

    if (!error && Array.isArray(data)) return data;
  } catch {
    // Fall through to direct table loading.
  }

  const tables = ["be_portal_pickup_requests", "pickup_requests", "cs_pickup_requests"];
  const errors: string[] = [];

  for (const table of tables) {
    try {
      let query = (supabase as any).from(table).select("*").limit(limit);

      try {
        query = query.order("created_at", { ascending: false });
      } catch {
        // Some table wrappers do not allow order chaining in older generated clients.
      }

      const { data, error } = await query;
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (error: any) {
      errors.push(`${table}: ${error?.message || String(error)}`);
    }
  }

  console.warn("fetchCsPickupRequests fallback returned empty list", errors);
  return [];
}

export async function createCsPickupRequest(form: Record<string, any>) {
  const pickupAddress = clean(form.pickup_address || form.address_line_1 || form.sender_address);
  if (!pickupAddress) {
    throw new Error("Pickup address is missing from merchant master data. Please update Master Data before creating pickup.");
  }

  try {
    const { data, error } = await (supabase as any).rpc("be_customer_service_create_pickup", {
      p_payload: {
        ...form,
        pickup_address: pickupAddress,
      },
    });

    if (error) throw error;
    return data;
  } catch {
    // Fall through to direct insert fallback.
  }

  const merchantCode = clean(form.merchant_code, "CS");
  const pickupId = clean(form.pickup_id) || `P${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(2, 12)}-${merchantCode}`;

  const payload = {
    pickup_id: pickupId,
    source: "customer_service",
    requester_type: clean(form.requester_type, "Merchant"),
    merchant_code: clean(form.merchant_code),
    merchant_name: clean(form.merchant_name),
    sender_name: clean(form.sender_name || form.merchant_name),
    sender_phone: clean(form.sender_phone),
    pickup_address: pickupAddress,
    township: clean(form.township),
    city_region: clean(form.city_region || form.city),
    branch_code: clean(form.assigned_branch || form.branch_code, "YGN"),
    parcel_count: numberValue(form.parcel_count, 1),
    cod_amount: numberValue(form.cod_amount, 0),
    status: "DATA_ENTRY_IN_PROGRESS",
    payment_terms: clean(form.payment_terms, "COD"),
    tariff_code: clean(form.tariff_code),
    priority: clean(form.priority, "Normal"),
    special_instructions: clean(form.special_instructions),
    pickup_date: clean(form.pickup_date),
    pickup_time: clean(form.pickup_time),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const tables = ["be_portal_pickup_requests", "pickup_requests", "cs_pickup_requests"];
  let lastError: any = null;

  for (const table of tables) {
    try {
      const { data, error } = await (supabase as any).from(table).insert(payload).select("*").single();
      if (error) throw error;
      return data;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("Unable to create pickup request.");
}

export async function createCsTicket(payload: Record<string, any>) {
  try {
    const { data, error } = await (supabase as any).rpc("be_customer_service_create_ticket", {
      p_payload: payload,
    });

    if (error) throw error;
    return data;
  } catch {
    // Fall through to direct table fallback.
  }

  const row = {
    subject: clean(payload.subject, "Customer Service Ticket"),
    description: clean(payload.description),
    priority: clean(payload.priority, "Medium"),
    status: "OPEN",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  for (const table of ["cs_tickets", "customer_service_tickets", "tickets"]) {
    try {
      const { data, error } = await (supabase as any).from(table).insert(row).select("*").single();
      if (error) throw error;
      return data;
    } catch {
      // Try next table.
    }
  }

  throw new Error("Unable to create ticket. Please run customer service backend SQL or create a cs_tickets table.");
}

export async function searchCsShipments(term: string) {
  const q = clean(term);
  if (!q) return [];

  try {
    const { data, error } = await (supabase as any).rpc("be_customer_service_search_shipments", {
      p_search: q,
      p_limit: 50,
    });

    if (!error && Array.isArray(data)) return data;
  } catch {
    // Fall through.
  }

  const results: any[] = [];

  for (const table of ["delivery_waybills", "be_delivery_jobs", "shipments", "be_portal_pickup_requests"]) {
    try {
      const { data, error } = await (supabase as any)
        .from(table)
        .select("*")
        .or(
          [
            `waybill_id.ilike.%${q}%`,
            `pickup_id.ilike.%${q}%`,
            `merchant_code.ilike.%${q}%`,
            `merchant_name.ilike.%${q}%`,
            `sender_phone.ilike.%${q}%`,
            `receiver_phone.ilike.%${q}%`,
            `recipient_phone.ilike.%${q}%`,
          ].join(","),
        )
        .limit(50);

      if (!error && Array.isArray(data)) results.push(...data);
    } catch {
      // Ignore tables that do not have these columns.
    }
  }

  return results;
}

export default {
  normalizeCsMerchant,
  fetchCsMerchantOptions,
  fetchCsPickupRequests,
  createCsPickupRequest,
  createCsTicket,
  searchCsShipments,
};
