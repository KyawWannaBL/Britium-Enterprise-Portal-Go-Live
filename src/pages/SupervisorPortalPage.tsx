// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Languages,
  Loader2,
  Map,
  Navigation,
  PackageCheck,
  PackageSearch,
  Plane,
  RefreshCw,
  Route,
  Send,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  assignSupervisorJob,
  dispatchSupervisorWayplan,
  displayPerson,
  fetchSupervisorWorkflowSnapshot,
  filterWorkforce,
  generateSupervisorWayplan,
  type PickupRequest,
  type SupervisorSnapshot,
  type WayplanRow,
} from "@/lib/supervisorWorkflowApi";

type Tab = "pickup" | "wayplan" | "fleet" | "tracking";

const emptySnapshot: SupervisorSnapshot = {
  pickups: [],
  workforce: [],
  assignments: [],
  wayplans: [],
  cargoEvents: [],
  source: "",
  warnings: [],
  metrics: {
    pendingWayplan: 0,
    activeRows: 0,
    exceptions: 0,
    fleetReady: 0,
  },
};

function clean(value: any, fallback = "-") {
  const text = String(value ?? "").trim();
  return text || fallback;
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

export default function SupervisorPortalPage() {
  const [tab, setTab] = useState<Tab>("pickup");
  const [snapshot, setSnapshot] = useState<SupervisorSnapshot>(emptySnapshot);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedPickupId, setSelectedPickupId] = useState("");
  const [selectedPickupIds, setSelectedPickupIds] = useState<string[]>([]);
  const [selectedWayplanId, setSelectedWayplanId] = useState("");
  const [riderId, setRiderId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [helperId, setHelperId] = useState("");
  const [vehicleCode, setVehicleCode] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const riders = useMemo(() => filterWorkforce(snapshot.workforce, "rider"), [snapshot.workforce]);
  const drivers = useMemo(() => filterWorkforce(snapshot.workforce, "driver"), [snapshot.workforce]);
  const helpers = useMemo(() => filterWorkforce(snapshot.workforce, "helper"), [snapshot.workforce]);

  const selectedPickup = useMemo(
    () => snapshot.pickups.find((pickup) => pickup.pickup_id === selectedPickupId) || null,
    [snapshot.pickups, selectedPickupId],
  );

  const selectedWayplan = useMemo(
    () => snapshot.wayplans.find((wayplan) => wayplan.wayplan_id === selectedWayplanId) || null,
    [snapshot.wayplans, selectedWayplanId],
  );

  async function load() {
    setLoading(true);
    setMessage("");
    try {
      const data = await fetchSupervisorWorkflowSnapshot();
      setSnapshot(data);

      if (!selectedPickupId && data.pickups[0]) setSelectedPickupId(data.pickups[0].pickup_id);
      if (!selectedWayplanId && data.wayplans[0]) setSelectedWayplanId(data.wayplans[0].wayplan_id);
    } catch (error: any) {
      setMessage(error?.message || "Unable to load supervisor workflow.");
      setSnapshot(emptySnapshot);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function togglePickup(id: string) {
    setSelectedPickupIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function resetAssignmentForm() {
    setRiderId("");
    setDriverId("");
    setHelperId("");
    setVehicleCode("");
    setNotes("");
  }

  async function submitAssignment(jobType: "order_picking" | "delivery" | "both") {
    if (!selectedPickupId) {
      setMessage("Select a pickup request first.");
      return;
    }

    if (!riderId && !driverId && !helperId) {
      setMessage("Select at least one rider, driver, or helper.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      await assignSupervisorJob({
        pickupId: selectedPickupId,
        jobType,
        riderId,
        driverId,
        helperId,
        vehicleCode,
        notes,
      });
      setMessage(`${jobType.replace("_", " ")} assignment saved and synchronized.`);
      resetAssignmentForm();
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Unable to assign job.");
    } finally {
      setSaving(false);
    }
  }

  async function runWayplanEngine() {
    if (!selectedPickupIds.length) {
      setMessage("Select one or more assigned pickups first.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const result: any = await generateSupervisorWayplan({
        pickupIds: selectedPickupIds,
        notes,
      });

      setMessage(`Wayplan generated for ${selectedPickupIds.length} pickup(s).`);
      setSelectedPickupIds([]);
      setNotes("");
      await load();

      const newWayplanId = result?.wayplan_id || result?.data?.wayplan_id;
      if (newWayplanId) setSelectedWayplanId(newWayplanId);
    } catch (error: any) {
      setMessage(error?.message || "Unable to generate wayplan.");
    } finally {
      setSaving(false);
    }
  }

  async function dispatchWayplan() {
    if (!selectedWayplanId) {
      setMessage("Select a wayplan first.");
      return;
    }

    if (!riderId && !driverId && !helperId) {
      setMessage("Select at least one rider, driver, or helper for dispatch.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      await dispatchSupervisorWayplan({
        wayplanId: selectedWayplanId,
        riderId,
        driverId,
        helperId,
        vehicleCode,
        notes,
      });

      setMessage(`${selectedWayplanId} dispatched and synchronized to delivery jobs.`);
      resetAssignmentForm();
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Unable to dispatch wayplan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-[340px] shrink-0 bg-[#0f172a] text-white lg:block">
          <div className="border-b border-white/10 p-9">
            <div className="flex items-center gap-5">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-orange-600 shadow-xl shadow-orange-600/30">
                <ShieldCheck className="h-8 w-8" />
              </div>
              <div>
                <div className="text-2xl font-black">SUPERVISOR</div>
                <div className="mt-1 text-xs font-black uppercase tracking-[0.24em] text-orange-400">
                  Command Center
                </div>
              </div>
            </div>
          </div>

          <nav className="space-y-3 p-8">
            <SideButton active={tab === "pickup"} icon={PackageSearch} label="Pickup Assignment" onClick={() => setTab("pickup")} />
            <SideButton active={tab === "wayplan"} icon={Map} label="Wayplan Studio" onClick={() => setTab("wayplan")} />
            <SideButton active={tab === "fleet"} icon={Truck} label="Fleet Dispatch" onClick={() => setTab("fleet")} />
            <SideButton active={tab === "tracking"} icon={Navigation} label="Live Tracking" onClick={() => setTab("tracking")} />
          </nav>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="border-b bg-white px-5 py-4 lg:px-10">
            <div className="flex items-center justify-between">
              <div className="font-black text-slate-950">Supervisor Portal</div>
              <div className="text-sm font-bold text-slate-500">Backend source: {snapshot.source || "not loaded"}</div>
            </div>
          </header>

          <div className="mx-auto max-w-7xl space-y-8 p-5 lg:p-12">
            <section className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
              <div>
                <h1 className="text-4xl font-black uppercase leading-tight tracking-tight text-slate-950 lg:text-6xl">
                  Supervisor Command Center
                </h1>
                <p className="mt-3 max-w-3xl text-sm font-black uppercase tracking-[0.22em] text-slate-500">
                  Fleet assignment • Route optimization • Real-time monitoring
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="rounded-2xl border bg-indigo-50 px-5 py-3 text-sm font-black text-indigo-700"
                >
                  <Languages className="mr-2 inline h-4 w-4" />
                  မြန်မာဘာသာ
                </button>
                <button
                  type="button"
                  className="rounded-2xl border bg-white px-5 py-3 text-sm font-black uppercase tracking-widest text-slate-950"
                >
                  Reports
                </button>
                <button
                  type="button"
                  onClick={load}
                  disabled={loading}
                  className="rounded-2xl bg-[#0f172a] px-6 py-3 text-sm font-black uppercase tracking-widest text-white disabled:opacity-60"
                >
                  {loading ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 inline h-4 w-4" />}
                  Sync Database
                </button>
              </div>
            </section>

            {message ? (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-black text-blue-800">
                {message}
              </div>
            ) : null}

            {snapshot.warnings?.length ? (
              <details className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">
                <summary className="cursor-pointer font-black">Backend warnings ({snapshot.warnings.length})</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {snapshot.warnings.slice(0, 8).map((warning, index) => (
                    <li key={`${warning}-${index}`}>{warning}</li>
                  ))}
                </ul>
              </details>
            ) : null}

            <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <Kpi icon={Clock} label="Pending Wayplan" value={snapshot.metrics.pendingWayplan} tone="indigo" />
              <Kpi icon={Plane} label="Active Rows" value={snapshot.metrics.activeRows} tone="orange" />
              <Kpi icon={AlertCircle} label="Exceptions" value={snapshot.metrics.exceptions} tone="red" />
              <Kpi icon={Truck} label="Fleet Ready" value={snapshot.metrics.fleetReady} tone="emerald" />
            </section>

            <MobileTabs active={tab} onChange={setTab} />

            {loading ? (
              <div className="rounded-[36px] border bg-white p-14 text-center text-slate-500 shadow-sm">
                <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-slate-900" />
                Loading backend supervisor workflow...
              </div>
            ) : null}

            {!loading && tab === "pickup" ? (
              <PickupAssignment
                snapshot={snapshot}
                selectedPickupId={selectedPickupId}
                setSelectedPickupId={setSelectedPickupId}
                selectedPickup={selectedPickup}
                riders={riders}
                drivers={drivers}
                helpers={helpers}
                riderId={riderId}
                setRiderId={setRiderId}
                driverId={driverId}
                setDriverId={setDriverId}
                helperId={helperId}
                setHelperId={setHelperId}
                vehicleCode={vehicleCode}
                setVehicleCode={setVehicleCode}
                notes={notes}
                setNotes={setNotes}
                saving={saving}
                onAssign={submitAssignment}
              />
            ) : null}

            {!loading && tab === "wayplan" ? (
              <WayplanStudio
                snapshot={snapshot}
                selectedPickupIds={selectedPickupIds}
                togglePickup={togglePickup}
                notes={notes}
                setNotes={setNotes}
                saving={saving}
                onGenerate={runWayplanEngine}
              />
            ) : null}

            {!loading && tab === "fleet" ? (
              <FleetDispatch
                snapshot={snapshot}
                selectedWayplanId={selectedWayplanId}
                setSelectedWayplanId={setSelectedWayplanId}
                selectedWayplan={selectedWayplan}
                riders={riders}
                drivers={drivers}
                helpers={helpers}
                riderId={riderId}
                setRiderId={setRiderId}
                driverId={driverId}
                setDriverId={setDriverId}
                helperId={helperId}
                setHelperId={setHelperId}
                vehicleCode={vehicleCode}
                setVehicleCode={setVehicleCode}
                notes={notes}
                setNotes={setNotes}
                saving={saving}
                onDispatch={dispatchWayplan}
              />
            ) : null}

            {!loading && tab === "tracking" ? (
              <LiveTracking snapshot={snapshot} />
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function SideButton({ active, icon: Icon, label, onClick }: any) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-2xl px-5 py-4 text-left font-black transition ${
        active ? "bg-white/15 text-white" : "text-slate-500 hover:bg-white/10 hover:text-white"
      }`}
    >
      <Icon className={`h-6 w-6 ${active ? "text-orange-400" : "text-slate-500"}`} />
      {label}
    </button>
  );
}

function Kpi({ icon: Icon, label, value, tone }: any) {
  const styles: any = {
    indigo: "bg-indigo-50 text-indigo-700",
    orange: "bg-orange-50 text-orange-700",
    red: "bg-red-50 text-red-700",
    emerald: "bg-emerald-50 text-emerald-700",
  };

  return (
    <div className={`rounded-[32px] border p-7 shadow-sm ${styles[tone]}`}>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-black uppercase tracking-[0.18em] opacity-60">{label}</div>
          <div className="mt-3 text-4xl font-black">{value}</div>
        </div>
        <Icon className="h-10 w-10 opacity-25" />
      </div>
    </div>
  );
}

function MobileTabs({ active, onChange }: { active: Tab; onChange: (tab: Tab) => void }) {
  const items: Array<[Tab, string]> = [
    ["pickup", "Pickup"],
    ["wayplan", "Wayplan"],
    ["fleet", "Fleet"],
    ["tracking", "Tracking"],
  ];

  return (
    <div className="grid gap-2 rounded-3xl bg-white p-2 shadow-sm lg:hidden">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`rounded-2xl px-4 py-3 text-sm font-black ${active === id ? "bg-slate-900 text-white" : "text-slate-500"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function PickupAssignment(props: any) {
  const {
    snapshot,
    selectedPickupId,
    setSelectedPickupId,
    selectedPickup,
    riders,
    drivers,
    helpers,
    riderId,
    setRiderId,
    driverId,
    setDriverId,
    helperId,
    setHelperId,
    vehicleCode,
    setVehicleCode,
    notes,
    setNotes,
    saving,
    onAssign,
  } = props;

  return (
    <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_460px]">
      <div className="rounded-[36px] border bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-black text-slate-950">Pickup Assignment Queue</h2>
        <p className="mt-1 text-sm font-semibold text-slate-500">
          Assign order picking and delivery resources from backend workforce accounts.
        </p>

        <div className="mt-5 space-y-3">
          {snapshot.pickups.length === 0 ? (
            <Empty text="No pickup requests loaded from backend." />
          ) : (
            snapshot.pickups.map((pickup: PickupRequest) => (
              <button
                key={pickup.pickup_id}
                type="button"
                onClick={() => setSelectedPickupId(pickup.pickup_id)}
                className={`w-full rounded-3xl border p-4 text-left transition ${
                  selectedPickupId === pickup.pickup_id ? "border-orange-300 bg-orange-50" : "bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="font-mono text-sm font-black text-indigo-700">{pickup.pickup_id}</div>
                    <div className="mt-1 text-lg font-black text-slate-950">{clean(pickup.merchant_name || pickup.sender_name)}</div>
                    <div className="text-sm font-semibold text-slate-500">{clean(pickup.pickup_address || pickup.township)}</div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
                    {clean(pickup.status)}
                  </span>
                </div>

                <div className="mt-3 grid gap-2 text-xs font-black text-slate-500 sm:grid-cols-4">
                  <span>Parcels: {pickup.parcel_count || 0}</span>
                  <span>COD: {money(pickup.cod_amount)}</span>
                  <span>Branch: {clean(pickup.branch_code)}</span>
                  <span>Created: {dateText(pickup.created_at)}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <AssignmentPanel
        title="Assign Job"
        selectedLabel={selectedPickup ? selectedPickup.pickup_id : "No pickup selected"}
        riders={riders}
        drivers={drivers}
        helpers={helpers}
        riderId={riderId}
        setRiderId={setRiderId}
        driverId={driverId}
        setDriverId={setDriverId}
        helperId={helperId}
        setHelperId={setHelperId}
        vehicleCode={vehicleCode}
        setVehicleCode={setVehicleCode}
        notes={notes}
        setNotes={setNotes}
        saving={saving}
        footer={
          <div className="grid gap-3">
            <button onClick={() => onAssign("order_picking")} disabled={saving || !selectedPickup} className="rounded-2xl bg-orange-600 px-4 py-3 font-black text-white disabled:opacity-50">
              Assign Order Picking
            </button>
            <button onClick={() => onAssign("delivery")} disabled={saving || !selectedPickup} className="rounded-2xl bg-blue-700 px-4 py-3 font-black text-white disabled:opacity-50">
              Assign Delivery
            </button>
            <button onClick={() => onAssign("both")} disabled={saving || !selectedPickup} className="rounded-2xl bg-slate-950 px-4 py-3 font-black text-white disabled:opacity-50">
              Assign Picking + Delivery
            </button>
          </div>
        }
      />
    </section>
  );
}

function WayplanStudio({ snapshot, selectedPickupIds, togglePickup, notes, setNotes, saving, onGenerate }: any) {
  const assignedPickupIds = new Set(snapshot.assignments.map((job: any) => job.pickup_id));
  const eligible = snapshot.pickups.filter((pickup: PickupRequest) => assignedPickupIds.has(pickup.pickup_id));

  return (
    <section className="rounded-[36px] border bg-white shadow-sm">
      <div className="flex flex-col gap-4 rounded-t-[36px] bg-slate-950 p-8 text-white lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-2xl font-black">Wayplan Engine</h2>
          <p className="mt-1 text-xs font-black uppercase tracking-[0.2em] text-slate-400">
            Assigned pickups only • backend-generated wayplans
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={saving || selectedPickupIds.length === 0}
          className="rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-black uppercase tracking-wider text-white disabled:opacity-50"
        >
          {saving ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : <Route className="mr-2 inline h-4 w-4" />}
          Run Engine
        </button>
      </div>

      <div className="grid gap-6 p-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div>
          <h3 className="text-lg font-black text-slate-950">Eligible Assigned Pickups</h3>
          <div className="mt-4 space-y-3">
            {eligible.length === 0 ? (
              <Empty text="No assigned pickups ready for wayplan generation." />
            ) : (
              eligible.map((pickup: PickupRequest) => (
                <label key={pickup.pickup_id} className="flex cursor-pointer items-start gap-3 rounded-2xl border p-4">
                  <input
                    type="checkbox"
                    checked={selectedPickupIds.includes(pickup.pickup_id)}
                    onChange={() => togglePickup(pickup.pickup_id)}
                    className="mt-1 h-4 w-4"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-sm font-black text-indigo-700">{pickup.pickup_id}</div>
                    <div className="font-black text-slate-950">{clean(pickup.merchant_name || pickup.sender_name)}</div>
                    <div className="text-sm font-semibold text-slate-500">{clean(pickup.pickup_address || pickup.township)}</div>
                  </div>
                </label>
              ))
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-3xl border bg-slate-50 p-5">
            <div className="text-sm font-black text-slate-950">Selected pickups</div>
            <div className="mt-2 text-4xl font-black text-indigo-700">{selectedPickupIds.length}</div>
          </div>

          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="min-h-[120px] w-full rounded-2xl border p-3 text-sm"
            placeholder="Wayplan notes"
          />

          <div className="rounded-3xl border p-5">
            <h3 className="font-black text-slate-950">Generated Wayplans</h3>
            <div className="mt-3 space-y-2">
              {snapshot.wayplans.length === 0 ? (
                <div className="text-sm font-semibold text-slate-500">0 wayplans loaded.</div>
              ) : (
                snapshot.wayplans.map((wayplan: WayplanRow) => (
                  <div key={wayplan.wayplan_id} className="rounded-2xl bg-white p-3 text-sm">
                    <div className="font-mono font-black text-indigo-700">{wayplan.wayplan_id}</div>
                    <div className="mt-1 text-xs font-bold text-slate-500">
                      {clean(wayplan.status)} · {wayplan.stop_count || wayplan.pickup_count || 0} stops
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FleetDispatch(props: any) {
  const {
    snapshot,
    selectedWayplanId,
    setSelectedWayplanId,
    selectedWayplan,
    riders,
    drivers,
    helpers,
    riderId,
    setRiderId,
    driverId,
    setDriverId,
    helperId,
    setHelperId,
    vehicleCode,
    setVehicleCode,
    notes,
    setNotes,
    saving,
    onDispatch,
  } = props;

  return (
    <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_460px]">
      <div className="rounded-[36px] border bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-black text-slate-950">Fleet Dispatch</h2>
        <p className="mt-1 text-sm font-semibold text-slate-500">
          Dispatch generated wayplans to rider, driver, helper and vehicle.
        </p>

        <div className="mt-5 space-y-3">
          {snapshot.wayplans.length === 0 ? (
            <Empty text="No backend wayplans yet. Run Wayplan Engine first." />
          ) : (
            snapshot.wayplans.map((wayplan: WayplanRow) => (
              <button
                key={wayplan.wayplan_id}
                type="button"
                onClick={() => setSelectedWayplanId(wayplan.wayplan_id)}
                className={`w-full rounded-3xl border p-4 text-left ${
                  selectedWayplanId === wayplan.wayplan_id ? "border-emerald-300 bg-emerald-50" : "bg-white hover:bg-slate-50"
                }`}
              >
                <div className="font-mono text-sm font-black text-indigo-700">{wayplan.wayplan_id}</div>
                <div className="mt-2 grid gap-2 text-xs font-black text-slate-500 sm:grid-cols-4">
                  <span>Status: {clean(wayplan.status)}</span>
                  <span>Stops: {wayplan.stop_count || wayplan.pickup_count || 0}</span>
                  <span>Rider: {displayPerson(snapshot.workforce, wayplan.rider_id)}</span>
                  <span>Created: {dateText(wayplan.created_at)}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <AssignmentPanel
        title="Dispatch Wayplan"
        selectedLabel={selectedWayplan ? selectedWayplan.wayplan_id : "No wayplan selected"}
        riders={riders}
        drivers={drivers}
        helpers={helpers}
        riderId={riderId}
        setRiderId={setRiderId}
        driverId={driverId}
        setDriverId={setDriverId}
        helperId={helperId}
        setHelperId={setHelperId}
        vehicleCode={vehicleCode}
        setVehicleCode={setVehicleCode}
        notes={notes}
        setNotes={setNotes}
        saving={saving}
        footer={
          <button onClick={onDispatch} disabled={saving || !selectedWayplan} className="w-full rounded-2xl bg-emerald-600 px-4 py-3 font-black text-white disabled:opacity-50">
            {saving ? <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> : <Send className="mr-2 inline h-4 w-4" />}
            Dispatch to Mobile Jobs
          </button>
        }
      />
    </section>
  );
}

function LiveTracking({ snapshot }: { snapshot: SupervisorSnapshot }) {
  return (
    <section className="rounded-[36px] border bg-white p-6 shadow-sm">
      <h2 className="text-2xl font-black text-slate-950">Live Tracking</h2>
      <p className="mt-1 text-sm font-semibold text-slate-500">
        Cargo events created by pickup assignment, wayplan generation, dispatch, rider app and warehouse process.
      </p>

      <div className="mt-5 overflow-hidden rounded-3xl border">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Pickup</th>
              <th className="px-4 py-3">Wayplan</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {snapshot.cargoEvents.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center font-bold text-slate-400">
                  Live tracking monitor will show active processes from backend.
                </td>
              </tr>
            ) : (
              snapshot.cargoEvents.map((event: any, index: number) => (
                <tr key={event.id || index}>
                  <td className="px-4 py-3">{dateText(event.created_at)}</td>
                  <td className="px-4 py-3 font-mono font-bold text-indigo-700">{clean(event.pickup_id)}</td>
                  <td className="px-4 py-3 font-mono">{clean(event.wayplan_id)}</td>
                  <td className="px-4 py-3 font-black">{clean(event.event_type)}</td>
                  <td className="px-4 py-3">{clean(event.status)}</td>
                  <td className="px-4 py-3">{clean(event.actor_role)} {clean(event.actor_id, "")}</td>
                  <td className="px-4 py-3">{clean(event.notes)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AssignmentPanel(props: any) {
  const {
    title,
    selectedLabel,
    riders,
    drivers,
    helpers,
    riderId,
    setRiderId,
    driverId,
    setDriverId,
    helperId,
    setHelperId,
    vehicleCode,
    setVehicleCode,
    notes,
    setNotes,
    footer,
  } = props;

  return (
    <aside className="rounded-[36px] border bg-white p-6 shadow-sm">
      <h2 className="text-xl font-black text-slate-950">{title}</h2>
      <p className="mt-1 font-mono text-sm font-black text-indigo-700">{selectedLabel}</p>

      <div className="mt-5 space-y-4">
        <SelectField label="Rider" value={riderId} onChange={setRiderId} options={riders} />
        <SelectField label="Driver" value={driverId} onChange={setDriverId} options={drivers} />
        <SelectField label="Helper" value={helperId} onChange={setHelperId} options={helpers} />

        <label className="block">
          <span className="mb-1.5 block text-xs font-black uppercase tracking-wide text-slate-500">Vehicle / Fleet Code</span>
          <input
            value={vehicleCode}
            onChange={(event) => setVehicleCode(event.target.value)}
            className="h-12 w-full rounded-2xl border px-3 text-sm font-bold"
            placeholder="YGN-1234"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-black uppercase tracking-wide text-slate-500">Supervisor Note</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="min-h-[120px] w-full rounded-2xl border p-3 text-sm"
            placeholder="Instruction for rider/driver/helper/warehouse"
          />
        </label>

        {footer}
      </div>
    </aside>
  );
}

function SelectField({ label, value, onChange, options }: any) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-2xl border bg-white px-3 text-sm font-bold"
      >
        <option value="">Select {label.toLowerCase()}...</option>
        {options.map((person: any) => (
          <option key={person.id} value={person.id}>
            {person.full_name} {person.workforce_code ? `— ${person.workforce_code}` : ""} {person.branch_code ? `(${person.branch_code})` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex min-h-[180px] items-center justify-center rounded-3xl border border-dashed p-6 text-center text-lg font-black text-slate-500">
      {text}
    </div>
  );
}
