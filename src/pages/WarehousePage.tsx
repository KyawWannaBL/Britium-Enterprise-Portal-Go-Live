// @ts-nocheck
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  PackageCheck,
  RefreshCw,
  Save,
  Search,
  Upload,
  Warehouse,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  deliveryId,
  fetchWorkflowSnapshot,
  merchantName,
  mmk,
  safeText,
  township,
  updateWorkflowStatus,
} from "@/lib/workflowPortalApi";

type Tab = "inbound" | "received" | "handover" | "bulk";

type WarehouseDraft = {
  status: string;
  package_condition: string;
  exception_code: string;
  exception_note: string;
  warehouse_location: string;
  shelf_bin: string;
  handover_to: string;
  warehouse_staff: string;
  evidence_url: string;
  remarks: string;
};

const WAREHOUSE_STATUS_OPTIONS = [
  "inbound",
  "warehouse_received",
  "handover_ready",
  "warehouse_exception",
  "damaged",
  "lost",
  "returned_to_sender",
];

const PACKAGE_CONDITION_OPTIONS = [
  "Good",
  "Damaged",
  "Wet",
  "Torn",
  "Missing Item",
  "Wrong Item",
  "Repacked",
];

const EXCEPTION_CODE_OPTIONS = [
  "",
  "damaged_package",
  "missing_item",
  "wrong_item",
  "wet_package",
  "lost_package",
  "address_issue",
  "receiver_hold",
  "other",
];

const HANDOVER_TO_OPTIONS = [
  "",
  "Rider/Driver",
  "Warehouse",
  "Supervisor",
  "Branch Office",
  "Return Desk",
];

const TEMPLATE_HEADERS = [
  "Way ID",
  "Warehouse Status",
  "Package Condition",
  "Exception Code",
  "Exception Note",
  "Received At",
  "Warehouse Location",
  "Shelf / Bin",
  "Handover To",
  "Warehouse Staff",
  "Photo / Evidence URL",
  "Remarks",
];

const emptyManualForm = {
  way_id: "",
  status: "warehouse_received",
  package_condition: "Good",
  exception_code: "",
  exception_note: "",
  warehouse_location: "",
  shelf_bin: "",
  handover_to: "",
  warehouse_staff: "",
  evidence_url: "",
  remarks: "",
};

function rowKey(row: any) {
  return String(row?.id || deliveryId(row) || row?.deliver_way_id || row?.delivery_way_id || "");
}

function currentWarehouseStatus(row: any) {
  return String(row?.warehouse_status || row?.status || "inbound").toLowerCase();
}

function defaultDraft(row: any): WarehouseDraft {
  return {
    status: safeText(row?.warehouse_status || row?.status || "warehouse_received", "warehouse_received"),
    package_condition: safeText(row?.package_condition || row?.warehouse_condition || "Good", "Good"),
    exception_code: safeText(row?.exception_code || row?.warehouse_exception_code || "", ""),
    exception_note: safeText(row?.exception_note || row?.warehouse_exception_note || "", ""),
    warehouse_location: safeText(row?.warehouse_location || row?.location || "", ""),
    shelf_bin: safeText(row?.shelf_bin || row?.bin_location || row?.shelf || "", ""),
    handover_to: safeText(row?.handover_to || row?.assigned_rider_name || row?.assigned_driver_name || "", ""),
    warehouse_staff: safeText(row?.warehouse_staff || row?.received_by || "", ""),
    evidence_url: safeText(row?.evidence_url || row?.photo_url || row?.warehouse_photo_url || "", ""),
    remarks: safeText(row?.remarks || row?.warehouse_remarks || "", ""),
  };
}

function csvEscape(value: any) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function buildCsv(rows: any[][]) {
  return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
}

function downloadTextFile(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob(["\uFEFF", content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string) {
  const cells: string[] = [];
  let current = "";
  let insideQuote = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && insideQuote && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      insideQuote = !insideQuote;
      continue;
    }

    if (char === "," && !insideQuote) {
      cells.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
}

function parseCsv(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]);

  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row: Record<string, string> = {};

    headers.forEach((header, index) => {
      row[header] = cells[index] || "";
    });

    return row;
  });
}

