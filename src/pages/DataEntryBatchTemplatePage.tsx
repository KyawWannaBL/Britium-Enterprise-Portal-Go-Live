// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Save, Send, Table2 } from "lucide-react";
import {
  AnyRow,
  canonicalPickupId,
  fetchPickupParcels,
  fetchRecentPickups,
  merchantName,
  mmk,
  pickupAddress,
  preparePickupTemplate,
  safeText,
  saveParcelRow,
  submitPickupToSupervisor,
  toNumber,
  township,
} from "@/lib/workflowPortalApi";

const columns = [
  ["deliver_way_id", "Deliver Way ID"],
  ["merchant", "Merchant"],
  ["receiver_name", "Recipient Name"],
  ["receiver_phone", "Recipient Phone"],
  ["recipient_town", "Recipient Town"],
  ["delivery_address", "Recipient Address"],
  ["item_price", "Item Price"],
  ["deli_fee_os", "Deli Fee"],
  ["cod_os", "COD"],
  ["weight_kg", "Weight"],
  ["surcharge", "Surcharge"],
  ["final_cod", "Final COD"],
  ["destination", "Destination"],
  ["general_remarks", "Remarks"],
] as const;

const numericFields = new Set(["item_price", "deli_fee_os", "cod_os", "weight_kg", "surcharge", "final_cod"]);

