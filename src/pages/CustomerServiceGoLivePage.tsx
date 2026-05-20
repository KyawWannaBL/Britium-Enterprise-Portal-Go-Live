// @ts-nocheck
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { RefreshCw, Search, Send, TicketCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  canonicalPickupId,
  createPickupWorkflowRequest,
  fetchMerchantOptions,
  fetchRecentPickups,
  fetchTownshipOptions,
  merchantCode,
  merchantName,
  mmk,
  Option,
  pickupAddress,
  safeText,
  township,
} from "@/lib/workflowPortalApi";

type Tab = "pickup" | "tickets" | "shipments";

const initialPickupForm = {
  requesterType: "Merchant",
  merchantId: "",
  merchantName: "",
  senderName: "",
  senderPhone: "",
  township: "",
  pickupAddress: "",
  city: "",
  paymentTerms: "COD",
  tariffCode: "",
  assignedBranch: "",
  salesAccountOwner: "",
  pickupDate: "",
  pickupTimeOnly: "",
  parcelCount: 1,
  codAmount: 0,
  priority: "normal",
  specialInstructions: "",
};

type PickupForm = typeof initialPickupForm;

const DEFAULT_TOWNSHIPS: Option[] = [
  "Shwe Pyi Thar",
  "Hlaing Thar Yar",
  "Hlaing",
  "Kamayut",
  "Mayangone",
  "Yankin",
  "Tamwe",
  "Bahan",
  "Sanchaung",
  "South Okkalapa",
  "North Okkalapa",
  "Thingangyun",
  "Insein",
  "Dagon",
  "Mingaladon",
  "Mandalay",
  "Naypyidaw",
].map((name) => ({
  value: name,
  label: name,
  meta: { township: name },
}));

const MERCHANT_TABLE_CANDIDATES = [
  "merchant_master",
  "merchants",
  "customer_master",
  "customers",
  "be_merchant_master",
  "merchant_profiles",
];

const MERCHANT_MASTER_SELECT =
  "merchant_id,merchant_code,merchant_name,phone_primary,address_line_1,township,city,region_state,payment_terms,is_active";

function clean(value: any, fallback = "") {
  const text = String(value ?? "").trim();

  if (
    !text ||
    text === "-" ||
    text.toLowerCase() === "null" ||
    text.toLowerCase() === "undefined"
  ) {
    return fallback;
  }

  return text;
}

function upperCode(value: any) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
}

function optionKey(option: Option) {
  return String(option.value || option.label || "").trim().toUpperCase();
}

function mergeOptions(primary: Option[], fallback: Option[]) {
  const seen = new Set<string>();
  const merged: Option[] = [];

  [...primary, ...fallback].forEach((option) => {
    const key = optionKey(option);
    if (!key || seen.has(key)) return;
    seen.add(key);
    merged.push(option);
  });

  return merged;
}

function displayNameFromOption(option?: Option | null) {
  if (!option) return "";
  const label = clean(option.label);
  const value = clean(option.value);
  if (!label) return value;

  return label.split(" — ")[0].split(" - ")[0].trim();
}