function normalizeKeyedRow(row: any) {
  const lower: Record<string, any> = {};

  Object.entries(row || {}).forEach(([key, value]) => {
    lower[String(key).trim().toLowerCase()] = value;
  });

  return {
    way_id: lower["way id"] || lower.way_id || lower.wayid || lower["wayid"] || lower.deliver_way_id || lower.delivery_way_id || lower.tracking_no || "",
    status: lower["warehouse status"] || lower.status || lower.warehouse_status || "warehouse_received",
    package_condition: lower["package condition"] || lower.package_condition || "Good",
    exception_code: lower["exception code"] || lower.exception_code || "",
    exception_note: lower["exception note"] || lower.exception_note || "",
    received_at: lower["received at"] || lower.received_at || "",
    warehouse_location: lower["warehouse location"] || lower.warehouse_location || "",
    shelf_bin: lower["shelf / bin"] || lower.shelf_bin || lower.shelf || "",
    handover_to: lower["handover to"] || lower.handover_to || "",
    warehouse_staff: lower["warehouse staff"] || lower.warehouse_staff || "",
    evidence_url: lower["photo / evidence url"] || lower.evidence_url || lower.photo_url || "",
    remarks: lower.remarks || "",
  };
}

function isReceivedStatus(status: string) {
  return ["warehouse_received", "received"].includes(status);
}

function isHandoverStatus(status: string) {
  return ["warehouse_received", "received", "handover_ready"].includes(status);
}

function statusTone(status: string) {
  const s = String(status || "").toLowerCase();

  if (["warehouse_exception", "damaged", "lost"].includes(s)) {
    return "bg-red-100 text-red-700";
  }

  if (["handover_ready"].includes(s)) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (["warehouse_received", "received"].includes(s)) {
    return "bg-blue-100 text-blue-700";
  }

  return "bg-slate-100 text-slate-600";
}

async function loadSheetJs() {
  if ((window as any).XLSX) return (window as any).XLSX;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-britium-xlsx="true"]') as HTMLScriptElement | null;

    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load SheetJS.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    script.async = true;
    script.dataset.britiumXlsx = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load SheetJS."));
    document.body.appendChild(script);
  });

  if (!(window as any).XLSX) throw new Error("SheetJS is not available after loading.");
  return (window as any).XLSX;
}

