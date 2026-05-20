// @ts-nocheck

import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Download,
  FileText,
  Loader2,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type FinanceRow = {
  id: string;
  pickup_id: string;
  deliver_way_id: string;
  merchant_code?: string;
  merchant_name?: string;
  recipient_name?: string;
  recipient_phone?: string;
  recipient_town?: string;
  status?: string;
  finance_status?: string;
  cod_collection_status?: string;
  final_cod?: number;
  finance_cod?: number;
  finance_deli?: number;
  finance_received_by?: string;
  finance_received_at?: string;
  created_at?: string;
};

function money(value: unknown) {
  const n = Number(value || 0);
  return n.toLocaleString("en-US");
}

function today(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function csvEscape(value: unknown) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export default function FinanceGoLiveReportsPage() {
  const [from, setFrom] = useState(today(-30));
  const [to, setTo] = useState(today(0));
  const [merchantCode, setMerchantCode] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [snapshot, setSnapshot] = useState<any>(null);
  const [queue, setQueue] = useState<FinanceRow[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const summary = snapshot?.summary || {};
  const byMerchant = Array.isArray(snapshot?.by_merchant) ? snapshot.by_merchant : [];

  const filteredQueue = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return queue;
    return queue.filter((row) =>
      [
        row.pickup_id,
        row.deliver_way_id,
        row.merchant_name,
        row.merchant_code,
        row.recipient_name,
        row.recipient_phone,
        row.recipient_town,
      ]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(needle))
    );
  }, [queue, search]);

  async function loadFinance() {
    setLoading(true);
    setMessage("");

    try {
      const [{ data: dash, error: dashError }, { data: rows, error: rowsError }] = await Promise.all([
        (supabase as any).rpc("be_finance_dashboard_snapshot", {
          p_from: from || null,
          p_to: to || null,
          p_merchant_code: merchantCode || null,
        }),
        (supabase as any).rpc("be_finance_cod_settlement_queue", {
          p_status: status || "",
          p_search: search || "",
          p_limit: 500,
        }),
      ]);

      if (dashError) throw dashError;
      if (rowsError) throw rowsError;

      setSnapshot(dash || {});
      setQueue(Array.isArray(rows) ? rows : []);
    } catch (err: any) {
      setMessage(err?.message || "Failed to load finance dashboard.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmReceipt(row: FinanceRow) {
    setLoading(true);
    setMessage("");

    try {
      const { error } = await (supabase as any).rpc("be_finance_confirm_cod_receipt", {
        p_deliver_way_id: row.deliver_way_id,
        p_received_by: "finance_portal",
        p_note: "Confirmed from Finance Go-Live Reports",
      });

      if (error) throw error;

      setMessage(`Finance receipt confirmed for ${row.deliver_way_id}.`);
      await loadFinance();
    } catch (err: any) {
      setMessage(err?.message || "Receipt confirmation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function generateInvoice(pickupId: string) {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await (supabase as any).rpc("be_finance_generate_invoice_for_pickup", {
        p_pickup_id: pickupId,
        p_invoice_no: null,
      });

      if (error) throw error;

      setMessage(`Invoice ${data?.invoice_no || ""} generated for ${pickupId}.`);
      await loadFinance();
    } catch (err: any) {
      setMessage(err?.message || "Invoice generation failed.");
    } finally {
      setLoading(false);
    }
  }

  function exportCsv() {
    const headers = [
      "Pickup Way ID",
      "Delivery Way ID",
      "Merchant",
      "Recipient",
      "Phone",
      "Town",
      "Operational Status",
      "COD Status",
      "Finance Status",
      "Final COD",
      "Finance COD",
      "Finance Deli",
      "Finance Received By",
      "Finance Received At",
    ];

    const body = filteredQueue.map((r) => [
      r.pickup_id,
      r.deliver_way_id,
      r.merchant_name || r.merchant_code || "",
      r.recipient_name || "",
      r.recipient_phone || "",
      r.recipient_town || "",
      r.status || "",
      r.cod_collection_status || "",
      r.finance_status || "",
      r.final_cod || 0,
      r.finance_cod || 0,
      r.finance_deli || 0,
      r.finance_received_by || "",
      r.finance_received_at || "",
    ]);

    const csv = [headers, ...body].map((line) => line.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `britium-finance-report-${from || "all"}-${to || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    void loadFinance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-3xl font-black text-slate-950">Finance Go-Live Reports</h1>
            <p className="mt-1 text-slate-500">
              COD settlement, delivery fee reporting, invoice readiness, and finance receipt tracking from live waybills.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadFinance()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-800 shadow-sm"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-black text-white shadow-sm"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </section>

        {message && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800">
            {message}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Metric icon={<ReceiptText />} label="Waybills" value={summary.total_waybills || 0} />
          <Metric icon={<WalletCards />} label="Total COD" value={`${money(summary.total_finance_cod)} MMK`} />
          <Metric icon={<Banknote />} label="Delivery Fees" value={`${money(summary.total_finance_deli)} MMK`} />
          <Metric icon={<FileText />} label="Receivable" value={`${money(summary.total_receivable)} MMK`} />
          <Metric icon={<ShieldCheck />} label="Received" value={`${money(summary.received_amount)} MMK`} />
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-4 lg:grid-cols-5">
            <label className="block">
              <span className="mb-1 block text-xs font-black uppercase tracking-widest text-slate-500">From</span>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 px-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-black uppercase tracking-widest text-slate-500">To</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 px-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-black uppercase tracking-widest text-slate-500">Merchant Code</span>
              <input
                value={merchantCode}
                onChange={(e) => setMerchantCode(e.target.value.toUpperCase())}
                placeholder="MEL"
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-black uppercase tracking-widest text-slate-500">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 px-3"
              >
                <option value="">All</option>
                <option value="pending">Pending</option>
                <option value="received">Received</option>
                <option value="settled">Settled</option>
                <option value="collected">COD Collected</option>
                <option value="handed_over">Handed Over</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => void loadFinance()}
              className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 font-black text-white"
            >
              <Search className="h-4 w-4" />
              Apply
            </button>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1fr_2fr]">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-black text-slate-950">Merchant Receivables</h2>
            <div className="mt-4 space-y-3">
              {byMerchant.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  No merchant finance rows yet.
                </div>
              ) : (
                byMerchant.slice(0, 12).map((m: any) => (
                  <button
                    key={`${m.merchant_code}-${m.merchant_name}`}
                    type="button"
                    onClick={() => {
                      setMerchantCode(m.merchant_code || "");
                      setTimeout(() => void loadFinance(), 0);
                    }}
                    className="w-full rounded-2xl border border-slate-200 p-4 text-left hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-black text-slate-950">{m.merchant_name || m.merchant_code || "-"}</div>
                        <div className="text-xs font-bold text-slate-500">{m.cnt} waybills · pending {m.pending_count}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-blue-700">{money(m.receivable_total)} MMK</div>
                        <div className="text-xs text-slate-500">COD {money(m.cod_total)}</div>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-950">COD Settlement Queue</h2>
                <p className="text-sm text-slate-500">Live waybill finance rows from Data Entry and Rider delivery status.</p>
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pickup, waybill, merchant, recipient..."
                className="h-11 w-full rounded-xl border border-slate-300 px-3 md:w-96"
              />
            </div>

            <div className="overflow-auto rounded-2xl border border-slate-200">
              <table className="min-w-[1300px] text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    {[
                      "Pickup",
                      "Waybill",
                      "Merchant",
                      "Recipient",
                      "Status",
                      "Final COD",
                      "Finance COD",
                      "Deli Fee",
                      "Finance",
                      "Actions",
                    ].map((h) => (
                      <th key={h} className="border-b border-slate-200 px-3 py-3 text-left text-xs font-black uppercase tracking-widest text-slate-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredQueue.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-10 text-center text-slate-500">
                        No finance rows found.
                      </td>
                    </tr>
                  ) : (
                    filteredQueue.map((row) => (
                      <tr key={`${row.id}-${row.deliver_way_id}`} className="odd:bg-white even:bg-slate-50/60">
                        <td className="border-t border-slate-100 px-3 py-3 font-mono font-black text-blue-700">{row.pickup_id}</td>
                        <td className="border-t border-slate-100 px-3 py-3 font-mono">{row.deliver_way_id}</td>
                        <td className="border-t border-slate-100 px-3 py-3">{row.merchant_name || row.merchant_code || "-"}</td>
                        <td className="border-t border-slate-100 px-3 py-3">
                          <div className="font-bold">{row.recipient_name || "-"}</div>
                          <div className="text-xs text-slate-500">{row.recipient_phone || ""}</div>
                        </td>
                        <td className="border-t border-slate-100 px-3 py-3">
                          <StatusBadge value={row.cod_collection_status || row.status || "pending"} />
                        </td>
                        <td className="border-t border-slate-100 px-3 py-3 text-right font-black">{money(row.final_cod)}</td>
                        <td className="border-t border-slate-100 px-3 py-3 text-right font-black">{money(row.finance_cod)}</td>
                        <td className="border-t border-slate-100 px-3 py-3 text-right font-black">{money(row.finance_deli)}</td>
                        <td className="border-t border-slate-100 px-3 py-3">
                          <StatusBadge value={row.finance_status || "pending"} />
                          {row.finance_received_at && (
                            <div className="mt-1 text-xs text-slate-500">
                              {new Date(row.finance_received_at).toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td className="border-t border-slate-100 px-3 py-3">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={loading || row.finance_status === "received"}
                              onClick={() => void confirmReceipt(row)}
                              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-40"
                            >
                              Confirm Receipt
                            </button>
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => void generateInvoice(row.pickup_id)}
                              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-black text-white disabled:opacity-40"
                            >
                              Invoice Pickup
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ icon, label, value }: { icon: any; label: string; value: any }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
          {icon}
        </div>
        <div>
          <div className="text-xs font-black uppercase tracking-widest text-slate-500">{label}</div>
          <div className="mt-1 text-xl font-black text-slate-950">{value}</div>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ value }: { value: string }) {
  const normalized = String(value || "pending").toLowerCase();
  const cls =
    normalized.includes("received") || normalized.includes("settled") || normalized.includes("collected")
      ? "bg-emerald-100 text-emerald-700"
      : normalized.includes("pending")
        ? "bg-amber-100 text-amber-700"
        : "bg-slate-100 text-slate-700";

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-black uppercase ${cls}`}>
      {value || "pending"}
    </span>
  );
}