function normalizeMerchantMaster(raw: any, option?: Option | null) {
  const source = {
    ...(option?.meta || {}),
    ...(raw || {}),
    ...(raw?.payload || {}),
    ...(raw?.metadata || {}),
  };

  const optionName = displayNameFromOption(option);
  const optionCode = option?.value || "";

  const code =
    upperCode(source.merchant_code) ||
    upperCode(source.merchant_id) ||
    upperCode(source.customer_code) ||
    upperCode(source.code) ||
    upperCode(source.abbreviation) ||
    upperCode(optionCode) ||
    upperCode(optionName);

  const name =
    clean(source.merchant_name) ||
    clean(source.customer_name) ||
    clean(source.business_name) ||
    clean(source.company_name) ||
    clean(source.name) ||
    clean(source.label) ||
    optionName;

  const phone =
    clean(source.phone_primary) ||
    clean(source.primary_phone) ||
    clean(source.sender_phone) ||
    clean(source.contact_phone) ||
    clean(source.phone) ||
    clean(source.mobile) ||
    clean(source.phone_number);

  const pickupAddr =
    clean(source.default_pickup_address) ||
    clean(source.pickup_address) ||
    clean(source.address_line_1) ||
    clean(source.address) ||
    clean(source.full_address);

  const town =
    clean(source.township) ||
    clean(source.pickup_township) ||
    clean(source.default_township);

  const city =
    clean(source.city) ||
    clean(source.pickup_city) ||
    clean(source.region_state) ||
    clean(source.region) ||
    clean(source.zone);

  const paymentTerms =
    clean(source.payment_terms) ||
    clean(source.payment_type) ||
    clean(source.default_payment_terms) ||
    "COD";

  const tariffCode =
    clean(source.tariff_code) ||
    clean(source.tariff_id) ||
    clean(source.default_tariff_code);

  const assignedBranch =
    clean(source.assigned_branch) ||
    clean(source.branch_code) ||
    clean(source.branch) ||
    clean(source.default_branch);

  const accountOwner =
    clean(source.sales_account_owner) ||
    clean(source.account_owner) ||
    clean(source.sales_owner);

  return {
    raw: source,
    code,
    name,
    phone,
    pickupAddress: pickupAddr,
    township: town,
    city,
    paymentTerms,
    tariffCode,
    assignedBranch,
    accountOwner,
  };
}


function merchantOptionFromMasterRow(row: any): Option | null {
  const master = normalizeMerchantMaster(row, null);
  const value = master.code || upperCode(master.name);

  if (!value) return null;

  return {
    value,
    label: `${master.name || value}${master.code ? ` — ${master.code}` : ""}`,
    meta: {
      ...(row || {}),
      merchant_code: master.code,
      merchant_name: master.name,
      sender_name: master.name,
      sender_phone: master.phone,
      phone_primary: master.phone,
      pickup_address: master.pickupAddress,
      address_line_1: master.pickupAddress,
      township: master.township,
      city: master.city,
      payment_terms: master.paymentTerms || "COD",
      assigned_branch: master.assignedBranch,
      tariff_code: master.tariffCode,
    },
  };
}

async function fetchMerchantMasterOptionsDirect() {
  try {
    const { data, error } = await (supabase as any)
      .from("merchant_master")
      .select(MERCHANT_MASTER_SELECT)
      .limit(500);

    if (error) throw error;

    return (Array.isArray(data) ? data : [])
      .filter((row: any) => {
        const active = String(row?.is_active ?? "true").toLowerCase();
        return ["true", "t", "1", "yes", "active"].includes(active);
      })
      .map(merchantOptionFromMasterRow)
      .filter(Boolean) as Option[];
  } catch {
    return [];
  }
}

async function fetchOneMerchantFromTable(table: string, column: string, value: string, mode: "eq" | "ilike" = "eq") {
  const cleaned = clean(value);
  if (!cleaned) return null;

  try {
    let query = (supabase as any).from(table).select("*").limit(1);

    if (mode === "ilike") {
      query = query.ilike(column, `%${cleaned}%`);
    } else {
      query = query.eq(column, cleaned);
    }

    const { data, error } = await query;

    if (!error && Array.isArray(data) && data.length > 0) {
      return data[0];
    }
  } catch {
    // Column or table may not exist in older deployments. Try the next candidate.
  }

  return null;
}

function merchantOptionFromPickup(row: any): Option | null {
  const code = merchantCode(row);
  const name = merchantName(row);
  const value = code || upperCode(name);

  if (!value || value === "-") return null;

  return {
    value,
    label: `${name}${code ? ` — ${code}` : ""}`,
    meta: {
      ...row,
      merchant_code: code,
      merchant_name: name,
      phone_primary: row?.sender_phone || row?.phone_primary || row?.contact_phone,
      pickup_address: pickupAddress(row) === "-" ? "" : pickupAddress(row),
      township: township(row) === "-" ? "" : township(row),
      city: row?.city || row?.pickup_city || row?.region_state,
      payment_terms: row?.payment_terms || "COD",
      assigned_branch: row?.assigned_branch,
    },
  };
}