export default function DataEntryBatchTemplatePage() {
  const [pickups, setPickups] = useState<AnyRow[]>([]);
  const [selectedPickupId, setSelectedPickupId] = useState("");
  const [rows, setRows] = useState<AnyRow[]>([]);
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const selectedPickup = useMemo(
    () => pickups.find((p) => canonicalPickupId(p) === selectedPickupId),
    [pickups, selectedPickupId],
  );

  async function loadPickups() {
    setLoading(true);
    setMessage("");

    try {
      const result = await fetchRecentPickups(250);
      const valid = result.rows.filter((row) => canonicalPickupId(row));
      setPickups(valid);
      setWarnings(result.warnings.slice(0, 4));

      if (!selectedPickupId && valid.length) {
        setSelectedPickupId(canonicalPickupId(valid[0]));
      }
    } finally {
      setLoading(false);
    }
  }

  async function fetchRows(pickupId = selectedPickupId) {
    if (!pickupId) {
      setRows([]);
      return;
    }

    const result = await fetchPickupParcels(pickupId);
    setWarnings((prev) => [...prev, ...result.warnings].slice(0, 4));
    setRows(normalizeRows(result.rows));
  }

  async function prepareTemplate() {
    if (!selectedPickup) {
      setMessage("Please select a CS pickup first.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const result = await preparePickupTemplate(selectedPickup);
      setRows(normalizeRows(result.rows));
      setMessage(`Prepared ${result.rows.length} delivery row(s) for ${selectedPickupId}.${result.warning ? ` ${result.warning}` : ""}`);
    } catch (error: any) {
      setMessage(error?.message || "Failed to prepare template.");
    } finally {
      setLoading(false);
    }
  }

  function updateCell(rowKey: string, key: string, value: any) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.row_key !== rowKey) return row;

        const next = { ...row, [key]: key === "data_entry_registration_checked" ? Boolean(value) : numericFields.has(key) ? toNumber(value) : value };

        if (["item_price", "deli_fee_os", "surcharge"].includes(key)) {
          const item = toNumber(next.item_price);
          const deli = toNumber(next.deli_fee_os);
          const surcharge = toNumber(next.surcharge);
          next.cod_os = item + deli;
          next.final_cod = item + deli + surcharge;
          next.cod_amount = next.final_cod;
        }

        return next;
      }),
    );
  }

  async function saveAll() {
    if (!rows.length) {
      setMessage("No rows to save.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const warnings: string[] = [];
      for (const row of rows) {
        const result = await saveParcelRow({
          ...row,
          pickup_id: selectedPickupId,
          pickup_way_id: selectedPickupId,
        });
        if (result.warning) warnings.push(result.warning);
      }

      setMessage(`Saved ${rows.length} row(s).${warnings[0] ? ` ${warnings[0]}` : ""}`);
      await fetchRows();
    } catch (error: any) {
      setMessage(error?.message || "Failed to save rows.");
    } finally {
      setLoading(false);
    }
  }

  async function submitToSupervisor() {
    if (!selectedPickupId) return setMessage("Select a pickup first.");
    if (!rows.length) return setMessage("Prepare or add delivery rows first.");

    setLoading(true);
    setMessage("");

    try {
      await saveAll();
      const result = await submitPickupToSupervisor(selectedPickupId);
      setMessage(`Submitted ${selectedPickupId} to Supervisor.${result.warning ? ` ${result.warning}` : ""}`);
      await loadPickups();
    } catch (error: any) {
      setMessage(error?.message || "Submit failed.");
    } finally {
      setLoading(false);
    }
  }

  function addRow() {
    const index = rows.length + 1;
    setRows((prev) => [
      ...prev,
      normalizeRow({
        id: `${selectedPickupId || "NEW"}-${index}`,
        pickup_id: selectedPickupId,
        deliver_way_id: `D-${selectedPickupId || "PICKUP"}-${String(index).padStart(3, "0")}`,
        merchant: merchantName(selectedPickup || {}),
        receiver_name: "",
        receiver_phone: "",
        recipient_town: township(selectedPickup || {}) === "-" ? "" : township(selectedPickup || {}),
        delivery_address: "",
        item_price: 0,
        deli_fee_os: 0,
        cod_os: 0,
        weight_kg: 1,
        surcharge: 0,
        final_cod: 0,
        destination: "",
        general_remarks: "",
      }),
    ]);
  }

  useEffect(() => {
    void loadPickups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedPickupId) void fetchRows(selectedPickupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPickupId]);

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-[1680px] space-y-6">
        <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-3xl font-black text-slate-950">Data Entry Registration Workspace</h1>
            <p className="mt-1 text-sm text-slate-500">
              Select CS pickup, auto-build D-waybill rows, save the grid, then submit to Supervisor assignment.
            </p>
          </div>
          <button onClick={loadPickups} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800 shadow-sm">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </section>

        {message && <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-bold text-blue-800">{message}</div>}
        {warnings.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">Fallback mode: {warnings[0]}</div>}

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block">
            <span className="mb-2 block text-sm font-black text-slate-800">CS Pickup Request</span>
            <select value={selectedPickupId} onChange={(event) => setSelectedPickupId(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 font-mono text-sm font-bold">
              <option value="">Select pickup...</option>
              {pickups.map((p) => {
                const id = canonicalPickupId(p);
                return (
                  <option key={id} value={id}>
                    {id} — {merchantName(p)} — Count: {p.parcel_count || p.total_parcels || 1}
                  </option>
                );
              })}
            </select>
          </label>

          <div className="mt-5 grid gap-4 md:grid-cols-4">
            <Info label="Pickup Way ID" value={selectedPickupId || "-"} mono />
            <Info label="Merchant" value={merchantName(selectedPickup || {})} />
            <Info label="Pickup Address" value={pickupAddress(selectedPickup || {})} />
            <Info label="Township" value={township(selectedPickup || {})} />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button disabled={!selectedPickupId || loading} onClick={prepareTemplate} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-black text-white disabled:opacity-50">
              <Table2 className="h-4 w-4" />
              Prepare Delivery Rows
            </button>
            <button disabled={loading} onClick={addRow} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800 disabled:opacity-50">
              + Add Row
            </button>
            <button disabled={!rows.length || loading} onClick={saveAll} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-black text-white disabled:opacity-50">
              <Save className="h-4 w-4" />
              Save Draft
            </button>
            <button disabled={!rows.length || loading} onClick={submitToSupervisor} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-black text-white disabled:opacity-50">
              <Send className="h-4 w-4" />
              Submit to Supervisor
            </button>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-black">Delivery Waybill Rows</h2>
            <div className="text-sm font-bold text-slate-500">
              Rows: {rows.length} · Final COD: {mmk(rows.reduce((sum, row) => sum + toNumber(row.final_cod), 0))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1600px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border-b px-3 py-3 text-left">Checked</th>
                  {columns.map(([, label]) => (
                    <th key={label} className="border-b px-3 py-3 text-left">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + 1} className="p-12 text-center text-slate-500">No rows yet. Select a pickup and prepare delivery rows.</td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.row_key} className="border-b border-slate-100">
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={!!row.data_entry_registration_checked} onChange={(event) => updateCell(row.row_key, "data_entry_registration_checked", String(event.target.checked))} />
                      </td>
                      {columns.map(([key]) => (
                        <td key={key} className="px-3 py-2">
                          <input
                            value={safeText(row[key], "")}
                            type={numericFields.has(key) ? "number" : "text"}
                            onChange={(event) => updateCell(row.row_key, key, event.target.value)}
                            className={`h-10 w-full rounded-lg border border-slate-200 px-2 text-sm ${key.includes("way_id") ? "font-mono font-bold text-blue-700" : ""}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

function normalizeRows(rows: AnyRow[]) {
  return (rows || []).map(normalizeRow);
}

function normalizeRow(row: AnyRow) {
  const item = toNumber(row.item_price || row.item_value || 0);
  const deli = toNumber(row.deli_fee_os || row.delivery_fee_os || row.base_fee || 0);
  const surcharge = toNumber(row.surcharge || 0);
  return {
    ...row,
    row_key: row.row_key || row.id || row.deliver_way_id || row.delivery_way_id || crypto.randomUUID(),
    deliver_way_id: row.deliver_way_id || row.delivery_way_id || row.tracking_no || "",
    merchant: row.merchant || row.merchant_name || row.merchant_code || "",
    recipient_town: row.recipient_town || row.delivery_township || row.receiver_township || "",
    delivery_address: row.delivery_address || row.receiver_address || row.recipient_address || "",
    item_price: item,
    deli_fee_os: deli,
    cod_os: toNumber(row.cod_os || row.cod_amount_os || item + deli),
    surcharge,
    final_cod: toNumber(row.final_cod || row.cod_amount || item + deli + surcharge),
  };
}

function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
      <div className="text-xs font-black uppercase text-slate-400">{label}</div>
      <div className={`mt-1 truncate text-sm font-black text-slate-900 ${mono ? "font-mono text-blue-700" : ""}`}>{value}</div>
    </div>
  );
}
