// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, MapPinned, Package, RefreshCw, Search, Truck } from "lucide-react";
import {
  canonicalPickupId,
  deliveryId,
  fetchWorkflowSnapshot,
  merchantName,
  mmk,
  pickupAddress,
  safeText,
  township,
  updateWorkflowStatus,
} from "@/lib/workflowPortalApi";

export default function FieldTeamPortal({ mode }: { mode: "rider" | "driver" }) {
  const title = mode === "rider" ? "Rider Portal" : "Driver Portal";
  const [snapshot, setSnapshot] = useState<any>({ pickups: [], waybills: [], summary: {} });
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  async function load() {
    setLoading(true);
    setMessage("");

    try {
      const data = await fetchWorkflowSnapshot();
      setSnapshot(data);
      setWarnings(data.warnings.slice(0, 4));
    } catch (error: any) {
      setMessage(error?.message || `Unable to load ${mode} portal.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const pickups = Array.isArray(snapshot.pickups) ? snapshot.pickups : [];
  const waybills = Array.isArray(snapshot.waybills) ? snapshot.waybills : [];

  const assignedPickups = useMemo(() => {
    const roleKeys =
      mode === "rider"
        ? ["assigned_rider_code", "assigned_rider_name", "rider_code", "rider"]
        : ["assigned_driver_code", "assigned_driver_name", "driver_code", "driver"];

    return pickups.filter((row: any) => {
      const assigned = roleKeys.some((key) => !!row[key]) || String(row.assignment_status || row.status || "").toLowerCase().includes("assigned");
      if (!assigned) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;

      return [canonicalPickupId(row), merchantName(row), township(row), pickupAddress(row), row.assigned_rider_name, row.assigned_driver_name, row.assigned_vehicle_no]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [pickups, mode, search]);

  const assignedWaybills = useMemo(() => {
    const pickupIds = new Set(assignedPickups.map((row: any) => canonicalPickupId(row)));
    return waybills.filter((row: any) => {
      const matchedPickup = pickupIds.has(canonicalPickupId(row)) || pickupIds.has(String(row.pickup_id || row.pickup_way_id || ""));
      const assignedDirectly =
        mode === "rider"
          ? !!(row.assigned_rider_code || row.assigned_rider_name || row.rider)
          : !!(row.assigned_driver_code || row.assigned_driver_name || row.driver);
      return matchedPickup || assignedDirectly;
    });
  }, [waybills, assignedPickups, mode]);

  async function markWaybill(row: any, status: string) {
    const id = row.id || deliveryId(row);
    setSavingId(id);
    setMessage("");

    try {
      const result = await updateWorkflowStatus(row, status, `${title} set ${status}`);
      setMessage(`${deliveryId(row)} updated to ${status}.${result.warning ? ` ${result.warning}` : ""}`);
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Status update failed.");
    } finally {
      setSavingId("");
    }
  }

  const activeWaybills = assignedWaybills.filter((row: any) => !["delivered", "completed", "cancelled"].includes(String(row.status || "").toLowerCase()));
  const completed = assignedWaybills.length - activeWaybills.length;

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-black text-slate-950">{title}</h1>
            <p className="text-slate-600">
              Shows Supervisor-assigned pickups and delivery rows from the same workflow, with safe fallback when old enterprise APIs are unavailable.
            </p>
          </div>
          <button onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-black text-white">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </button>
        </header>

        {message && <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-bold text-blue-800">{message}</div>}
        {warnings.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">Fallback mode: {warnings[0]}</div>}

        <section className="grid gap-4 md:grid-cols-4">
          <Metric label="Assigned Pickups" value={assignedPickups.length} icon={Package} />
          <Metric label="Active Deliveries" value={activeWaybills.length} icon={MapPinned} />
          <Metric label="Completed" value={completed} icon={CheckCircle2} />
          <Metric label="COD" value={mmk(assignedWaybills.reduce((sum: number, row: any) => sum + Number(row.final_cod || row.cod_amount || 0), 0))} icon={Truck} />
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pickup, merchant, township, vehicle..." className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm" />
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[430px_1fr]">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-xl font-black">Assigned Pickup Batches</h2>
            <div className="space-y-3">
              {assignedPickups.map((row: any) => (
                <div key={row.id || canonicalPickupId(row)} className="rounded-2xl border p-4">
                  <div className="font-mono font-black text-blue-700">{canonicalPickupId(row)}</div>
                  <div className="mt-1 font-bold">{merchantName(row)}</div>
                  <div className="text-sm text-slate-600">{pickupAddress(row)} · {township(row)}</div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs font-bold text-slate-500">
                    <span>Rider: {safeText(row.assigned_rider_name || row.assigned_rider_code || row.rider)}</span>
                    <span>Driver: {safeText(row.assigned_driver_name || row.assigned_driver_code || row.driver)}</span>
                    <span>Helper: {safeText(row.assigned_helper_name || row.assigned_helper_code || row.helper)}</span>
                    <span>Vehicle: {safeText(row.assigned_vehicle_no || row.vehicle_plate)}</span>
                  </div>
                </div>
              ))}
              {assignedPickups.length === 0 && <div className="rounded-2xl border border-dashed p-10 text-center text-slate-500">No assigned pickup batches found.</div>}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b p-5">
              <h2 className="text-xl font-black">Delivery Rows / Stops</h2>
              <p className="text-sm text-slate-500">Start, complete, or mark failed attempts.</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Waybill</th>
                    <th className="px-4 py-3">Merchant</th>
                    <th className="px-4 py-3">Receiver</th>
                    <th className="px-4 py-3">Township</th>
                    <th className="px-4 py-3">COD</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500"><Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />Loading assignments...</td></tr>
                  ) : assignedWaybills.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No delivery rows linked to assigned pickups yet.</td></tr>
                  ) : (
                    assignedWaybills.map((row: any) => {
                      const id = row.id || deliveryId(row);
                      return (
                        <tr key={id} className="border-t border-slate-100">
                          <td className="px-4 py-3 font-mono font-black text-blue-700">{deliveryId(row)}</td>
                          <td className="px-4 py-3">{merchantName(row)}</td>
                          <td className="px-4 py-3">{safeText(row.receiver_name || row.recipient_name || row.customer_name)}</td>
                          <td className="px-4 py-3">{township(row)}</td>
                          <td className="px-4 py-3">{mmk(row.final_cod || row.cod_amount)}</td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">{safeText(row.status || row.delivery_status)}</span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button disabled={savingId === id} onClick={() => markWaybill(row, "out_for_delivery")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-slate-700 disabled:opacity-50">Start</button>
                              <button disabled={savingId === id} onClick={() => markWaybill(row, "delivered")} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">Delivered</button>
                              <button disabled={savingId === id} onClick={() => markWaybill(row, "failed_attempt")} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">Failed</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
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
