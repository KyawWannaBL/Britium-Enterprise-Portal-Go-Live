// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, CheckCircle2, Download, Info, RefreshCw, ShieldCheck, Truck, Warehouse, Zap } from "lucide-react";
import { fetchWorkflowSnapshot, mmk } from "@/lib/workflowPortalApi";
import { runFreshGoLiveReset } from "@/lib/goLivePortalApi";

export default function OperationManagementPortalPage() {
  const [snapshot, setSnapshot] = useState<any>({ pickups: [], waybills: [], workforce: [], processes: [], summary: {} });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);

  const s = snapshot?.summary || {};
  const waybills = snapshot?.waybills || [];
  const pickups = snapshot?.pickups || [];
  const workforce = snapshot?.workforce || [];

  const funnel = useMemo(() => {
    const active = Number(s.waybills || waybills.length || 0);
    const received = waybills.filter((x: any) => String(x.warehouse_status || x.status || "").toLowerCase().includes("received")).length;
    const assigned = pickups.filter((x: any) => String(x.assignment_status || x.status || "").toLowerCase().includes("assigned")).length;
    const completed = waybills.filter((x: any) => ["delivered", "completed", "resolved"].includes(String(x.status || "").toLowerCase())).length;

    return [
      { label: "Active Waybills", value: active, color: "bg-indigo-500" },
      { label: "Warehouse Received", value: received, color: "bg-blue-500" },
      { label: "Assigned", value: assigned, color: "bg-orange-500" },
      { label: "Completed", value: completed, color: "bg-emerald-500" },
    ];
  }, [s, waybills, pickups]);

  async function load() {
    setLoading(true);
    setMessage("");

    try {
      const data = await fetchWorkflowSnapshot();
      setSnapshot(data);
      setWarnings(data.warnings.slice(0, 4));
    } catch (error: any) {
      setMessage(error?.message || "Unable to load operation manager portal.");
    } finally {
      setLoading(false);
    }
  }

  async function resetFreshTest() {
    const ok = window.confirm("This will archive/clear Customer Service pickup entries if the backend reset RPC exists. Continue?");
    if (!ok) return;

    setLoading(true);
    setMessage("");

    try {
      const result = await runFreshGoLiveReset();
      setMessage(`Fresh-test reset completed. CS entries cleared: ${result?.cs_pickup_entries_archived_and_cleared ?? 0}.`);
      await load();
    } catch (err: any) {
      setMessage(err?.message || "Reset RPC is not available. No rows were changed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const maxFunnel = Math.max(1, ...funnel.map((f) => Number(f.value || 0)));

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900 lg:p-10">
      <div className="mx-auto max-w-[1600px] space-y-8">
        <header className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-8 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-slate-950 p-3 shadow-xl">
              <ShieldCheck className="h-7 w-7 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-3xl font-black uppercase tracking-tight">Operation Manager</h1>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                End-to-end workflow oversight: CS → Data Entry → Supervisor → Rider/Driver → Warehouse → Operations
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[10px] font-black uppercase tracking-widest text-slate-600">
              <Download className="h-4 w-4" />
              Export Master Audit
            </button>
            <button onClick={load} className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Sync Global State
            </button>
          </div>
        </header>

        {message && <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-bold text-blue-700">{message}</div>}
        {warnings.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">Fallback mode: {warnings[0]}</div>}

        <section className="grid gap-6 md:grid-cols-4">
          <Stat label="CS Pickups" value={s.pickups || pickups.length || 0} icon={Activity} color="text-indigo-600" bg="bg-indigo-50" />
          <Stat label="Assigned Pickups" value={s.assigned || 0} icon={CheckCircle2} color="text-emerald-600" bg="bg-emerald-50" />
          <Stat label="Fleet Ready" value={workforce.length || 0} icon={Truck} color="text-orange-600" bg="bg-orange-50" />
          <Stat label="Warehouse Received" value={s.warehouseReceived || 0} icon={Warehouse} color="text-blue-600" bg="bg-blue-50" />
        </section>

        <section className="grid gap-8 lg:grid-cols-12">
          <div className="overflow-hidden rounded-[3rem] border border-slate-200 bg-white shadow-xl lg:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-8">
              <h2 className="flex items-center gap-3 text-lg font-black uppercase tracking-tight">
                <BarChart3 className="text-indigo-600" />
                Operational Funnel
              </h2>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase text-emerald-700">
                Live Scope
              </span>
            </div>

            <div className="p-10">
              <div className="flex h-72 items-end justify-between gap-5">
                {funnel.map((bar) => (
                  <div key={bar.label} className="flex flex-1 flex-col items-center gap-4">
                    <div className="text-xs font-black text-slate-500">{Number(bar.value || 0).toLocaleString()}</div>
                    <div className="relative w-full overflow-hidden rounded-2xl bg-slate-100" style={{ height: `${Math.max(8, (Number(bar.value || 0) / maxFunnel) * 100)}%` }}>
                      <div className={`absolute bottom-0 h-full w-full rounded-2xl ${bar.color}`} />
                    </div>
                    <p className="h-8 text-center text-[10px] font-black uppercase leading-tight text-slate-500">{bar.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[3rem] bg-slate-900 p-8 text-white shadow-xl lg:col-span-4">
            <h3 className="mb-6 text-sm font-black uppercase tracking-widest text-slate-500">System Integrity</h3>

            <div className="space-y-4">
              {[
                ["Customer Service", `${pickups.length} pickup request(s)`],
                ["Data Entry", `${waybills.length} waybill/shipment row(s)`],
                ["Supervisor", `${s.assigned || 0} assigned pickup(s)`],
                ["COD Exposure", mmk(s.codTotal || 0)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-white/5 bg-white/5 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black uppercase text-slate-300">{label}</p>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-1 text-[9px] font-black uppercase text-emerald-300">loaded</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-2xl border border-orange-500/20 bg-orange-500/10 p-5">
              <div className="mb-2 flex items-center gap-2 text-orange-200">
                <Info className="h-4 w-4" />
                <p className="text-[10px] font-black uppercase tracking-widest">Fresh Test Reset</p>
              </div>
              <p className="mb-4 text-xs font-bold leading-relaxed text-orange-100">
                Uses the backend reset RPC only when available. If the RPC is missing, the page will show a safe message and will not crash.
              </p>
              <button onClick={resetFreshTest} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-50">
                <Zap className="h-4 w-4" />
                Close Legacy + Clear CS Pickups
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, icon: Icon, color, bg }: { label: string; value: any; icon: any; color: string; bg: string }) {
  return (
    <div className={`${bg} flex items-center justify-between rounded-[2rem] border border-slate-200 p-6 shadow-sm`}>
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</p>
        <p className={`mt-1 text-3xl font-black ${color}`}>{Number(value || 0).toLocaleString()}</p>
      </div>
      <Icon className={`h-10 w-10 opacity-20 ${color}`} />
    </div>
  );
}
