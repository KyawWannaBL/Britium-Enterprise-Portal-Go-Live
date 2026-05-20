// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  canonicalPickupId,
  deliveryId,
  fetchMerchantOptions,
  fetchMerchantSnapshot,
  merchantName,
  mmk,
  Option,
  pickupAddress,
  safeText,
  township,
} from "@/lib/workflowPortalApi";

export default function MerchantPage() {
  const [merchantCode, setMerchantCode] = useState("");
  const [merchantOptions, setMerchantOptions] = useState<Option[]>([]);
  const [data, setData] = useState<any>({ metrics: {}, pickups: [], waybills: [] });
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadDropdowns() {
    const result = await fetchMerchantOptions();
    setMerchantOptions(result.options);
    setWarnings(result.warnings.slice(0, 4));
  }

  async function load() {
    setLoading(true);
    setMessage("");

    try {
      const result = await fetchMerchantSnapshot(merchantCode);
      setData(result.data || { metrics: {}, pickups: [], waybills: [] });
      setWarnings((prev) => [...result.warnings, ...prev].slice(0, 4));
    } catch (error: any) {
      setMessage(error?.message || "Merchant portal could not load.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDropdowns();
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const metrics = data?.metrics || {};
  const pickups = Array.isArray(data?.pickups) ? data.pickups : [];
  const waybills = Array.isArray(data?.waybills) ? data.waybills : [];

  const selectedLabel = useMemo(() => {
    const opt = merchantOptions.find((x) => x.value === merchantCode);
    return opt?.label || merchantCode || "All merchants";
  }, [merchantCode, merchantOptions]);

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-black text-slate-950">Merchant Portal</h1>
            <p className="text-slate-600">Live pickup, shipment, COD, and delivery status from the same workflow tables.</p>
          </div>
          <button onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-black text-white">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </header>

        {message && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 font-bold text-red-700">{message}</div>}
        {warnings.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">Fallback mode: {warnings[0]}</div>}

        <section className="rounded-3xl border bg-white p-5 shadow-sm">
          <label className="text-sm font-black text-slate-700">Merchant</label>
          <div className="mt-2 grid gap-3 md:grid-cols-[1fr_220px_auto]">
            <select value={merchantCode} onChange={(e) => setMerchantCode(e.target.value)} className="h-12 rounded-xl border px-4 font-bold">
              <option value="">All merchants</option>
              {merchantOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <input value={merchantCode} onChange={(e) => setMerchantCode(e.target.value.toUpperCase())} placeholder="Or type code" className="h-12 rounded-xl border px-4 font-mono" />
            <button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl border px-5 font-black">
              <Search className="h-4 w-4" />
              Load
            </button>
          </div>
          <p className="mt-2 text-xs font-bold text-slate-500">Showing: {selectedLabel}</p>
        </section>

        <section className="grid gap-4 md:grid-cols-4">
          <Metric label="Pickups" value={metrics.pickups || pickups.length || 0} />
          <Metric label="Waybills" value={metrics.waybills || waybills.length || 0} />
          <Metric label="COD Total" value={mmk(metrics.cod_total || waybills.reduce((sum: number, row: any) => sum + Number(row.final_cod || row.cod_amount || 0), 0))} />
          <Metric label="Delivered" value={metrics.delivered || waybills.filter((w: any) => String(w.status || "").toLowerCase() === "delivered").length || 0} />
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-3xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-xl font-black">Recent Pickups</h2>
            <div className="space-y-3">
              {pickups.map((p: any) => (
                <div key={p.id || canonicalPickupId(p)} className="rounded-2xl border p-4">
                  <div className="font-mono font-black text-blue-700">{canonicalPickupId(p)}</div>
                  <div className="font-bold">{merchantName(p)}</div>
                  <div className="text-sm text-slate-600">{pickupAddress(p)} · {township(p)}</div>
                  <div className="mt-2 text-xs font-black uppercase text-slate-500">
                    {safeText(p.status || p.data_entry_status)} / {safeText(p.assignment_status)}
                  </div>
                </div>
              ))}
              {pickups.length === 0 && <div className="p-8 text-center text-slate-500">No live pickups for this merchant.</div>}
            </div>
          </div>

          <div className="rounded-3xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-xl font-black">Waybills</h2>
            <div className="space-y-3">
              {waybills.map((w: any) => (
                <div key={w.id || deliveryId(w)} className="rounded-2xl border p-4">
                  <div className="font-mono font-black text-blue-700">{deliveryId(w)}</div>
                  <div className="font-bold">{safeText(w.recipient_name || w.receiver_name || w.customer_name)}</div>
                  <div className="text-sm text-slate-600">{safeText(w.recipient_town || w.delivery_township || w.township)} · {mmk(w.final_cod || w.cod_amount)}</div>
                  <div className="mt-2 text-xs font-black uppercase text-slate-500">{safeText(w.status || w.delivery_status)}</div>
                </div>
              ))}
              {waybills.length === 0 && <div className="p-8 text-center text-slate-500">No live waybills for this merchant.</div>}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-3xl border bg-white p-5 shadow-sm">
      <div className="text-sm font-bold text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-black text-slate-950">{String(value)}</div>
    </div>
  );
}