function townshipOptionFromPickup(row: any): Option | null {
  const value = township(row);
  if (!value || value === "-") return null;

  return {
    value,
    label: value,
    meta: { ...row, township: value },
  };
}

function optionsFromPickups(rows: any[]) {
  return {
    merchants: rows.map(merchantOptionFromPickup).filter(Boolean) as Option[],
    townships: rows.map(townshipOptionFromPickup).filter(Boolean) as Option[],
  };
}

function combinePickupDateTime(form: PickupForm) {
  if (form.pickupDate && form.pickupTimeOnly) return `${form.pickupDate}T${form.pickupTimeOnly}`;
  if (form.pickupDate) return form.pickupDate;
  return "";
}

function deliveryId(row: any) {
  return safeText(
    row?.tracking_no ||
      row?.tracking_number ||
      row?.deliver_way_id ||
      row?.delivery_way_id ||
      row?.awb ||
      row?.id,
  );
}

export default function CustomerServiceGoLivePage() {
  const [activeTab, setActiveTab] = useState<Tab>("pickup");

  const [pickupForm, setPickupForm] = useState<PickupForm>(initialPickupForm);
  const [selectedMerchantValue, setSelectedMerchantValue] = useState("");
  const [merchantLocked, setMerchantLocked] = useState(false);
  const [merchantMasterWarning, setMerchantMasterWarning] = useState("");

  const [merchantOptions, setMerchantOptions] = useState<Option[]>([]);
  const [townshipOptions, setTownshipOptions] = useState<Option[]>([]);
  const [pickupRows, setPickupRows] = useState<any[]>([]);
  const [ticketRows, setTicketRows] = useState<any[]>([]);
  const [shipmentRows, setShipmentRows] = useState<any[]>([]);

  const [search, setSearch] = useState("");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDescription, setTicketDescription] = useState("");
  const [ticketPriority, setTicketPriority] = useState("medium");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);

  const fallbackOptions = useMemo(() => optionsFromPickups(pickupRows), [pickupRows]);

  const effectiveMerchantOptions = useMemo(
    () => mergeOptions(merchantOptions, fallbackOptions.merchants),
    [merchantOptions, fallbackOptions],
  );

  const effectiveTownshipOptions = useMemo(
    () => mergeOptions(townshipOptions, mergeOptions(fallbackOptions.townships, DEFAULT_TOWNSHIPS)),
    [townshipOptions, fallbackOptions],
  );

  const masterFieldsLocked = pickupForm.requesterType === "Merchant" && merchantLocked;

  const filteredPickups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pickupRows;

    return pickupRows.filter((row) =>
      [
        canonicalPickupId(row),
        merchantName(row),
        merchantCode(row),
        row.sender_name,
        row.sender_phone,
        township(row),
        pickupAddress(row),
        row.status,
        row.assignment_status,
        row.data_entry_status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [pickupRows, search]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ticketRows;

    return ticketRows.filter((ticket) =>
      [ticket.subject, ticket.description, ticket.priority, ticket.status, ticket.source]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [ticketRows, search]);

  function updatePickup(key: keyof PickupForm, value: any) {
    setPickupForm((prev) => ({ ...prev, [key]: value }));
  }

  async function loadDropdowns() {
    const [directMerchantResult, merchantResult, townshipResult] = await Promise.allSettled([
      fetchMerchantMasterOptionsDirect(),
      fetchMerchantOptions(),
      fetchTownshipOptions(),
    ]);

    const directMerchantOptions =
      directMerchantResult.status === "fulfilled" ? directMerchantResult.value || [] : [];

    const rpcMerchantOptions =
      merchantResult.status === "fulfilled" ? merchantResult.value?.options || [] : [];

    const townshipRpcOptions =
      townshipResult.status === "fulfilled" ? townshipResult.value?.options || [] : [];

    const nextWarnings = [
      ...(merchantResult.status === "fulfilled" ? merchantResult.value?.warnings || [] : ["Merchant options RPC failed; loaded merchant_master directly."]),
      ...(townshipResult.status === "fulfilled" ? townshipResult.value?.warnings || [] : ["Township options RPC failed; using default townships."]),
    ];

    setMerchantOptions(mergeOptions(directMerchantOptions, rpcMerchantOptions));
    setTownshipOptions(mergeOptions(townshipRpcOptions, DEFAULT_TOWNSHIPS));
    setWarnings(nextWarnings.slice(0, 4));
  }

  async function loadPickups() {
    const result = await fetchRecentPickups(100);
    const rows = result.rows || [];
    setPickupRows(rows);

    const fallback = optionsFromPickups(rows);

    setMerchantOptions((prev) => mergeOptions(prev, fallback.merchants));
    setTownshipOptions((prev) =>
      mergeOptions(prev, mergeOptions(fallback.townships, DEFAULT_TOWNSHIPS)),
    );

    setWarnings((prev) => [...prev, ...result.warnings].slice(0, 4));
  }

  async function loadTickets() {
    try {
      const { data, error } = await (supabase as any)
        .from("be_customer_service_tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      setTicketRows(Array.isArray(data) ? data : []);
    } catch {
      setTicketRows([]);
    }
  }

  async function loadShipments() {
    const q = search.trim().toLowerCase();

    if (!q) {
      setShipmentRows([]);
      return;
    }

    try {
      const { data, error } = await (supabase as any)
        .from("shipments")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      const rows = Array.isArray(data) ? data : [];

      setShipmentRows(
        rows.filter((row: any) =>
          [
            row.tracking_no,
            row.tracking_number,
            row.awb,
            row.customer_name,
            row.receiver_name,
            row.recipient_name,
            row.merchant_name,
            row.merchant_code,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q),
        ),
      );
    } catch (error: any) {
      setShipmentRows([]);
      setMessage(error?.message || "Shipment search failed.");
    }
  }

  async function refreshAll() {
    setLoading(true);
    setMessage("");

    try {
      await Promise.allSettled([loadDropdowns(), loadPickups(), loadTickets()]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  async function fetchMerchantMasterDetail(option: Option) {
    const seed = normalizeMerchantMaster(option.meta || {}, option);
    const code = seed.code;
    const name = seed.name;

    if (seed.code && seed.name && seed.phone && seed.pickupAddress && seed.township) {
      return seed;
    }

    const codeColumns = ["merchant_code", "merchant_id", "customer_code", "code", "abbreviation"];
    const nameColumns = ["merchant_name", "customer_name", "business_name", "company_name", "name"];

    for (const table of MERCHANT_TABLE_CANDIDATES) {
      if (code) {
        for (const column of codeColumns) {
          const row = await fetchOneMerchantFromTable(table, column, code, "eq");
          if (row) return normalizeMerchantMaster(row, option);
        }
      }

      if (name) {
        for (const column of nameColumns) {
          const row = await fetchOneMerchantFromTable(table, column, name, "ilike");
          if (row) return normalizeMerchantMaster(row, option);
        }
      }
    }

    return seed;
  }

  function addTownshipOptionIfNeeded(value: string) {
    const selectedTownship = clean(value);
    if (!selectedTownship) return;

    setTownshipOptions((prev) =>
      mergeOptions(
        [
          {
            value: selectedTownship,
            label: selectedTownship,
            meta: { township: selectedTownship },
          },
        ],
        prev,
      ),
    );
  }

  function getTownshipMeta(townshipName: string) {
    const target = clean(townshipName).toLowerCase();
    if (!target) return {};

    return (
      effectiveTownshipOptions.find((option) =>
        `${option.value} ${option.label}`.toLowerCase().includes(target),
      )?.meta || {}
    );
  }

  function applyMerchantMaster(master: ReturnType<typeof normalizeMerchantMaster>) {
    const townshipMeta = getTownshipMeta(master.township);

    const finalCity =
      clean(master.city) ||
      clean(townshipMeta.zone) ||
      clean(townshipMeta.city) ||
      "Yangon";

    const finalBranch =
      clean(master.assignedBranch) ||
      clean(townshipMeta.zone_code) ||
      clean(townshipMeta.branch_code) ||
      (finalCity.toLowerCase().includes("mandalay")
        ? "MDY"
        : finalCity.toLowerCase().includes("nay")
          ? "NPT"
          : "YGN");

    const finalTariff =
      clean(master.tariffCode) ||
      clean(townshipMeta.tariff_code) ||
      clean(townshipMeta.tariff_id);

    addTownshipOptionIfNeeded(master.township);

    const missing: string[] = [];
    if (!master.code) missing.push("merchant code");
    if (!master.name) missing.push("merchant name");
    if (!master.phone) missing.push("sender phone");
    if (!master.pickupAddress) missing.push("pickup address");
    if (!master.township) missing.push("township");

    setMerchantMasterWarning(
      missing.length
        ? `Merchant master data is incomplete. Missing: ${missing.join(", ")}. Please update Master Data.`
        : "",
    );

    setPickupForm((prev) => ({
      ...prev,

      requesterType: "Merchant",
      merchantId: master.code,
      merchantName: master.name,
      senderName: master.name,
      senderPhone: master.phone,
      township: master.township,
      pickupAddress: master.pickupAddress,
      city: finalCity,
      paymentTerms: master.paymentTerms || "COD",
      tariffCode: finalTariff,
      assignedBranch: finalBranch,
      salesAccountOwner: master.accountOwner,

      pickupDate: prev.pickupDate,
      pickupTimeOnly: prev.pickupTimeOnly,
      parcelCount: prev.parcelCount || 1,
      codAmount: prev.codAmount || 0,
      priority: prev.priority || "normal",
      specialInstructions: prev.specialInstructions,
    }));

    setMerchantLocked(true);
  }

  function clearMerchantLock() {
    setSelectedMerchantValue("");
    setMerchantLocked(false);
    setMerchantMasterWarning("");

    setPickupForm((prev) => ({
      ...prev,
      merchantId: "",
      merchantName: "",
      senderName: "",
      senderPhone: "",
      township: "",
      pickupAddress: "",
      city: "",
      paymentTerms: "COD",
      tariffCode: "",
      assignedBranch: "",
      salesAccountOwner: "",
    }));
  }

  async function handleMerchantSelect(value: string) {
    setSelectedMerchantValue(value);
    setMessage("");
    setMerchantMasterWarning("");

    if (!value) {
      clearMerchantLock();
      return;
    }

    const selected = effectiveMerchantOptions.find((option) => {
      const master = normalizeMerchantMaster(option.meta || {}, option);
      return [
        option.value,
        option.label,
        master.code,
        master.name,
        option.meta?.merchant_code,
        option.meta?.merchant_id,
      ]
        .filter(Boolean)
        .map((item) => String(item))
        .includes(String(value));
    });

    if (!selected) {
      const fallbackMaster = normalizeMerchantMaster({ merchant_code: value }, null);
      applyMerchantMaster(fallbackMaster);
      return;
    }

    setLoading(true);

    try {
      const master = await fetchMerchantMasterDetail(selected);
      applyMerchantMaster(master);
    } finally {
      setLoading(false);
    }
  }

  function handleRequesterType(value: string) {
    if (value !== "Merchant") {
      setSelectedMerchantValue("");
      setMerchantLocked(false);
      setMerchantMasterWarning("");

      setPickupForm((prev) => ({
        ...prev,
        requesterType: value,
        merchantId: "",
        merchantName: "",
        senderName: "",
        senderPhone: "",
        township: "",
        pickupAddress: "",
        city: "",
        paymentTerms: "COD",
        tariffCode: "",
        assignedBranch: "",
      }));

      return;
    }

    setPickupForm((prev) => ({
      ...prev,
      requesterType: value,
    }));
  }

  async function fillFromExistingPickup(row: any) {
    const option = merchantOptionFromPickup(row);
    if (!option) return;

    setMerchantOptions((prev) => mergeOptions([option], prev));
    setSelectedMerchantValue(option.value);

    const master = await fetchMerchantMasterDetail(option);
    applyMerchantMaster(master);
  }

  async function submitPickupRequest() {
    if (!pickupForm.senderName.trim()) {
      setMessage("Sender name is required. Select a valid merchant master record first.");
      return;
    }

    if (!pickupForm.senderPhone.trim()) {
      setMessage("Sender phone is required. Please update Merchant Master data for this merchant.");
      return;
    }

    if (!pickupForm.pickupAddress.trim()) {
      setMessage("Pickup address is required. Please update Merchant Master data for this merchant.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const payload = {
        ...pickupForm,
        pickupTime: combinePickupDateTime(pickupForm),
      };

      const result = await createPickupWorkflowRequest(payload as any);
      const id = canonicalPickupId(result?.row || {});

      setPickupForm(initialPickupForm);
      setSelectedMerchantValue("");
      setMerchantLocked(false);
      setMerchantMasterWarning("");

      setMessage(
        `Pickup request ${id || ""} created. Data Entry can now select it from /data-entry.${
          result?.warning ? ` ${result.warning}` : ""
        }`,
      );

      await loadPickups();
    } catch (error: any) {
      setMessage(error?.message || "Failed to create pickup request.");
    } finally {
      setLoading(false);
    }
  }

  async function createTicket() {
    if (!ticketSubject.trim()) {
      setMessage("Ticket subject is required.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const { error } = await (supabase as any)
        .from("be_customer_service_tickets")
        .insert({
          subject: ticketSubject,
          description: ticketDescription,
          priority: ticketPriority,
          status: "open",
          source: "customer_service",
        });

      if (error) throw error;

      setTicketSubject("");
      setTicketDescription("");
      setTicketPriority("medium");
      setMessage("Ticket created.");
      await loadTickets();
    } catch (error: any) {
      setMessage(error?.message || "Ticket table is not available yet.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch() {
    if (activeTab === "shipments") {
      await loadShipments();
      return;
    }

    if (activeTab === "pickup") {
      await loadPickups();
      return;
    }

    await loadTickets();
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-3xl font-black text-slate-950">Customer Service</h1>
          <p className="mt-1 text-slate-500">
            Tickets, pickup intake, shipment search, backend queue, supervisor assignment, and notifications.
          </p>
        </header>

        {message && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-bold text-blue-800">
            {message}
          </div>
        )}

        {merchantMasterWarning && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
            {merchantMasterWarning}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">
            Fallback mode active: {warnings[0]}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-5">
          <Metric label="Total Tickets" value={ticketRows.length} />
          <Metric label="Open Requests" value={ticketRows.filter((x) => x.status === "open").length} />
          <Metric label="Pickup Requests" value={pickupRows.length} />
          <Metric label="Urgent Open" value={ticketRows.filter((x) => x.priority === "urgent").length} />
          <Metric label="Resolved Today" value={ticketRows.filter((x) => x.status === "resolved").length} />
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search ticket, tracking, pickup ID, customer, phone..."
                className="h-14 w-full rounded-xl border border-slate-200 pl-12 pr-3 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSearch()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-7 py-4 text-lg font-black text-white disabled:opacity-50"
            >
              <Search className="h-5 w-5" />
              Search
            </button>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_220px_auto]">
            <input
              value={ticketSubject}
              onChange={(event) => setTicketSubject(event.target.value)}
              placeholder="New ticket subject"
              className="h-14 rounded-xl border border-slate-200 px-4 text-sm"
            />

            <input
              value={ticketDescription}
              onChange={(event) => setTicketDescription(event.target.value)}
              placeholder="Description / customer request"
              className="h-14 rounded-xl border border-slate-200 px-4 text-sm"
            />

            <select
              value={ticketPriority}
              onChange={(event) => setTicketPriority(event.target.value)}
              className="h-14 rounded-xl border border-slate-200 bg-white px-4 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="urgent">Urgent</option>
            </select>

            <button
              type="button"
              onClick={() => void createTicket()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-7 py-4 text-lg font-black text-white disabled:opacity-50"
            >
              <TicketCheck className="h-5 w-5" />
              Create Ticket
            </button>
          </div>
        </section>

        <section className="flex flex-wrap gap-3 rounded-2xl bg-slate-100 p-2">
          <TabButton active={activeTab === "pickup"} onClick={() => setActiveTab("pickup")}>
            Pickup Request Intake
          </TabButton>

          <TabButton active={activeTab === "tickets"} onClick={() => setActiveTab("tickets")}>
            Tickets
          </TabButton>

          <TabButton active={activeTab === "shipments"} onClick={() => setActiveTab("shipments")}>
            Shipment Search
          </TabButton>
        </section>

        {activeTab === "pickup" && (
          <section className="space-y-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-start">
                <div>
                  <h2 className="mb-1 text-lg font-bold">Create pickup request for Data Entry</h2>
                  <p className="text-sm text-slate-500">
                    Select merchant from Master Data. Related fields auto-fill and lock for staff checking only.
                  </p>
                </div>

                {masterFieldsLocked && (
                  <button
                    type="button"
                    onClick={clearMerchantLock}
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    Clear Merchant
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <Select label="REQUESTER TYPE" value={pickupForm.requesterType} onChange={handleRequesterType}>
                  <option value="Merchant">Merchant</option>
                  <option value="Normal Customer">Normal Customer</option>
                </Select>

                <Select label="MERCHANT" value={selectedMerchantValue} onChange={(value) => void handleMerchantSelect(value)}>
                  <option value="">Select merchant...</option>
                  {effectiveMerchantOptions.map((merchant) => (
                    <option key={merchant.value} value={merchant.value}>
                      {merchant.label}
                    </option>
                  ))}
                </Select>

                <Field label="MERCHANT CODE" value={pickupForm.merchantId} onChange={(value) => updatePickup("merchantId", value)} disabled={masterFieldsLocked} />
                <Field label="SENDER NAME" value={pickupForm.senderName} onChange={(value) => updatePickup("senderName", value)} disabled={masterFieldsLocked} />
                <Field label="SENDER PHONE" value={pickupForm.senderPhone} onChange={(value) => updatePickup("senderPhone", value)} disabled={masterFieldsLocked} />

                <Select label="TOWNSHIP" value={pickupForm.township} onChange={(value) => updatePickup("township", value)} disabled={masterFieldsLocked}>
                  <option value="">Select township...</option>
                  {effectiveTownshipOptions.map((townshipOption) => (
                    <option key={townshipOption.value} value={townshipOption.value}>
                      {townshipOption.label}
                    </option>
                  ))}
                </Select>

                <Field label="PICKUP ADDRESS" value={pickupForm.pickupAddress} onChange={(value) => updatePickup("pickupAddress", value)} disabled={masterFieldsLocked} wide />
                <Field label="CITY / REGION" value={pickupForm.city} onChange={(value) => updatePickup("city", value)} disabled={masterFieldsLocked} />
                <Field label="PAYMENT TERMS" value={pickupForm.paymentTerms} onChange={(value) => updatePickup("paymentTerms", value)} disabled={masterFieldsLocked} />
                <Field label="TARIFF CODE" value={pickupForm.tariffCode} onChange={(value) => updatePickup("tariffCode", value)} disabled={masterFieldsLocked} />
                <Field label="ASSIGNED BRANCH" value={pickupForm.assignedBranch} onChange={(value) => updatePickup("assignedBranch", value)} disabled={masterFieldsLocked} />

                <Field label="PICKUP DATE" type="date" value={pickupForm.pickupDate} onChange={(value) => updatePickup("pickupDate", value)} />
                <Field label="PICKUP TIME" type="time" value={pickupForm.pickupTimeOnly} onChange={(value) => updatePickup("pickupTimeOnly", value)} />
                <Field label="PARCEL COUNT" type="number" value={String(pickupForm.parcelCount)} onChange={(value) => updatePickup("parcelCount", Number(value || 1))} />
                <Field label="COD AMOUNT" type="number" value={String(pickupForm.codAmount)} onChange={(value) => updatePickup("codAmount", Number(value || 0))} />

                <Select label="PRIORITY" value={pickupForm.priority} onChange={(value) => updatePickup("priority", value)}>
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                </Select>

                <Field label="SPECIAL INSTRUCTIONS" value={pickupForm.specialInstructions} onChange={(value) => updatePickup("specialInstructions", value)} wide />
              </div>

              <button
                type="button"
                onClick={submitPickupRequest}
                disabled={loading}
                className="mt-8 w-full rounded-xl bg-emerald-600 py-4 text-lg font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <span className="inline-flex items-center justify-center gap-2">
                  <Send className="h-5 w-5" />
                  Create Pickup Request
                </span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-lg font-bold">Recent pickup requests</h2>

                <button
                  type="button"
                  onClick={loadPickups}
                  disabled={loading}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              <div className="space-y-4">
                {filteredPickups.slice(0, 20).map((row) => (
                  <div key={canonicalPickupId(row) || row.id} className="flex flex-col justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 md:flex-row md:items-center">
                    <div>
                      <div className="font-bold text-blue-700">{canonicalPickupId(row)}</div>
                      <div className="text-sm font-semibold">
                        {merchantName(row)} • {township(row)}
                      </div>
                      <div className="text-xs text-slate-500">{pickupAddress(row)}</div>

                      <button
                        type="button"
                        onClick={() => void fillFromExistingPickup(row)}
                        className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        Use this merchant
                      </button>
                    </div>

                    <div className="text-left md:text-right">
                      <div className="font-bold">{mmk(row.cod_amount)}</div>
                      <div className="mt-1 inline-flex rounded-full bg-blue-100 px-2 py-1 text-xs font-bold text-blue-700">
                        {safeText(row.data_entry_status || row.status || "created")}
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-500">
                        {safeText(row.assignment_status || "pending")}
                      </div>
                    </div>
                  </div>
                ))}

                {filteredPickups.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                    No recent pickup requests.
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === "tickets" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="mb-6 text-lg font-bold">Tickets</h2>

            <div className="space-y-4">
              {filteredTickets.map((ticket) => (
                <div key={ticket.id || ticket.subject} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="font-bold text-slate-900">{ticket.subject}</div>
                  <div className="mt-1 text-sm text-slate-500">{ticket.description}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-black uppercase text-slate-500">
                    <span>{ticket.priority || "medium"}</span>
                    <span>{ticket.status || "open"}</span>
                  </div>
                </div>
              ))}

              {filteredTickets.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                  No tickets found.
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === "shipments" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="mb-6 text-lg font-bold">Shipment Search</h2>

            <div className="space-y-4">
              {shipmentRows.map((row) => (
                <div key={row.id || deliveryId(row)} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <div className="font-mono font-bold text-blue-700">{deliveryId(row)}</div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {safeText(row.receiver_name || row.customer_name || row.recipient_name)}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {safeText(row.status)} • {mmk(row.cod_amount || row.final_cod)}
                  </div>
                </div>
              ))}

              {shipmentRows.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
                  Search by tracking, receiver, customer, or merchant.
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
      <div className="text-base text-slate-500">{label}</div>
      <div className="mt-5 text-4xl font-black text-slate-950">{value}</div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-8 py-4 text-base font-black transition ${
        active
          ? "bg-white text-blue-700 shadow-sm"
          : "text-slate-500 hover:bg-white/60 hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  wide = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  wide?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className={wide ? "md:col-span-2" : ""}>
      <label className="mb-1 block text-xs font-bold text-slate-600">{label}</label>
      <input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full rounded-xl border border-slate-200 p-3 ${
          disabled ? "cursor-not-allowed bg-slate-100 font-bold text-slate-600" : "bg-white"
        }`}
      />
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-slate-600">{label}</label>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full rounded-xl border border-slate-200 p-3 ${
          disabled ? "cursor-not-allowed bg-slate-100 font-bold text-slate-600" : "bg-white"
        }`}
      >
        {children}
      </select>
    </div>
  );
}