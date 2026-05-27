// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  Download,
  Inbox,
  Loader2,
  MapPinned,
  PackageCheck,
  RefreshCw,
  Search,
  Send,
  Truck,
} from "lucide-react";
import {
  createBranchTransfer,
  exportBranchCsv,
  fetchBranchNodes,
  fetchBranchOfficeSnapshot,
  receiveBranchPickup,
  updateBranchPickupStatus,
  type BranchNode,
  type BranchPickup,
  type BranchSnapshot,
} from "@/lib/branchOfficeApi";

const EMPTY_SNAPSHOT: BranchSnapshot = {
  branch: null,
  pickups: [],
  notifications: [],
  cargoEvents: [],
  transfers: [],
  metrics: {
    assignedPickups: 0,
    received: 0,
    outboundReady: 0,
    exceptions: 0,
    unreadNotifications: 0,
    codExposure: 0,
  },
  source: "",
  warnings: [],
};

type Tab = "registry" | "receiving" | "transfer" | "notifications";

function clean(value: any, fallback = "-") {
  const out = String(value ?? "").trim();
  return out || fallback;
}

function money(value: any) {
  return `${Number(value || 0).toLocaleString()} MMK`;
}

function dateText(value?: string | null) {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

function statusClass(value: any) {
  const status = String(value || "").toLowerCase();
  if (status.includes("received") || status.includes("ready") || status.includes("completed")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status.includes("exception") || status.includes("failed")) return "bg-red-50 text-red-700 border-red-200";
  if (status.includes("transfer") || status.includes("handover")) return "bg-indigo-50 text-indigo-700 border-indigo-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}

function asArray<T = any>(value: any): T[] {
  return Array.isArray(value) ? value : [];
}

function normalizeSnapshot(data: Partial<BranchSnapshot> | null | undefined): BranchSnapshot {
  return {
    ...EMPTY_SNAPSHOT,
    ...(data || {}),
    pickups: asArray<BranchPickup>(data?.pickups),
    notifications: asArray(data?.notifications),
    cargoEvents: asArray(data?.cargoEvents),
    transfers: asArray(data?.transfers),
    metrics: {
      ...EMPTY_SNAPSHOT.metrics,
      ...(data?.metrics || {}),
    },
    warnings: asArray<string>(data?.warnings),
  };
}

export default function BranchOfficePage() {
  const [branches, setBranches] = useState<BranchNode[]>([]);
  const [branchCode, setBranchCode] = useState("MDY");
  const [snapshot, setSnapshot] = useState<BranchSnapshot>(EMPTY_SNAPSHOT);
  const [tab, setTab] = useState<Tab>("registry");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [selectedPickupIds, setSelectedPickupIds] = useState<string[]>([]);
  const [receivePickupId, setReceivePickupId] = useState("");
  const [condition, setCondition] = useState("good");
  const [shelfBin, setShelfBin] = useState("");
  const [notes, setNotes] = useState("");
  const [toBranchCode, setToBranchCode] = useState("NPT");
  const [vehicleCode, setVehicleCode] = useState("");
  const [bagCode, setBagCode] = useState("");
  const [sealCode, setSealCode] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadBranches() {
    const result = (await fetchBranchNodes()) || { branches: [], source: "unavailable", warnings: [] };
    const safeBranches = asArray<BranchNode>(result.branches);
    setBranches(safeBranches);

    if (!safeBranches.some((branch) => branch.branch_code === branchCode)) {
      setBranchCode(safeBranches[0]?.branch_code || "MDY");
    }

    return {
      ...result,
      branches: safeBranches,
      warnings: asArray<string>(result.warnings),
    };
  }

  async function load(code = branchCode) {
    setLoading(true);
    setMessage("");

    try {
      const branchResult = await loadBranches();
      const branchList = asArray<BranchNode>(branchResult?.branches);
      const targetCode = code || branchList[0]?.branch_code || "MDY";
      const data = await fetchBranchOfficeSnapshot(targetCode);
      setSnapshot(normalizeSnapshot(data));
    } catch (error: any) {
      setMessage(error?.message || "Unable to load Branch Office.");
      setSnapshot(EMPTY_SNAPSHOT);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(branchCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchCode]);

  const branchOptions = asArray<BranchNode>(branches);
  const pickups = asArray<BranchPickup>(snapshot.pickups);
  const notifications = asArray(snapshot.notifications);
  const cargoEvents = asArray(snapshot.cargoEvents);
  const transfers = asArray(snapshot.transfers);
  const warnings = asArray<string>(snapshot.warnings);
  const metrics = snapshot.metrics || EMPTY_SNAPSHOT.metrics;

  const filteredPickups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pickups;
    return pickups.filter((row) => Object.values(row || {}).join(" ").toLowerCase().includes(q));
  }, [pickups, search]);

  function togglePickup(id: string) {
    setSelectedPickupIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  async function submitReceive() {
    if (!receivePickupId.trim()) {
      setMessage("Enter or select a Pickup ID first.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      await receiveBranchPickup({
        branchCode,
        pickupId: receivePickupId.trim(),
        condition,
        shelfBin,
        notes,
      });

      setMessage(`${receivePickupId} marked as branch received.`);
      setReceivePickupId("");
      setShelfBin("");
      setNotes("");
      await load(branchCode);
    } catch (error: any) {
      setMessage(error?.message || "Unable to receive pickup.");
    } finally {
      setSaving(false);
    }
  }

  async function markStatus(pickup: BranchPickup, status: string) {
    setSaving(true);
    setMessage("");

    try {
      await updateBranchPickupStatus({
        branchCode,
        pickupId: pickup.pickup_id,
        status,
        notes,
      });

      setMessage(`${pickup.pickup_id} updated to ${status}.`);
      await load(branchCode);
    } catch (error: any) {
      setMessage(error?.message || "Unable to update pickup status.");
    } finally {
      setSaving(false);
    }
  }

  async function submitTransfer() {
    if (!selectedPickupIds.length) {
      setMessage("Select at least one pickup for branch transfer.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      await createBranchTransfer({
        fromBranchCode: branchCode,
        toBranchCode,
        pickupIds: selectedPickupIds,
        vehicleCode,
        bagCode,
        sealCode,
        notes,
      });

      setMessage(`Transfer prepared for ${selectedPickupIds.length} pickup(s).`);
      setSelectedPickupIds([]);
      setVehicleCode("");
      setBagCode("");
      setSealCode("");
      setNotes("");
      await load(branchCode);
    } catch (error: any) {
      setMessage(error?.message || "Unable to create transfer.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-black uppercase tracking-wider text-indigo-700">
              <Building2 className="h-4 w-4" />
              Branch Office
            </div>
            <h1 className="mt-3 text-3xl font-black text-slate-950 sm:text-5xl">Branch Office</h1>
            <p className="mt-2 max-w-4xl text-sm font-semibold text-slate-500">
              MDY/NPT branch registry, notifications, receiving, transfers, and branch cargo event tracking from backend tables only.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={branchCode}
              onChange={(event) => setBranchCode(event.target.value)}
              className="h-12 min-w-[220px] rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-700"
            >
              {branchOptions.map((branch) => (
                <option key={branch.branch_code} value={branch.branch_code}>
                  {branch.branch_name} ({branch.branch_code})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => load(branchCode)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-3 text-sm font-black text-white disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Refresh
            </button>
          </div>
        </header>

        {message ? (
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-black text-blue-800">
            {message}
          </div>
        ) : null}

        {warnings.length > 0 ? (
          <details className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">
            <summary className="cursor-pointer font-black">Backend warnings ({warnings.length})</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {warnings.slice(0, 10).map((warning, index) => (
                <li key={`${warning}-${index}`}>{warning}</li>
              ))}
            </ul>
          </details>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <Metric icon={Inbox} label="Assigned Pickups" value={metrics.assignedPickups ?? 0} />
          <Metric icon={PackageCheck} label="Received" value={metrics.received ?? 0} />
          <Metric icon={Send} label="Outbound Ready" value={metrics.outboundReady ?? 0} />
          <Metric icon={AlertTriangle} label="Exceptions" value={metrics.exceptions ?? 0} danger />
          <Metric icon={Bell} label="Unread Alerts" value={metrics.unreadNotifications ?? 0} />
          <Metric icon={Truck} label="COD Exposure" value={money(metrics.codExposure ?? 0)} />
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-semibold outline-none focus:border-indigo-500"
                placeholder="Search pickup, merchant, township, rider, branch..."
              />
            </label>

            <button
              type="button"
              onClick={() => exportBranchCsv(filteredPickups, branchCode)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>

            <div className="rounded-2xl bg-slate-100 px-5 py-3 text-center text-sm font-black text-slate-600">
              {filteredPickups.length} row(s)
            </div>
          </div>
        </section>

        <nav className="grid gap-2 rounded-[28px] bg-slate-100 p-2 sm:grid-cols-4">
          {[
            ["registry", "Operational Registry"],
            ["receiving", "Receiving"],
            ["transfer", "Branch Transfer"],
            ["notifications", "Notifications"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as Tab)}
              className={`rounded-2xl px-4 py-3 text-sm font-black ${
                tab === id ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:bg-white/60"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {loading ? (
          <div className="rounded-[32px] border bg-white p-12 text-center text-slate-500">
            <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-indigo-700" />
            Loading branch office backend snapshot...
          </div>
        ) : null}

        {!loading && tab === "registry" ? (
          <RegistryTable rows={filteredPickups} selectedPickupIds={selectedPickupIds} togglePickup={togglePickup} saving={saving} markStatus={markStatus} />
        ) : null}

        {!loading && tab === "receiving" ? (
          <section className="grid gap-6 xl:grid-cols-[420px_1fr]">
            <div className="rounded-[32px] border bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Receive / Scan Pickup</h2>
              <p className="mt-1 text-sm font-semibold text-slate-500">
                Scan or enter a pickup ID after branch handover.
              </p>

              <div className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Pickup ID</span>
                  <input
                    value={receivePickupId}
                    onChange={(event) => setReceivePickupId(event.target.value)}
                    className="h-12 w-full rounded-2xl border px-4 font-mono text-sm font-black"
                    placeholder="P0519-..."
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Condition</span>
                  <select value={condition} onChange={(event) => setCondition(event.target.value)} className="h-12 w-full rounded-2xl border px-4 text-sm font-bold">
                    <option value="good">Good</option>
                    <option value="damaged">Damaged</option>
                    <option value="mismatch">Mismatch</option>
                    <option value="missing">Missing</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Shelf / Bin</span>
                  <input value={shelfBin} onChange={(event) => setShelfBin(event.target.value)} className="h-12 w-full rounded-2xl border px-4 text-sm font-bold" />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Remarks</span>
                  <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-[120px] w-full rounded-2xl border p-4 text-sm font-semibold" />
                </label>

                <button type="button" onClick={submitReceive} disabled={saving} className="w-full rounded-2xl bg-emerald-600 px-5 py-3 font-black text-white disabled:opacity-50">
                  {saving ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 inline h-4 w-4" />}
                  Save Branch Receiving
                </button>
              </div>
            </div>

            <RegistryTable rows={filteredPickups} selectedPickupIds={selectedPickupIds} togglePickup={togglePickup} saving={saving} markStatus={markStatus} compact />
          </section>
        ) : null}

        {!loading && tab === "transfer" ? (
          <section className="grid gap-6 xl:grid-cols-[420px_1fr]">
            <div className="rounded-[32px] border bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Prepare Branch Transfer</h2>
              <p className="mt-1 text-sm font-semibold text-slate-500">
                Select pickup rows from registry and create branch transfer.
              </p>

              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-indigo-50 p-4 text-sm font-black text-indigo-700">
                  Selected: {selectedPickupIds.length}
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">To Branch</span>
                  <select value={toBranchCode} onChange={(event) => setToBranchCode(event.target.value)} className="h-12 w-full rounded-2xl border px-4 text-sm font-bold">
                    {branchOptions
                      .filter((branch) => branch.branch_code !== branchCode)
                      .map((branch) => (
                        <option key={branch.branch_code} value={branch.branch_code}>
                          {branch.branch_name} ({branch.branch_code})
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Vehicle Code</span>
                  <input value={vehicleCode} onChange={(event) => setVehicleCode(event.target.value)} className="h-12 w-full rounded-2xl border px-4 text-sm font-bold" />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Bag Code</span>
                    <input value={bagCode} onChange={(event) => setBagCode(event.target.value)} className="h-12 w-full rounded-2xl border px-4 text-sm font-bold" />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Seal Code</span>
                    <input value={sealCode} onChange={(event) => setSealCode(event.target.value)} className="h-12 w-full rounded-2xl border px-4 text-sm font-bold" />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-black uppercase text-slate-500">Notes</span>
                  <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-[100px] w-full rounded-2xl border p-4 text-sm font-semibold" />
                </label>

                <button type="button" onClick={submitTransfer} disabled={saving || !selectedPickupIds.length} className="w-full rounded-2xl bg-indigo-700 px-5 py-3 font-black text-white disabled:opacity-50">
                  {saving ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : <Truck className="mr-2 inline h-4 w-4" />}
                  Create Transfer
                </button>
              </div>
            </div>

            <div className="space-y-5">
              <RegistryTable rows={filteredPickups} selectedPickupIds={selectedPickupIds} togglePickup={togglePickup} saving={saving} markStatus={markStatus} compact />
              <div className="rounded-[32px] border bg-white p-6 shadow-sm">
                <h2 className="text-xl font-black text-slate-950">Recent Transfers</h2>
                <div className="mt-4 space-y-3">
                  {transfers.length === 0 ? (
                    <Empty text="No branch transfers found." />
                  ) : (
                    transfers.map((row) => (
                      <div key={row.id || row.transfer_number} className="rounded-2xl border p-4">
                        <div className="font-mono text-sm font-black text-indigo-700">{clean(row.transfer_number || row.transfer_id)}</div>
                        <div className="mt-1 text-sm font-bold text-slate-600">
                          {clean(row.from_branch_code)} → {clean(row.to_branch_code)} · {row.pickup_count || 0} pickup(s)
                        </div>
                        <div className="mt-1 text-xs font-bold text-slate-400">{clean(row.status)} · {dateText(row.created_at)}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {!loading && tab === "notifications" ? (
          <section className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-[32px] border bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Branch Notifications</h2>
              <div className="mt-4 space-y-3">
                {notifications.length === 0 ? (
                  <Empty text="No branch notifications found." />
                ) : (
                  notifications.map((row) => (
                    <div key={row.id} className="rounded-2xl border p-4">
                      <div className="font-black text-slate-950">{clean(row.title)}</div>
                      <div className="mt-1 text-sm font-semibold text-slate-500">{clean(row.body)}</div>
                      <div className="mt-2 text-xs font-bold text-slate-400">{clean(row.pickup_id)} · {dateText(row.created_at)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-[32px] border bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">Cargo Events</h2>
              <div className="mt-4 space-y-3">
                {cargoEvents.length === 0 ? (
                  <Empty text="No branch cargo events found." />
                ) : (
                  cargoEvents.map((row, index) => (
                    <div key={row.id || index} className="rounded-2xl border p-4">
                      <div className="font-mono text-sm font-black text-indigo-700">{clean(row.pickup_id)}</div>
                      <div className="mt-1 font-black text-slate-950">{clean(row.event_type)}</div>
                      <div className="text-sm font-semibold text-slate-500">{clean(row.status)} · {clean(row.notes)}</div>
                      <div className="mt-2 text-xs font-bold text-slate-400">{dateText(row.created_at)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function Metric({ icon: Icon, label, value, danger }: { icon: any; label: string; value: any; danger?: boolean }) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black text-slate-500">{label}</p>
          <p className={`mt-2 text-3xl font-black ${danger ? "text-red-600" : "text-slate-950"}`}>{value}</p>
        </div>
        <Icon className={`h-7 w-7 ${danger ? "text-red-300" : "text-indigo-200"}`} />
      </div>
    </div>
  );
}

function RegistryTable({
  rows,
  selectedPickupIds,
  togglePickup,
  saving,
  markStatus,
  compact,
}: {
  rows: BranchPickup[];
  selectedPickupIds: string[];
  togglePickup: (id: string) => void;
  saving: boolean;
  markStatus: (row: BranchPickup, status: string) => void;
  compact?: boolean;
}) {
  const safeRows = Array.isArray(rows) ? rows : [];

  return (
    <section className="overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b bg-slate-50 px-5 py-4">
        <h2 className="text-lg font-black text-slate-950">{compact ? "Pickup Rows" : "Operational Registry"}</h2>
        <span className="text-xs font-black text-slate-500">{safeRows.length} backend row(s)</span>
      </div>

      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full min-w-[1180px] text-left text-sm">
          <thead className="bg-white text-xs font-black uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Select</th>
              <th className="px-4 py-3">Pickup ID</th>
              <th className="px-4 py-3">Merchant</th>
              <th className="px-4 py-3">Address</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Parcels</th>
              <th className="px-4 py-3 text-right">COD</th>
              <th className="px-4 py-3">Fleet</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {safeRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-14 text-center text-sm font-black text-slate-400">
                  No branch pickup rows found from backend.
                </td>
              </tr>
            ) : (
              safeRows.map((row) => (
                <tr key={row.pickup_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <input type="checkbox" checked={selectedPickupIds.includes(row.pickup_id)} onChange={() => togglePickup(row.pickup_id)} />
                  </td>
                  <td className="px-4 py-3 font-mono font-black text-indigo-700">{row.pickup_id}</td>
                  <td className="px-4 py-3">
                    <div className="font-black text-slate-950">{clean(row.merchant_name || row.sender_name)}</div>
                    <div className="text-xs font-semibold text-slate-400">{clean(row.sender_phone, "")}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="max-w-[260px] truncate font-semibold text-slate-600">{clean(row.pickup_address)}</div>
                    <div className="text-xs font-bold text-slate-400">{clean(row.township)} · {clean(row.city_region, "")}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-1 text-[11px] font-black ${statusClass(row.status || row.warehouse_status)}`}>
                      {clean(row.warehouse_status || row.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-black">{row.parcel_count || 0}</td>
                  <td className="px-4 py-3 text-right font-mono font-black">{money(row.cod_amount)}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-500">
                    <div>R: {clean(row.rider_id)}</div>
                    <div>D: {clean(row.driver_id)}</div>
                    <div>V: {clean(row.vehicle_code)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button type="button" disabled={saving} onClick={() => markStatus(row, "branch_received")} className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 disabled:opacity-50">
                        Receive
                      </button>
                      <button type="button" disabled={saving} onClick={() => markStatus(row, "handover_ready")} className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700 disabled:opacity-50">
                        Ready
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 p-3 xl:hidden">
        {safeRows.length === 0 ? (
          <Empty text="No branch pickup rows found from backend." />
        ) : (
          safeRows.map((row) => (
            <div key={row.pickup_id} className="rounded-2xl border p-4">
              <div className="flex items-start gap-3">
                <input type="checkbox" checked={selectedPickupIds.includes(row.pickup_id)} onChange={() => togglePickup(row.pickup_id)} className="mt-1" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm font-black text-indigo-700">{row.pickup_id}</div>
                  <div className="mt-1 font-black text-slate-950">{clean(row.merchant_name || row.sender_name)}</div>
                  <div className="mt-1 text-sm font-semibold text-slate-500">{clean(row.pickup_address || row.township)}</div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-black">
                    <span className={`rounded-full border px-2 py-1 ${statusClass(row.status || row.warehouse_status)}`}>{clean(row.warehouse_status || row.status)}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{row.parcel_count || 0} parcels</span>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{money(row.cod_amount)}</span>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button type="button" disabled={saving} onClick={() => markStatus(row, "branch_received")} className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">
                      Receive
                    </button>
                    <button type="button" disabled={saving} onClick={() => markStatus(row, "handover_ready")} className="flex-1 rounded-xl bg-indigo-700 px-3 py-2 text-xs font-black text-white disabled:opacity-50">
                      Ready
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex min-h-[160px] items-center justify-center rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm font-black text-slate-400">
      {text}
    </div>
  );
}
