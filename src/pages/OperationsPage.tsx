// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Box, CheckCircle2, Clock, Loader2, RefreshCw, Search, UserPlus, XCircle } from "lucide-react";
import {
  fetchOperationsSnapshot,
  fetchWorkforceOptions,
  safeText,
  updateWorkflowStatus,
  workforceCode,
  workforceName,
} from "@/lib/workflowPortalApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type OperationShipment = {
  id: string;
  tracking_no: string;
  merchant: string;
  receiver: string;
  status: string;
  rider: string;
  exception_code: string;
  exception_note: string;
  source_file: string;
  cod_amount: number;
  updated_at: string;
};

type Snapshot = {
  summary: {
    total_shipments: number;
    exceptions: number;
    unassigned: number;
    failed: number;
    stuck: number;
    total_cod: number;
  };
  shipments: OperationShipment[];
  generated_at: string;
};

const EMPTY_SNAPSHOT: Snapshot = {
  summary: { total_shipments: 0, exceptions: 0, unassigned: 0, failed: 0, stuck: 0, total_cod: 0 },
  shipments: [],
  generated_at: "",
};

const filters = [
  { id: "all", label: "All" },
  { id: "exceptions", label: "Exceptions" },
  { id: "unassigned", label: "Unassigned" },
  { id: "failed", label: "Failed" },
  { id: "stuck", label: "Stuck" },
];

