// @ts-nocheck
// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MapPinned,
  PackageCheck,
  Printer,
  RefreshCw,
  Route,
  Save,
  Search,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  deliveryId,
  fetchWorkflowSnapshot,
  merchantName,
  mmk,
  safeText,
  toNumber,
  township,
  updateWorkflowStatus,
} from "@/lib/workflowPortalApi";

type WayplanStatus = "draft" | "ready" | "dispatched" | "completed" | "cancelled";

type WayplanForm = {
  wayplan_no: string;
  manifest_group: string;
  route_type: string;
  route_date: string;
  highway_drop: string;
  driver_code: string;
  driver_name: string;
  rider_code: string;
  rider_name: string;
  helper_code: string;
  helper_name: string;
  vehicle_plate: string;
  supervisor_note: string;
};

const emptyForm: WayplanForm = {
  wayplan_no: "",
  manifest_group: "",
  route_type: "Local Delivery",
  route_date: new Date().toISOString().slice(0, 10),
  highway_drop: "",
  driver_code: "",
  driver_name: "",
  rider_code: "",
  rider_name: "",
  helper_code: "",
  helper_name: "",
  vehicle_plate: "",
  supervisor_note: "",
};

const ROUTE_TYPES = ["Local Delivery", "Highway Drop", "Other City", "Return Route", "Pickup Route"];

function clean(value: any, fallback = "") {
  const text = String(value ?? "").trim();
  if (!text || text === "-" || text.toLowerCase() === "null" || text.toLowerCase() === "undefined") {
    return fallback;
  }
  return text;
}

function rowWayId(row: any) {
  return deliveryId(row);
}

function rowStatus(row: any) {
  return clean(row?.wayplan_status || row?.route_status || row?.status || "pending", "pending").toLowerCase();
}

function routeGroupFor(row: any) {
  return clean(
    row?.manifest_group ||
      row?.route_group ||
      row?.route_name ||
      row?.assigned_zone ||
      row?.zone ||
      township(row),
    "UNASSIGNED",
  );
}

function isRouteCandidate(row: any) {
  const status = rowStatus(row);
  return !["delivered", "successful", "completed", "cancelled", "deleted"].includes(status);
}

function makeWayplanNo(group = "WP") {
  const ymd = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const seq = String(Date.now()).slice(-5);
  const prefix = clean(group, "WP").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "WP";
  return `${prefix}-${ymd}-${seq}`;
}