export default function WarehousePage() {
  const [activeTab, setActiveTab] = useState<Tab>("inbound");
  const [snapshot, setSnapshot] = useState<any>({ pickups: [], waybills: [], summary: {} });
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, WarehouseDraft>>({});
  const [manualForm, setManualForm] = useState(emptyManualForm);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkRows, setBulkRows] = useState<any[]>([]);
  const [bulkResult, setBulkResult] = useState<any>(null);

  const rows = Array.isArray(snapshot.waybills) ? snapshot.waybills : [];

  async function load() {
    setLoading(true);
    setMessage("");

    try {
      const data = await fetchWorkflowSnapshot();
      setSnapshot(data);
      setWarnings((data.warnings || []).slice(0, 4));
    } catch (error: any) {
      setMessage(error?.message || "Unable to load warehouse data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter((row: any) => {
      const status = currentWarehouseStatus(row);

      if (
        activeTab === "inbound" &&
        ["warehouse_received", "received", "handover_ready", "delivered"].includes(status)
      ) {
        return false;
      }

      if (activeTab === "received" && !isReceivedStatus(status)) return false;
      if (activeTab === "handover" && !isHandoverStatus(status)) return false;

      if (!q) return true;

      return [
        deliveryId(row),
        merchantName(row),
        row.receiver_name,
        row.recipient_name,
        row.customer_name,
        township(row),
        row.status,
        row.warehouse_status,
        row.shelf_bin,
        row.warehouse_location,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, activeTab]);

  const receivedCount = rows.filter((row: any) => isReceivedStatus(currentWarehouseStatus(row))).length;
  const handoverReady = rows.filter((row: any) => isHandoverStatus(currentWarehouseStatus(row))).length;
  const exceptionCount = rows.filter((row: any) =>
    ["warehouse_exception", "damaged", "lost"].includes(currentWarehouseStatus(row)),
  ).length;

  function getDraft(row: any) {
    const key = rowKey(row);
    return drafts[key] || defaultDraft(row);
  }

  function setDraftValue(row: any, key: keyof WarehouseDraft, value: string) {
    const id = rowKey(row);
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || defaultDraft(row)),
        [key]: value,
      },
    }));
  }

  async function saveSituation(row: any, overrideDraft?: Partial<WarehouseDraft>) {
    const key = rowKey(row);
    const draft = { ...getDraft(row), ...(overrideDraft || {}) };

    setSavingId(key);
    setMessage("");

    try {
      let usedFallback = false;

      try {
        const { data, error } = await (supabase as any).rpc("be_warehouse_update_situation", {
          p_way_id: deliveryId(row),
          p_row_id: row.id || null,
          p_status: draft.status,
          p_package_condition: draft.package_condition || null,
          p_exception_code: draft.exception_code || null,
          p_exception_note: draft.exception_note || null,
          p_warehouse_location: draft.warehouse_location || null,
          p_shelf_bin: draft.shelf_bin || null,
          p_handover_to: draft.handover_to || null,
          p_warehouse_staff: draft.warehouse_staff || null,
          p_evidence_url: draft.evidence_url || null,
          p_remarks: draft.remarks || null,
        });

        if (error) throw error;
        usedFallback = Boolean(data?.warning);
      } catch {
        usedFallback = true;
        await updateWorkflowStatus(
          row,
          draft.status,
          [
            draft.package_condition ? `Condition: ${draft.package_condition}` : "",
            draft.exception_code ? `Exception: ${draft.exception_code}` : "",
            draft.exception_note,
            draft.remarks,
          ]
            .filter(Boolean)
            .join(" | ") || `Warehouse set ${draft.status}`,
        );
      }

      setMessage(
        `${deliveryId(row)} updated to ${draft.status}.${
          usedFallback
            ? " Situation was logged/fallback-applied. Check backend schema if all situation columns are not visible."
            : ""
        }`,
      );

      await load();
    } catch (error: any) {
      setMessage(error?.message || "Warehouse situation update failed.");
    } finally {
      setSavingId("");
    }
  }

  async function mark(row: any, status: string) {
    await saveSituation(row, { status });
  }

  async function submitManualForm() {
    if (!manualForm.way_id.trim()) {
      setMessage("Way ID is required.");
      return;
    }

    const target = rows.find((row: any) => deliveryId(row) === manualForm.way_id.trim());

    if (!target) {
      setMessage(`Way ID ${manualForm.way_id} was not found in the current warehouse queue.`);
      return;
    }

    await saveSituation(target, {
      status: manualForm.status,
      package_condition: manualForm.package_condition,
      exception_code: manualForm.exception_code,
      exception_note: manualForm.exception_note,
      warehouse_location: manualForm.warehouse_location,
      shelf_bin: manualForm.shelf_bin,
      handover_to: manualForm.handover_to,
      warehouse_staff: manualForm.warehouse_staff,
      evidence_url: manualForm.evidence_url,
      remarks: manualForm.remarks,
    });

    setManualForm(emptyManualForm);
  }

  function downloadTemplateCsv() {
    const sampleRows = [
      [
        "D0518-BBG-001",
        "warehouse_received",
        "Good",
        "",
        "",
        new Date().toISOString().slice(0, 16).replace("T", " "),
        "Yangon Warehouse",
        "A-01",
        "",
        "Staff Name",
        "",
        "Received and checked",
      ],
      [
        "D0518-BBG-002",
        "warehouse_exception",
        "Damaged",
        "damaged_package",
        "Outer box damaged",
        new Date().toISOString().slice(0, 16).replace("T", " "),
        "Yangon Warehouse",
        "A-02",
        "",
        "Staff Name",
        "",
        "Hold for supervisor review",
      ],
      [
        "D0518-BBG-003",
        "handover_ready",
        "Good",
        "",
        "",
        new Date().toISOString().slice(0, 16).replace("T", " "),
        "Yangon Warehouse",
        "B-03",
        "Rider/Driver",
        "Staff Name",
        "",
        "Ready for field handover",
      ],
    ];

    downloadTextFile(
      `Britium_Warehouse_Bulk_Update_Template_${new Date().toISOString().slice(0, 10)}.csv`,
      buildCsv([TEMPLATE_HEADERS, ...sampleRows]),
    );
  }

  function downloadCurrentRowsCsv() {
    const exportRows = rows.map((row: any) => [
      deliveryId(row),
      safeText(row.warehouse_status || row.status || "inbound", "inbound"),
      safeText(row.package_condition || "Good", "Good"),
      safeText(row.exception_code || "", ""),
      safeText(row.exception_note || "", ""),
      "",
      safeText(row.warehouse_location || "", ""),
      safeText(row.shelf_bin || "", ""),
      safeText(row.handover_to || "", ""),
      safeText(row.warehouse_staff || "", ""),
      safeText(row.evidence_url || "", ""),
      safeText(row.remarks || "", ""),
    ]);

    downloadTextFile(
      `Britium_Warehouse_Current_Rows_${new Date().toISOString().slice(0, 10)}.csv`,
      buildCsv([TEMPLATE_HEADERS, ...exportRows]),
    );
  }

  async function parseBulkFile(file: File) {
    const name = file.name.toLowerCase();

    if (name.endsWith(".csv")) {
      const text = await file.text();
      return parseCsv(text).map(normalizeKeyedRow).filter((row) => row.way_id);
    }

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const XLSX = await loadSheetJs();
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      return jsonRows.map(normalizeKeyedRow).filter((row) => row.way_id);
    }

    throw new Error("Unsupported file type. Please upload CSV, XLSX, or XLS.");
  }

  async function handleBulkFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null;
    setBulkFile(file);
    setBulkResult(null);
    setBulkRows([]);

    if (!file) return;

    try {
      const parsed = await parseBulkFile(file);
      setBulkRows(parsed);
      setMessage(`Loaded ${parsed.length} row(s) from ${file.name}. Review and click Upload / Bulk Load.`);
    } catch (error: any) {
      setMessage(error?.message || "Unable to parse selected bulk file.");
    }
  }

  async function submitBulkUpload() {
    if (!bulkFile) {
      setMessage("Please choose a warehouse bulk file first.");
      return;
    }

    if (!bulkRows.length) {
      setMessage("No valid Way ID rows found in the uploaded file.");
      return;
    }

    setLoading(true);
    setMessage("");
    setBulkResult(null);

    try {
      const { data, error } = await (supabase as any).rpc("be_warehouse_bulk_update_rows", {
        p_rows: bulkRows,
        p_original_name: bulkFile.name,
      });

      if (error) throw error;

      setBulkResult(data || {});
      setMessage(`Bulk load completed. Updated ${data?.updated || 0} row(s), failed ${data?.failed || 0}.`);
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Warehouse bulk upload failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-black text-slate-950">Warehouse Portal</h1>
            <p className="text-slate-600">
              Receives Data Entry waybills after Supervisor field assignment, updates warehouse situation,
              controls handover readiness, and supports bulk warehouse inventory uploads.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadTemplateCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800"
            >
              <Download className="h-4 w-4" />
              Download Template
            </button>

            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-black text-white disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Refresh
            </button>
          </div>
        </header>

        {message && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-bold text-blue-800">
            {message}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">
            Fallback mode: {warnings[0]}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-5">
          <Metric label="Inbound Rows" value={rows.length} icon={Warehouse} />
          <Metric label="Received" value={receivedCount} icon={PackageCheck} />
          <Metric label="Handover Ready" value={handoverReady} icon={CheckCircle2} />
          <Metric label="Exceptions" value={exceptionCount} icon={AlertTriangle} />
          <Metric
            label="COD Exposure"
            value={mmk(rows.reduce((sum: number, row: any) => sum + Number(row.final_cod || row.cod_amount || 0), 0))}
            icon={PackageCheck}
          />
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search waybill, merchant, receiver, township, shelf/bin..."
                className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
              {[
                ["inbound", "Inbound"],
                ["received", "Received"],
                ["handover", "Handover"],
                ["bulk", "Template / Bulk"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id as Tab)}
                  className={`rounded-xl px-4 py-2 text-sm font-black ${
                    activeTab === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {activeTab === "bulk" ? (
          <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Warehouse Situation Web Form</h2>
              <p className="mt-1 text-sm text-slate-500">
                Staff can update one Way ID using the same template fields.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <Field label="Way ID" value={manualForm.way_id} onChange={(value) => setManualForm({ ...manualForm, way_id: value })} />

                <Select
                  label="Warehouse Status"
                  value={manualForm.status}
                  onChange={(value) => setManualForm({ ...manualForm, status: value })}
                  options={WAREHOUSE_STATUS_OPTIONS}
                />

                <Select
                  label="Package Condition"
                  value={manualForm.package_condition}
                  onChange={(value) => setManualForm({ ...manualForm, package_condition: value })}
                  options={PACKAGE_CONDITION_OPTIONS}
                />

                <Select
                  label="Exception Code"
                  value={manualForm.exception_code}
                  onChange={(value) => setManualForm({ ...manualForm, exception_code: value })}
                  options={EXCEPTION_CODE_OPTIONS}
                />

                <Field label="Exception Note" value={manualForm.exception_note} onChange={(value) => setManualForm({ ...manualForm, exception_note: value })} />
                <Field label="Warehouse Location" value={manualForm.warehouse_location} onChange={(value) => setManualForm({ ...manualForm, warehouse_location: value })} />
                <Field label="Shelf / Bin" value={manualForm.shelf_bin} onChange={(value) => setManualForm({ ...manualForm, shelf_bin: value })} />

                <Select
                  label="Handover To"
                  value={manualForm.handover_to}
                  onChange={(value) => setManualForm({ ...manualForm, handover_to: value })}
                  options={HANDOVER_TO_OPTIONS}
                />

                <Field label="Warehouse Staff" value={manualForm.warehouse_staff} onChange={(value) => setManualForm({ ...manualForm, warehouse_staff: value })} />
                <Field label="Photo / Evidence URL" value={manualForm.evidence_url} onChange={(value) => setManualForm({ ...manualForm, evidence_url: value })} />
                <Field label="Remarks" value={manualForm.remarks} onChange={(value) => setManualForm({ ...manualForm, remarks: value })} wide />
              </div>

              <button
                type="button"
                onClick={() => void submitManualForm()}
                disabled={loading}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-black text-white disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Save Situation Update
              </button>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Template Download / Bulk Upload</h2>
              <p className="mt-1 text-sm text-slate-500">
                Download the format template, update warehouse situation rows, then upload CSV/XLSX for backend bulk processing.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={downloadTemplateCsv}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Download CSV Template
                </button>

                <button
                  type="button"
                  onClick={downloadCurrentRowsCsv}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Export Current Rows
                </button>
              </div>

              <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <Upload className="mx-auto h-10 w-10 text-slate-400" />
                <p className="mt-3 text-sm font-black text-slate-800">Upload Warehouse Bulk File</p>
                <p className="mt-1 text-xs text-slate-500">Accepts .csv, .xlsx, .xls. Rows are parsed then submitted to Supabase RPC.</p>

                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(event) => void handleBulkFile(event)}
                  className="mt-4 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                />

                {bulkFile && (
                  <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700">
                    Selected: {bulkFile.name} · Parsed rows: {bulkRows.length}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void submitBulkUpload()}
                  disabled={!bulkFile || !bulkRows.length || loading}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-black text-white disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                  Upload / Bulk Load
                </button>
              </div>

              {bulkRows.length > 0 && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-sm font-black text-slate-800">Preview first 5 rows</h3>
                  <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap text-xs text-slate-700">
                    {JSON.stringify(bulkRows.slice(0, 5), null, 2)}
                  </pre>
                </div>
              )}

              {bulkResult && (
                <pre className="mt-5 max-h-80 overflow-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100">
                  {JSON.stringify(bulkResult, null, 2)}
                </pre>
              )}
            </div>
          </section>
        ) : (
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1700px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Waybill</th>
                    <th className="px-4 py-3">Merchant</th>
                    <th className="px-4 py-3">Receiver</th>
                    <th className="px-4 py-3">Township</th>
                    <th className="px-4 py-3">COD</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Condition</th>
                    <th className="px-4 py-3">Exception</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Shelf/Bin</th>
                    <th className="px-4 py-3">Handover</th>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Remarks</th>
                    <th className="px-4 py-3 text-right">Warehouse Action</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={14} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                        Loading warehouse rows...
                      </td>
                    </tr>
                  ) : filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-4 py-12 text-center text-slate-500">
                        No warehouse rows found.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row: any) => {
                      const key = rowKey(row);
                      const draft = getDraft(row);

                      return (
                        <tr key={key} className="border-t border-slate-100 align-top">
                          <td className="px-4 py-3 font-mono font-black text-blue-700">{deliveryId(row)}</td>
                          <td className="px-4 py-3">{merchantName(row)}</td>
                          <td className="px-4 py-3">{safeText(row.receiver_name || row.recipient_name || row.customer_name)}</td>
                          <td className="px-4 py-3">{township(row)}</td>
                          <td className="px-4 py-3">{mmk(row.final_cod || row.cod_amount)}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-3 py-1 text-xs font-black uppercase ${statusTone(currentWarehouseStatus(row))}`}>
                              {safeText(row.warehouse_status || row.status)}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <SelectSmall
                              value={draft.package_condition}
                              options={PACKAGE_CONDITION_OPTIONS}
                              onChange={(value) => setDraftValue(row, "package_condition", value)}
                            />
                          </td>

                          <td className="px-4 py-3">
                            <SelectSmall
                              value={draft.exception_code}
                              options={EXCEPTION_CODE_OPTIONS}
                              onChange={(value) => setDraftValue(row, "exception_code", value)}
                            />
                            <input
                              value={draft.exception_note}
                              onChange={(event) => setDraftValue(row, "exception_note", event.target.value)}
                              placeholder="Exception note"
                              className="mt-2 h-9 w-48 rounded-lg border border-slate-200 px-2 text-xs"
                            />
                          </td>

                          <td className="px-4 py-3">
                            <input
                              value={draft.warehouse_location}
                              onChange={(event) => setDraftValue(row, "warehouse_location", event.target.value)}
                              placeholder="Warehouse"
                              className="h-9 w-40 rounded-lg border border-slate-200 px-2 text-xs"
                            />
                          </td>

                          <td className="px-4 py-3">
                            <input
                              value={draft.shelf_bin}
                              onChange={(event) => setDraftValue(row, "shelf_bin", event.target.value)}
                              placeholder="A-01"
                              className="h-9 w-28 rounded-lg border border-slate-200 px-2 text-xs"
                            />
                          </td>

                          <td className="px-4 py-3">
                            <SelectSmall
                              value={draft.handover_to}
                              options={HANDOVER_TO_OPTIONS}
                              onChange={(value) => setDraftValue(row, "handover_to", value)}
                            />
                          </td>

                          <td className="px-4 py-3">
                            <input
                              value={draft.warehouse_staff}
                              onChange={(event) => setDraftValue(row, "warehouse_staff", event.target.value)}
                              placeholder="Staff"
                              className="h-9 w-32 rounded-lg border border-slate-200 px-2 text-xs"
                            />
                          </td>

                          <td className="px-4 py-3">
                            <input
                              value={draft.remarks}
                              onChange={(event) => setDraftValue(row, "remarks", event.target.value)}
                              placeholder="Remarks"
                              className="h-9 w-56 rounded-lg border border-slate-200 px-2 text-xs"
                            />
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button
                                disabled={savingId === key}
                                onClick={() => mark(row, "warehouse_received")}
                                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-slate-700 disabled:opacity-50"
                              >
                                Receive
                              </button>

                              <button
                                disabled={savingId === key}
                                onClick={() => mark(row, "handover_ready")}
                                className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-black text-white disabled:opacity-50"
                              >
                                Handover
                              </button>

                              <button
                                disabled={savingId === key}
                                onClick={() => mark(row, "warehouse_exception")}
                                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"
                              >
                                Exception
                              </button>

                              <button
                                disabled={savingId === key}
                                onClick={() => saveSituation(row)}
                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"
                              >
                                Save
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Metric({ label, value, icon: Icon }: { label: string; value: any; icon: any }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-bold text-slate-500">{label}</div>
          <div className="mt-2 text-2xl font-black text-slate-950">{String(value)}</div>
        </div>
        <Icon className="h-7 w-7 text-blue-600 opacity-30" />
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  wide = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  wide?: boolean;
}) {
  return (
    <label className={wide ? "md:col-span-2" : ""}>
      <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
      />
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label>
      <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
      >
        {options.map((option) => (
          <option key={option || "none"} value={option}>
            {option || "None"}
          </option>
        ))}
      </select>
    </label>
  );
}

function SelectSmall({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <select
      value={value || ""}
      onChange={(event) => onChange(event.target.value)}
      className="h-9 w-44 rounded-lg border border-slate-200 bg-white px-2 text-xs"
    >
      {options.map((option) => (
        <option key={option || "none"} value={option}>
          {option || "None"}
        </option>
      ))}
    </select>
  );
}