export default function OperationsPage() {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [activeFilter, setActiveFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [exceptionQueue, setExceptionQueue] = useState<OperationShipment[]>([]);
  const [workforce, setWorkforce] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);

  async function loadOperations() {
    setLoading(true);
    setError("");

    try {
      const [snapshotResult, workforceResult] = await Promise.all([
        fetchOperationsSnapshot(),
        fetchWorkforceOptions(),
      ]);

      const nextSnapshot = (snapshotResult.snapshot || EMPTY_SNAPSHOT) as Snapshot;
      setSnapshot(nextSnapshot);
      setWorkforce(workforceResult.rows);
      setWarnings([...snapshotResult.warnings, ...workforceResult.warnings].slice(0, 4));

      setExceptionQueue(
        (nextSnapshot.shipments || []).filter((shipment) => {
          const status = (shipment.status || "").toLowerCase();
          return ["exception", "exceptions", "failed", "stuck", "damaged", "cancelled"].includes(status) || !!shipment.exception_code;
        }),
      );
    } catch (err: any) {
      setError(err?.message || "Failed to load operations data.");
      setSnapshot(EMPTY_SNAPSHOT);
      setExceptionQueue([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOperations();
  }, []);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return (snapshot.shipments || []).filter((shipment) => {
      const status = (shipment.status || "").toLowerCase();
      const hasException = !!shipment.exception_code || ["exception", "exceptions", "failed", "stuck", "damaged", "cancelled"].includes(status);

      if (activeFilter === "exceptions" && !hasException) return false;
      if (activeFilter === "unassigned" && shipment.rider) return false;
      if (activeFilter === "failed" && !["failed", "damaged", "cancelled"].includes(status)) return false;
      if (activeFilter === "stuck" && !["stuck", "pending_handover", "on_hold"].includes(status)) return false;

      if (!q) return true;

      return [
        shipment.tracking_no,
        shipment.merchant,
        shipment.receiver,
        shipment.status,
        shipment.rider,
        shipment.exception_code,
        shipment.exception_note,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.shipments, activeFilter, search]);

  async function setShipmentStatus(shipment: OperationShipment, status: string, note = "") {
    setActionLoading(`${shipment.id}-${status}`);
    setError("");
    setMessage("");

    try {
      const result = await updateWorkflowStatus(shipment, status, note);
      setMessage(`${shipment.tracking_no} updated to ${status}.${result.warning ? ` ${result.warning}` : ""}`);
      await loadOperations();
    } catch (err: any) {
      setError(err?.message || "Update failed.");
    } finally {
      setActionLoading(null);
    }
  }

  async function assignRider(shipment: OperationShipment) {
    const defaultValue = shipment.rider || "";
    const riderName = window.prompt(
      `Assign rider/driver/helper for ${shipment.tracking_no}\nAvailable: ${workforce.slice(0, 8).map((x) => workforceName(x)).join(", ")}`,
      defaultValue,
    );

    if (!riderName) return;
    await setShipmentStatus({ ...shipment, rider: riderName }, "assigned", `Assigned to ${riderName}`);
  }

  async function markFailed(shipment: OperationShipment) {
    const reason = window.prompt("Failure reason / exception code", shipment.exception_code || "delivery_failed");
    if (!reason) return;
    const note = window.prompt("Operation note", shipment.exception_note || "") || "";
    await setShipmentStatus(shipment, "failed", `${reason}: ${note}`);
  }

  async function markStuck(shipment: OperationShipment) {
    const note = window.prompt("Why is this shipment stuck?", shipment.exception_note || "") || "";
    await setShipmentStatus(shipment, "stuck", note);
  }

  async function resolveShipment(shipment: OperationShipment) {
    const note = window.prompt("Resolution note", "Resolved by Operations Command Center") || "";
    await setShipmentStatus(shipment, "resolved", note);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="text-3xl font-black text-slate-950">Operations Command Center</h1>
          <p className="mt-1 text-slate-500">Live shipment monitoring, exception management, and rider/driver visibility.</p>
          {snapshot.generated_at && <p className="mt-1 text-xs text-slate-400">Last loaded: {new Date(snapshot.generated_at).toLocaleString()}</p>}
        </div>

        <Button variant="outline" onClick={loadOperations} disabled={loading}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      {(error || message) && (
        <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
          {error || message}
        </div>
      )}
      {warnings.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">Fallback mode: {warnings[0]}</div>}

      <div className="grid gap-4 md:grid-cols-5">
        <StatCard title="Total Shipments" value={snapshot.summary.total_shipments} icon={Box} tone="blue" />
        <StatCard title="Exceptions" value={snapshot.summary.exceptions} icon={AlertTriangle} tone="red" />
        <StatCard title="Unassigned" value={snapshot.summary.unassigned} icon={Clock} tone="amber" />
        <StatCard title="Failed" value={snapshot.summary.failed} icon={XCircle} tone="red" />
        <StatCard title="Stuck" value={snapshot.summary.stuck} icon={Clock} tone="amber" />
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by tracking no, merchant, receiver, rider, exception..." className="pl-10" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
            {filters.map((filter) => (
              <button key={filter.id} type="button" onClick={() => setActiveFilter(filter.id)} className={`rounded-xl px-5 py-2 text-sm font-bold transition ${activeFilter === filter.id ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-900"}`}>
                {filter.label}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Tracking No</th>
                    <th className="px-4 py-3">Merchant</th>
                    <th className="px-4 py-3">Receiver</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Assigned</th>
                    <th className="px-4 py-3">Exception</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500"><Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />Loading operations data...</td></tr>
                  ) : filteredRows.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No shipments found for this filter.</td></tr>
                  ) : (
                    filteredRows.map((shipment) => (
                      <tr key={shipment.id} className="border-t border-slate-100">
                        <td className="px-4 py-3 font-mono font-bold">{shipment.tracking_no}</td>
                        <td className="px-4 py-3">{shipment.merchant}</td>
                        <td className="px-4 py-3">{shipment.receiver}</td>
                        <td className="px-4 py-3"><StatusBadge status={shipment.status} /></td>
                        <td className="px-4 py-3">{shipment.rider || "-"}</td>
                        <td className="px-4 py-3">
                          {shipment.exception_code ? (
                            <div>
                              <p className="font-semibold text-red-700">{shipment.exception_code}</p>
                              <p className="text-xs text-slate-500">{shipment.exception_note}</p>
                            </div>
                          ) : "-"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" disabled={!!actionLoading} onClick={() => assignRider(shipment)}><UserPlus className="mr-1 h-3 w-3" />Assign</Button>
                            <Button variant="outline" size="sm" disabled={!!actionLoading} onClick={() => markStuck(shipment)}><Clock className="mr-1 h-3 w-3" />Stuck</Button>
                            <Button variant="destructive" size="sm" disabled={!!actionLoading} onClick={() => markFailed(shipment)}><AlertTriangle className="mr-1 h-3 w-3" />Fail</Button>
                            <Button size="sm" disabled={!!actionLoading} onClick={() => resolveShipment(shipment)}><CheckCircle2 className="mr-1 h-3 w-3" />Resolve</Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <h2 className="text-lg font-black">Exception Queue</h2>
          </div>

          {exceptionQueue.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">No active exceptions</div>
          ) : (
            <div className="space-y-3">
              {exceptionQueue.slice(0, 10).map((shipment) => (
                <button key={shipment.id} type="button" onClick={() => { setSearch(shipment.tracking_no); setActiveFilter("all"); }} className="block w-full rounded-xl border border-red-100 bg-red-50 p-3 text-left transition hover:bg-red-100">
                  <p className="font-mono text-sm font-bold text-red-800">{shipment.tracking_no}</p>
                  <p className="mt-1 text-xs text-red-700">{shipment.exception_code || shipment.status}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{shipment.exception_note || shipment.receiver}</p>
                </button>
              ))}
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <h3 className="text-sm font-black text-slate-900">Workforce Dropdown Source</h3>
            <p className="mt-1 text-xs text-slate-500">{workforce.length} rider/driver/helper options loaded.</p>
            <div className="mt-3 space-y-1 text-xs text-slate-600">
              {workforce.slice(0, 6).map((w) => (
                <div key={workforceCode(w)}>{workforceName(w)} — {safeText(workforceCode(w))}</div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, tone }: { title: string; value: string | number; icon: any; tone: "blue" | "red" | "amber" }) {
  const toneMap = {
    blue: "bg-blue-50 text-blue-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-4">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${toneMap[tone]}`}><Icon className="h-5 w-5" /></div>
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="text-3xl font-black text-slate-950">{value}</p>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const normalized = (status || "registered").toLowerCase();

  if (["failed", "damaged", "cancelled"].includes(normalized)) return <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">{normalized}</span>;
  if (["exception", "exceptions", "stuck", "on_hold"].includes(normalized)) return <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">{normalized}</span>;
  if (["delivered", "resolved", "completed"].includes(normalized)) return <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{normalized}</span>;
  if (["assigned", "in_transit", "out_for_delivery"].includes(normalized)) return <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">{normalized}</span>;

  return <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{normalized}</span>;
}