function csvEscape(value: any) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function downloadCsv(filename: string, rows: any[][]) {
  const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function rpc(name: string, args: Record<string, any> = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}

async function tableUpsert(table: string, payload: any, onConflict: string) {
  const { data, error } = await (supabase as any)
    .from(table)
    .upsert(payload, { onConflict })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

async function tableInsert(table: string, payload: any) {
  const { data, error } = await (supabase as any).from(table).insert(payload).select("*").single();
  if (error) throw error;
  return data;
}

export default function WayplanManagementGoLivePage() {
  const [snapshot, setSnapshot] = useState<any>({ pickups: [], waybills: [], summary: {}, warnings: [] });
  const [wayplans, setWayplans] = useState<any[]>([]);
  const [workforce, setWorkforce] = useState<any[]>([]);
  const [selectedWayIds, setSelectedWayIds] = useState<string[]>([]);
  const [activeGroup, setActiveGroup] = useState("ALL");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<WayplanForm>(emptyForm);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setMessage("");

    try {
      const workflow = await fetchWorkflowSnapshot();
      setSnapshot(workflow);

      try {
        const data = await rpc("be_wayplan_list", { p_limit: 200 });
        setWayplans(Array.isArray(data) ? data : Array.isArray(data?.rows) ? data.rows : []);
      } catch {
        try {
          const { data } = await (supabase as any)
            .from("wayplans")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(200);

          setWayplans(Array.isArray(data) ? data : []);
        } catch {
          setWayplans([]);
        }
      }

      try {
        const data = await rpc("be_mobile_workforce_options", { p_workforce_type: null });
        setWorkforce(Array.isArray(data) ? data : Array.isArray(data?.rows) ? data.rows : []);
      } catch {
        try {
          const { data } = await (supabase as any).from("delivery_hub_riders").select("*").limit(500);
          setWorkforce(Array.isArray(data) ? data : []);
        } catch {
          setWorkforce([]);
        }
      }
    } catch (error: any) {
      setMessage(error?.message || "Unable to load wayplan data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const allRows = useMemo(() => {
    const rows = Array.isArray(snapshot.waybills) ? snapshot.waybills : [];
    return rows.filter(isRouteCandidate);
  }, [snapshot.waybills]);

  const groups = useMemo(() => {
    const grouped = new Map<string, number>();
    allRows.forEach((row: any) => grouped.set(routeGroupFor(row), (grouped.get(routeGroupFor(row)) || 0) + 1));
    return ["ALL", ...Array.from(grouped.keys()).sort()];
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return allRows.filter((row: any) => {
      if (activeGroup !== "ALL" && routeGroupFor(row) !== activeGroup) return false;
      if (!q) return true;

      return [
        rowWayId(row),
        merchantName(row),
        row.receiver_name,
        row.recipient_name,
        row.receiver_phone,
        row.recipient_phone,
        township(row),
        row.delivery_address,
        row.receiver_address,
        row.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [allRows, activeGroup, search]);

  const selectedRows = useMemo(() => {
    return allRows.filter((row: any) => selectedWayIds.includes(rowWayId(row)));
  }, [allRows, selectedWayIds]);

  const codTotal = selectedRows.reduce((sum: number, row: any) => sum + toNumber(row.final_cod || row.cod_amount), 0);
  const feeTotal = selectedRows.reduce((sum: number, row: any) => sum + toNumber(row.deli_fee_os || row.delivery_fee), 0);

  function toggleRow(row: any) {
    const wayId = rowWayId(row);
    setSelectedWayIds((prev) => (prev.includes(wayId) ? prev.filter((id) => id !== wayId) : [...prev, wayId]));
  }

  function selectVisible() {
    const ids = filteredRows.map(rowWayId);
    const allSelected = ids.length > 0 && ids.every((id) => selectedWayIds.includes(id));

    setSelectedWayIds((prev) => {
      if (allSelected) return prev.filter((id) => !ids.includes(id));
      return Array.from(new Set([...prev, ...ids]));
    });
  }

  function fillGroup(group: string) {
    setActiveGroup(group);
    if (group !== "ALL") {
      setForm((prev) => ({
        ...prev,
        manifest_group: group,
        wayplan_no: prev.wayplan_no || makeWayplanNo(group),
      }));
    }
  }

  function workforceCode(row: any) {
    return clean(row.employee_id || row.rider_code || row.driver_code || row.staff_code || row.code || row.value);
  }

  function workforceLabel(row: any) {
    return clean(row.name || row.full_name || row.display_name || row.employee_name || row.rider_name || row.driver_name || row.label || workforceCode(row));
  }

  function applyWorkforce(kind: "driver" | "rider" | "helper", code: string) {
    const row = workforce.find((item: any) => workforceCode(item) === code);
    const name = workforceLabel(row);

    if (kind === "driver") setForm((prev) => ({ ...prev, driver_code: code, driver_name: name }));
    if (kind === "rider") setForm((prev) => ({ ...prev, rider_code: code, rider_name: name }));
    if (kind === "helper") setForm((prev) => ({ ...prev, helper_code: code, helper_name: name }));
  }

  async function createWayplan(status: WayplanStatus = "ready") {
    if (selectedRows.length === 0) {
      setMessage("Select at least one delivery row before creating wayplan.");
      return;
    }

    setSaving(true);
    setMessage("");

    const wayplanNo = form.wayplan_no || makeWayplanNo(form.manifest_group || activeGroup);

    const headerPayload = {
      wayplan_no: wayplanNo,
      manifest_group: form.manifest_group || activeGroup,
      route_type: form.route_type,
      route_date: form.route_date,
      highway_drop: form.highway_drop || null,
      driver_code: form.driver_code || null,
      driver_name: form.driver_name || null,
      rider_code: form.rider_code || null,
      rider_name: form.rider_name || null,
      helper_code: form.helper_code || null,
      helper_name: form.helper_name || null,
      vehicle_plate: form.vehicle_plate || null,
      supervisor_note: form.supervisor_note || null,
      item_count: selectedRows.length,
      total_cod: codTotal,
      total_fee: feeTotal,
      status,
    };

    const itemPayload = selectedRows.map((row: any, index: number) => ({
      wayplan_no: wayplanNo,
      stop_sequence: index + 1,
      pickup_id: row.pickup_id || row.pickup_way_id || row.pickup_request_id || null,
      way_id: rowWayId(row),
      merchant_name: merchantName(row),
      receiver_name: safeText(row.receiver_name || row.recipient_name, ""),
      receiver_phone: safeText(row.receiver_phone || row.recipient_phone, ""),
      receiver_township: township(row),
      receiver_address: safeText(row.delivery_address || row.receiver_address || row.recipient_address, ""),
      item_price: toNumber(row.item_price),
      delivery_fee: toNumber(row.deli_fee_os || row.delivery_fee),
      weight_kg: toNumber(row.weight_kg || row.weight),
      surcharge: toNumber(row.surcharge),
      final_cod: toNumber(row.final_cod || row.cod_amount),
      destination: township(row),
      status: "assigned_to_wayplan",
      raw_row: row,
    }));

    try {
      try {
        await rpc("be_wayplan_create", {
          p_header: headerPayload,
          p_items: itemPayload,
        });
      } catch {
        await tableUpsert("wayplans", headerPayload, "wayplan_no");

        for (const item of itemPayload) {
          try {
            await tableUpsert("wayplan_items", item, "wayplan_no,way_id");
          } catch {
            await tableInsert("wayplan_items", item);
          }
        }
      }

      await Promise.allSettled(
        selectedRows.map((row: any) =>
          updateWorkflowStatus(row, status === "dispatched" ? "in-transit" : "assigned_to_wayplan", `Wayplan ${wayplanNo}`),
        ),
      );

      setMessage(`Wayplan ${wayplanNo} created with ${selectedRows.length} item(s).`);
      setSelectedWayIds([]);
      setForm({ ...emptyForm, route_date: form.route_date });
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Unable to create wayplan.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteWayplan(row: any) {
    const wayplanNo = row.wayplan_no || row.route_id || row.id;
    if (!wayplanNo) return;

    setSaving(true);

    try {
      try {
        await rpc("be_wayplan_delete", { p_wayplan_no: wayplanNo });
      } catch {
        await (supabase as any)
          .from("wayplans")
          .update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("wayplan_no", wayplanNo);
      }

      setMessage(`Wayplan ${wayplanNo} cancelled.`);
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Unable to cancel wayplan.");
    } finally {
      setSaving(false);
    }
  }

  function downloadSelectedManifestCsv() {
    const rows = selectedRows.map((row: any, index: number) => [
      form.manifest_group || activeGroup,
      form.route_type,
      form.highway_drop,
      index + 1,
      form.route_date,
      row.pickup_id || row.pickup_way_id || row.pickup_request_id || "",
      rowWayId(row),
      merchantName(row),
      safeText(row.receiver_name || row.recipient_name, ""),
      safeText(row.receiver_phone || row.recipient_phone, ""),
      township(row),
      safeText(row.delivery_address || row.receiver_address || row.recipient_address, ""),
      toNumber(row.item_price),
      toNumber(row.deli_fee_os || row.delivery_fee),
      toNumber(row.weight_kg || row.weight),
      toNumber(row.surcharge),
      toNumber(row.final_cod || row.cod_amount),
      township(row),
      form.driver_name || form.rider_name,
      form.helper_name,
      form.vehicle_plate,
      row.remarks || "",
      "Y",
    ]);

    downloadCsv(`Britium_Wayplan_${form.wayplan_no || "Selected"}_${new Date().toISOString().slice(0, 10)}.csv`, [
      [
        "Manifest Group",
        "Route Type",
        "Highway Drop",
        "Stop Sequence",
        "Pickup Date",
        "Pickup Way ID",
        "Way ID",
        "Merchant",
        "Recipient Name",
        "Recipient Phone",
        "Recipient Town",
        "Recipient Address",
        "Item Price",
        "Deli Fee",
        "Weight",
        "Surcharge",
        "Final COD",
        "Destination",
        "Driver/Rider",
        "Helper",
        "Plate No.",
        "Remarks",
        "Print?",
      ],
      ...rows,
    ]);
  }

  function printSelectedManifest() {
    if (!selectedRows.length) {
      setMessage("Select wayplan items to print.");
      return;
    }

    const wayplanNo = form.wayplan_no || makeWayplanNo(form.manifest_group || activeGroup);

    const rowsHtml = selectedRows
      .map(
        (row: any, index: number) => `
          <tr>
            <td>${index + 1}</td>
            <td>${rowWayId(row)}</td>
            <td>${merchantName(row)}</td>
            <td>${safeText(row.receiver_name || row.recipient_name, "")}<br/><small>${safeText(row.receiver_phone || row.recipient_phone, "")}</small></td>
            <td>${township(row)}</td>
            <td>${safeText(row.delivery_address || row.receiver_address || row.recipient_address, "")}</td>
            <td class="num">${toNumber(row.final_cod || row.cod_amount).toLocaleString()}</td>
            <td>${row.remarks || ""}</td>
          </tr>`,
      )
      .join("");

    const html = `
      <!doctype html>
      <html>
        <head>
          <title>${wayplanNo}</title>
          <style>
            @page { size: A4; margin: 12mm; }
            body { font-family: Arial, sans-serif; color: #111827; }
            h1 { margin: 0; font-size: 22px; }
            .muted { color:#64748b; font-size: 12px; }
            .meta { width: 100%; border-collapse: collapse; margin: 14px 0; }
            .meta td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 12px; }
            table.items { width: 100%; border-collapse: collapse; }
            .items th, .items td { border: 1px solid #cbd5e1; padding: 6px; font-size: 11px; vertical-align: top; }
            .items th { background:#e2e8f0; text-align:left; }
            .num { text-align:right; font-family: monospace; }
            .sign { display:grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 26px; }
            .sign div { border-top:1px solid #111827; padding-top:6px; text-align:center; font-size:11px; }
          </style>
        </head>
        <body>
          <h1>BRITIUM EXPRESS - WAYPLAN MANIFEST</h1>
          <div class="muted">Print Ready Manifest</div>
          <table class="meta">
            <tr><td><b>Wayplan No</b></td><td>${wayplanNo}</td><td><b>Date</b></td><td>${form.route_date}</td></tr>
            <tr><td><b>Route Type</b></td><td>${form.route_type}</td><td><b>Manifest Group</b></td><td>${form.manifest_group || activeGroup}</td></tr>
            <tr><td><b>Driver/Rider</b></td><td>${form.driver_name || form.rider_name || "-"}</td><td><b>Helper</b></td><td>${form.helper_name || "-"}</td></tr>
            <tr><td><b>Vehicle</b></td><td>${form.vehicle_plate || "-"}</td><td><b>Total COD</b></td><td>${codTotal.toLocaleString()} MMK</td></tr>
          </table>
          <table class="items">
            <thead>
              <tr><th>#</th><th>Way ID</th><th>Merchant</th><th>Receiver</th><th>Township</th><th>Address</th><th>COD</th><th>Remarks</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            <tfoot><tr><th colspan="6">TOTAL</th><th class="num">${codTotal.toLocaleString()}</th><th></th></tr></tfoot>
          </table>
          <div class="sign">
            <div>Prepared By</div>
            <div>Supervisor</div>
            <div>Driver/Rider</div>
            <div>Warehouse</div>
          </div>
          <script>window.print();</script>
        </body>
      </html>`;

    const win = window.open("", "_blank");
    if (!win) {
      setMessage("Popup blocked. Allow popup to print manifest.");
      return;
    }

    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-[1800px] space-y-6">
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-3xl font-black text-slate-950">Wayplan Management</h1>
            <p className="text-slate-600">
              Create, review, dispatch, print, and export route manifests from Supervisor/Data Entry delivery rows.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href="/wayplan-template-generator" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800">
              <FileText className="h-4 w-4" />
              Template Generator
            </a>

            <a href="/templates/Britium_Wayplan_Generator_Template.xlsx" download className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800">
              <Download className="h-4 w-4" />
              Download Template
            </a>

            <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-black text-white disabled:opacity-50">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Refresh
            </button>
          </div>
        </header>

        {message && <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-bold text-blue-800">{message}</div>}

        <section className="grid gap-4 md:grid-cols-5">
          <Metric label="Route Candidates" value={allRows.length} icon={Route} />
          <Metric label="Selected Rows" value={selectedRows.length} icon={CheckCircle2} />
          <Metric label="Existing Wayplans" value={wayplans.length} icon={MapPinned} />
          <Metric label="Selected COD" value={mmk(codTotal)} icon={PackageCheck} />
          <Metric label="Workforce" value={workforce.length} icon={Users} />
        </section>

        <section className="grid gap-6 xl:grid-cols-[440px_1fr]">
          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Create Wayplan</h2>
              <p className="mt-1 text-sm text-slate-500">Select rows on the right, then save as ready or dispatch.</p>

              <div className="mt-5 grid gap-4">
                <Field label="Wayplan No" value={form.wayplan_no} onChange={(value) => setForm({ ...form, wayplan_no: value })} placeholder="Auto if blank" />
                <Field label="Manifest Group" value={form.manifest_group} onChange={(value) => setForm({ ...form, manifest_group: value })} placeholder="e.g. YGN-NORTH" />

                <label>
                  <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Route Type</span>
                  <select value={form.route_type} onChange={(event) => setForm({ ...form, route_type: event.target.value })} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                    {ROUTE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </label>

                <Field label="Route Date" type="date" value={form.route_date} onChange={(value) => setForm({ ...form, route_date: value })} />
                <Field label="Highway Drop / Gate" value={form.highway_drop} onChange={(value) => setForm({ ...form, highway_drop: value })} />
                <WorkforceSelect label="Driver" value={form.driver_code} rows={workforce} onChange={(code) => applyWorkforce("driver", code)} />
                <WorkforceSelect label="Rider" value={form.rider_code} rows={workforce} onChange={(code) => applyWorkforce("rider", code)} />
                <WorkforceSelect label="Helper" value={form.helper_code} rows={workforce} onChange={(code) => applyWorkforce("helper", code)} />
                <Field label="Vehicle Plate" value={form.vehicle_plate} onChange={(value) => setForm({ ...form, vehicle_plate: value })} />
                <Field label="Supervisor Note" value={form.supervisor_note} onChange={(value) => setForm({ ...form, supervisor_note: value })} />
              </div>

              <div className="mt-6 grid gap-2">
                <button onClick={() => createWayplan("ready")} disabled={saving || selectedRows.length === 0} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-black text-white disabled:opacity-50">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Ready Wayplan
                </button>

                <button onClick={() => createWayplan("dispatched")} disabled={saving || selectedRows.length === 0} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-black text-white disabled:opacity-50">
                  <Send className="h-4 w-4" />
                  Dispatch to Rider / Driver
                </button>

                <button onClick={printSelectedManifest} disabled={selectedRows.length === 0} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800 disabled:opacity-50">
                  <Printer className="h-4 w-4" />
                  Print Selected Manifest
                </button>

                <button onClick={downloadSelectedManifestCsv} disabled={selectedRows.length === 0} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800 disabled:opacity-50">
                  <Download className="h-4 w-4" />
                  Export Selected CSV
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Existing Wayplans</h2>
              <div className="mt-4 max-h-[520px] space-y-3 overflow-auto">
                {wayplans.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No wayplans found yet.</div>
                ) : (
                  wayplans.map((wp: any) => (
                    <div key={wp.id || wp.wayplan_no || wp.route_id} className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-sm font-black text-blue-700">{wp.wayplan_no || wp.route_id}</div>
                          <div className="mt-1 font-bold text-slate-900">{wp.manifest_group || wp.route_group || "-"}</div>
                          <div className="mt-1 text-xs text-slate-500">
                            {safeText(wp.route_type)} · {safeText(wp.route_date || wp.created_at)} · {wp.item_count || 0} item(s)
                          </div>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">{safeText(wp.status)}</span>
                      </div>
                      <div className="mt-3 flex justify-between text-xs text-slate-500">
                        <span>{safeText(wp.driver_name || wp.rider_name || wp.assigned_rider_code, "No rider")}</span>
                        <span>{mmk(wp.total_cod || 0)}</span>
                      </div>
                      <button onClick={() => deleteWayplan(wp)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-black text-red-600">
                        <Trash2 className="h-3 w-3" />
                        Cancel
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search waybill, merchant, receiver, phone, township..." className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm" />
                </div>

                <div className="flex flex-wrap gap-2">
                  {groups.map((group) => (
                    <button key={group} onClick={() => fillGroup(group)} className={`rounded-xl px-4 py-2 text-sm font-black ${activeGroup === group ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600"}`}>
                      {group}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                <div>
                  <h2 className="text-xl font-black text-slate-950">Delivery Rows</h2>
                  <p className="text-sm text-slate-500">Showing {filteredRows.length} rows. Selected {selectedRows.length}.</p>
                </div>
                <button onClick={selectVisible} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700">
                  Select / Unselect Visible
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1500px] text-sm">
                  <thead className="bg-slate-50 text-left">
                    <tr>
                      <th className="px-4 py-3">Select</th>
                      <th className="px-4 py-3">Way ID</th>
                      <th className="px-4 py-3">Merchant</th>
                      <th className="px-4 py-3">Receiver</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Township</th>
                      <th className="px-4 py-3">Address</th>
                      <th className="px-4 py-3">COD</th>
                      <th className="px-4 py-3">Fee</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Group</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-12 text-center text-slate-500">
                          <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                          Loading wayplan rows...
                        </td>
                      </tr>
                    ) : filteredRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-12 text-center text-slate-500">No route candidates found.</td>
                      </tr>
                    ) : (
                      filteredRows.map((row: any) => {
                        const wayId = rowWayId(row);
                        const selected = selectedWayIds.includes(wayId);

                        return (
                          <tr key={wayId} className={`border-t border-slate-100 ${selected ? "bg-blue-50" : ""}`}>
                            <td className="px-4 py-3">
                              <input type="checkbox" checked={selected} onChange={() => toggleRow(row)} className="h-4 w-4 accent-blue-700" />
                            </td>
                            <td className="px-4 py-3 font-mono font-black text-blue-700">{wayId}</td>
                            <td className="px-4 py-3">{merchantName(row)}</td>
                            <td className="px-4 py-3">{safeText(row.receiver_name || row.recipient_name)}</td>
                            <td className="px-4 py-3">{safeText(row.receiver_phone || row.recipient_phone)}</td>
                            <td className="px-4 py-3">{township(row)}</td>
                            <td className="max-w-[300px] truncate px-4 py-3">{safeText(row.delivery_address || row.receiver_address || row.recipient_address)}</td>
                            <td className="px-4 py-3">{mmk(row.final_cod || row.cod_amount)}</td>
                            <td className="px-4 py-3">{mmk(row.deli_fee_os || row.delivery_fee)}</td>
                            <td className="px-4 py-3">
                              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">{safeText(row.status)}</span>
                            </td>
                            <td className="px-4 py-3">{routeGroupFor(row)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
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

function Field({ label, value, onChange, type = "text", placeholder = "" }: any) {
  return (
    <label>
      <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</span>
      <input type={type} value={value || ""} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
    </label>
  );
}

function WorkforceSelect({ label, value, rows, onChange }: any) {
  function code(row: any) {
    return clean(row.employee_id || row.rider_code || row.driver_code || row.staff_code || row.code || row.value);
  }

  function name(row: any) {
    return clean(row.name || row.full_name || row.display_name || row.employee_name || row.rider_name || row.driver_name || row.label || code(row));
  }

  return (
    <label>
      <span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</span>
      <select value={value || ""} onChange={(event) => onChange(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
        <option value="">Select {label.toLowerCase()}...</option>
        {rows.map((row: any) => (
          <option key={`${label}-${code(row)}`} value={code(row)}>
            {name(row)} {code(row) ? `— ${code(row)}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}