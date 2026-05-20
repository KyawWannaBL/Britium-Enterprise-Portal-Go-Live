// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, BadgeCheck, Banknote, Box, ChartColumn, CheckCircle, Filter, Layers, Loader2, Lock,
  MapPinned, OctagonAlert, PackagePlus, PackageSearch, Printer, RefreshCw, Route, Save, Scan, ScanBarcode, Send,
  Settings, Sheet, Store, Truck, Undo2, Users, Wallet, X, Zap,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  canDeliveryHub, explainPermission, getDeliveryHubPermissions, normalizeDeliveryHubRole, type DeliveryHubResource,
} from "@/lib/deliveryHubAuthority";
import {
  confirmMerchantPayment, createPickupTask, deleteHubWaybill, dispatchRoute, exportRowsToCsv, fetchDeliveryHubSnapshot,
  normalizeWaybill, saveDeliveryHubMerchant, saveDeliveryHubRider, saveHubEntry, saveTownshipPricing, updateHubWaybill,
} from "@/lib/deliveryHubApi";

type DrawerKey = "" | "pickup" | "hub" | "dispatch" | "merchant" | "riders" | "townships" | "printer" | "report" | "finance" | "filters" | "shipment";
type WayView = "all" | "pickup" | "pending" | "deliver" | "successful" | "failed" | "return";

const wayTabs: Array<[WayView, string, any, DeliveryHubResource]> = [
  ["all", "All Ways", Activity, "all_ways"],
  ["pickup", "Pickup Way", PackagePlus, "pickup_way"],
  ["pending", "Pending Item", PackageSearch, "pending_item"],
  ["deliver", "Deliver Way", Truck, "deliver_way"],
  ["successful", "Successful Way", BadgeCheck, "successful_way"],
  ["failed", "Failed Way", OctagonAlert, "failed_way"],
  ["return", "Return Way", Undo2, "return_way"],
];

function clean(value: any, fallback = "") {
  const text = String(value ?? "").trim();
  if (!text || text === "null" || text === "undefined" || text === "-") return fallback;
  return text;
}
function num(value: any) {
  const parsed = Number(String(value ?? 0).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}
function kpi(value: any) {
  return Number(value || 0).toLocaleString();
}
function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function DeliveryHighDensityHubPage() {
  const { profile, user } = useAuth() as any;
  const role = normalizeDeliveryHubRole(profile?.role || profile?.app_role || profile?.employee_role || user?.user_metadata?.role);
  const permissions = getDeliveryHubPermissions(role);

  const [snapshot, setSnapshot] = useState<any>({ waybills: [], pickups: [], merchants: [], riders: [], drivers: [], helpers: [], townships: [], routes: [], financeRows: [], warnings: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState<DrawerKey>("");
  const [wayView, setWayView] = useState<WayView>("all");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentRow, setCurrentRow] = useState<any>(null);
  const [filters, setFilters] = useState({ search: "", status: "all", merchant: "all", assigned: "" });

  const [merchantForm, setMerchantForm] = useState<any>({ business_name: "", phone_primary: "", pickup_township: "", pickup_address: "", payout_method: "KBZ Pay (KPay)", account_ref: "", account_holder_name: "", billing_rules: { standard_zone_pricing: true, weight_surcharge_enabled: true, base_limit_kg: 5, surcharge_per_kg: 500, insurance_enabled: true } });
  const [pickupForm, setPickupForm] = useState<any>({ merchant_code: "", merchant_name: "", pickup_address: "", pickup_township: "", estimated_parcels: "", vehicle_type: "Motorbike", assigned_rider_code: "", notes: "" });
  const [hubForm, setHubForm] = useState<any>({ pickup_id: "", deliver_way_id: "", merchant_name: "", collection_date: todayIso(), delivery_date: todayIso(), receiver_name: "", receiver_phone: "", township: "", delivery_address: "", item_price: 0, merchant_charge: 0, weight_kg: 1, surcharge: 0, final_cod: 0, assigned_primary: "", assigned_secondary: "", remarks: "", status: "hub_processing" });
  const [dispatchForm, setDispatchForm] = useState<any>({ assigned_rider_code: "", assigned_driver_code: "", assigned_helper_code: "", vehicle_plate: "", scan: "", items: [] });
  const [riderForm, setRiderForm] = useState<any>({ name: "", phone: "", employee_id: "", platform: "Android", status: "online", zone: "Zone A", vehicle_no: "", role: "rider", is_rider_enabled: true });
  const [townshipForm, setTownshipForm] = useState<any>({ destination_name: "", base_fee: "", zone: "Zone A", destination_type: "township" });
  const [financeForm, setFinanceForm] = useState<any>({ merchant_code: "", transaction_ref: "" });

  async function load() {
    setLoading(true);
    setMessage("");
    try { setSnapshot(await fetchDeliveryHubSnapshot()); }
    catch (error: any) { setMessage(error?.message || "Unable to load delivery hub data."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const itemPrice = num(hubForm.item_price), merchantCharge = num(hubForm.merchant_charge), weight = Math.max(num(hubForm.weight_kg), 0);
    const surcharge = Math.max(0, Math.ceil(weight - 5)) * 500;
    setHubForm((prev: any) => ({ ...prev, surcharge, final_cod: itemPrice + merchantCharge + surcharge }));
  }, [hubForm.item_price, hubForm.merchant_charge, hubForm.weight_kg]);

  const allWaybills = useMemo(() => (snapshot.waybills || []).map(normalizeWaybill), [snapshot.waybills]);

  const filteredRows = useMemo(() => {
    const q = clean(query || filters.search).toLowerCase();
    return allWaybills.filter((row: any) => {
      const status = clean(row.status).toLowerCase();
      if (wayView === "pickup" && !row.pickup_id && !row.pickup_way_id) return false;
      if (wayView === "pending" && ["delivered", "successful", "failed", "return", "returned"].includes(status)) return false;
      if (wayView === "deliver" && !["in-transit", "out_for_delivery", "assigned", "dispatched"].includes(status)) return false;
      if (wayView === "successful" && !["delivered", "successful", "completed"].includes(status)) return false;
      if (wayView === "failed" && !["failed", "delivery_failed", "damaged", "lost", "exception"].includes(status)) return false;
      if (wayView === "return" && !["return", "returned", "returned_to_sender", "rts"].includes(status)) return false;
      if (filters.status !== "all" && filters.status !== "needs-action" && status !== filters.status) return false;
      if (filters.status === "needs-action" && !["failed", "exception", "pending", "hub_processing"].includes(status)) return false;
      if (filters.merchant !== "all" && row.merchant_name !== filters.merchant) return false;
      if (filters.assigned && ![row.assigned_primary, row.assigned_secondary].join(" ").toLowerCase().includes(filters.assigned.toLowerCase())) return false;
      if (!q) return true;
      return [row.way_id, row.deliver_way_id, row.merchant_name, row.receiver_name, row.receiver_phone, row.township, row.delivery_address, row.status, row.assigned_primary, row.assigned_secondary].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [allWaybills, wayView, query, filters]);

  const selectedRows = allWaybills.filter((row: any) => selectedIds.includes(row.way_id));
  const needsActionCount = allWaybills.filter((row: any) => ["failed", "exception", "pending", "hub_processing"].includes(clean(row.status).toLowerCase())).length;
  const merchantNames = Array.from(new Set(allWaybills.map((row: any) => row.merchant_name).filter(Boolean)));

  function assertCan(resource: DeliveryHubResource, action: "create" | "edit" | "delete" | "review") {
    const ok = canDeliveryHub(role, resource, action);
    if (!ok) setMessage(`Permission denied: ${explainPermission(role, resource)}.`);
    return ok;
  }
  function openDrawer(next: DrawerKey, resource: DeliveryHubResource, action: "create" | "edit" | "delete" | "review" = "review") {
    if (assertCan(resource, action)) setDrawer(next);
  }
  function toggleSelected(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function saveMerchant() {
    if (!assertCan("merchant_profile", merchantForm.merchant_code ? "edit" : "create")) return;
    await saveDeliveryHubMerchant(merchantForm, role); setMessage("Merchant profile saved and wired to CS, pickup, and finance."); await load();
  }
  async function saveRider() {
    if (!assertCan("rider_fleet", riderForm.employee_id ? "edit" : "create")) return;
    await saveDeliveryHubRider(riderForm, role); setMessage("Rider/driver/helper profile saved and available for assignment."); await load();
  }
  async function saveTownship() {
    if (!assertCan("township_pricing", townshipForm.destination_name ? "edit" : "create")) return;
    await saveTownshipPricing(townshipForm, role); setMessage("Township pricing saved. Hub Sorting auto-fee list updated."); await load();
  }
  async function sendPickup() {
    if (!assertCan("pickup_tasks", "create")) return;
    await createPickupTask(pickupForm, role); setMessage("Pickup task dispatched to rider app queue."); await load();
  }
  async function saveHubParcel(closeAfter = false) {
    if (!assertCan("hub_sorting", "create")) return;
    const data = await saveHubEntry({ ...hubForm, status: "hub_processing", delivery_fee: hubForm.merchant_charge, deli_fee_os: hubForm.merchant_charge, cod_amount: hubForm.final_cod, final_cod: hubForm.final_cod }, role);
    setMessage(`Hub entry saved: ${data?.deliver_way_id || data?.delivery_way_id || hubForm.deliver_way_id || "new waybill"}.`);
    setHubForm((prev: any) => ({ ...prev, deliver_way_id: "", receiver_name: "", receiver_phone: "", delivery_address: "", item_price: 0, merchant_charge: 0, weight_kg: 1, remarks: "" }));
    await load(); if (closeAfter) setDrawer("");
  }
  function addManifestItem() {
    const scan = clean(dispatchForm.scan);
    const found = allWaybills.find((row: any) => row.way_id === scan || row.deliver_way_id === scan || row.tracking_no === scan);
    if (!found) { setMessage(`No waybill matched ${scan}.`); return; }
    if (dispatchForm.items.some((row: any) => row.way_id === found.way_id)) return;
    setDispatchForm((prev: any) => ({ ...prev, items: [found, ...prev.items], scan: "" }));
  }
  function loadSelectedManifest() {
    setDispatchForm((prev: any) => ({ ...prev, items: selectedRows }));
    setDrawer("dispatch");
  }
  async function dispatchSelectedRoute() {
    if (!assertCan("route_dispatch", "create")) return;
    if (!dispatchForm.assigned_rider_code && !dispatchForm.assigned_driver_code) { setMessage("Select at least one rider or driver before dispatch."); return; }
    if (!dispatchForm.items.length) { setMessage("Scan or load at least one waybill."); return; }
    await dispatchRoute(dispatchForm, role); setMessage("Route dispatched. Rider/driver/helper queue is updated."); setSelectedIds([]); setDispatchForm((prev: any) => ({ ...prev, items: [], scan: "" })); await load();
  }
  function editShipment(row: any) {
    if (!assertCan("shipment_detail", "review")) return;
    setCurrentRow(row);
    setHubForm({ pickup_id: row.pickup_id || row.pickup_way_id || "", deliver_way_id: row.deliver_way_id || row.way_id, merchant_name: row.merchant_name, collection_date: row.collection_date || todayIso(), delivery_date: row.delivery_date || todayIso(), receiver_name: row.receiver_name, receiver_phone: row.receiver_phone, township: row.township, delivery_address: row.delivery_address, item_price: row.item_price, merchant_charge: row.delivery_fee || row.deli_fee_os, weight_kg: row.weight_kg, surcharge: row.surcharge, final_cod: row.final_cod, assigned_primary: row.assigned_primary, assigned_secondary: row.assigned_secondary, remarks: row.remarks || "", status: row.status });
    setDrawer("shipment");
  }
  async function saveShipmentDetail() {
    if (!currentRow || !assertCan("shipment_detail", "edit")) return;
    await updateHubWaybill(currentRow.way_id, { receiver_name: hubForm.receiver_name, recipient_name: hubForm.receiver_name, receiver_phone: hubForm.receiver_phone, recipient_phone: hubForm.receiver_phone, township: hubForm.township, receiver_township: hubForm.township, delivery_address: hubForm.delivery_address, receiver_address: hubForm.delivery_address, item_price: hubForm.item_price, delivery_fee: hubForm.merchant_charge, deli_fee_os: hubForm.merchant_charge, weight_kg: hubForm.weight_kg, surcharge: hubForm.surcharge, cod_amount: hubForm.final_cod, final_cod: hubForm.final_cod, assigned_rider_code: hubForm.assigned_primary, assigned_helper_code: hubForm.assigned_secondary, remarks: hubForm.remarks, status: hubForm.status || currentRow.status }, role);
    setMessage("Shipment detail updated."); await load();
  }
  async function deleteShipment(row: any) {
    if (!assertCan("shipment_detail", "delete")) return;
    await deleteHubWaybill(row.way_id, "Deleted from Delivery Hub", role); setMessage(`${row.way_id} deleted/closed.`); await load();
  }

  const financeRows = useMemo(() => {
    const merchant = clean(financeForm.merchant_code);
    return allWaybills.filter((row: any) => !merchant || row.merchant_name === merchant || row.merchant_code === merchant);
  }, [financeForm.merchant_code, allWaybills]);
  const financeTotalCod = financeRows.reduce((sum: number, row: any) => sum + num(row.final_cod || row.cod_amount), 0);
  const financeFees = financeRows.reduce((sum: number, row: any) => sum + num(row.delivery_fee || row.deli_fee_os), 0);
  const financeSurcharge = financeRows.reduce((sum: number, row: any) => sum + num(row.surcharge), 0);
  const financeNet = financeTotalCod - financeFees - financeSurcharge;

  async function confirmPayment() {
    if (!assertCan("finance", "edit")) return;
    await confirmMerchantPayment({ merchant_code: financeForm.merchant_code, merchant_name: financeForm.merchant_code, total_cod: financeTotalCod, total_fees: financeFees, total_surcharge: financeSurcharge, net_payout: financeNet, transaction_ref: financeForm.transaction_ref }, role);
    setMessage("Payment confirmed and settlement record saved."); await load();
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0A192F] text-sm text-white">
      <aside className="z-20 flex w-56 flex-col border-r border-[#FBBF24]/30 bg-[#112240]/85 backdrop-blur">
        <div className="border-b border-[#FBBF24]/30 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FBBF24]/30 bg-white/5 font-black text-[#FBBF24]">BE</div>
            <div><span className="block text-sm font-bold tracking-wide text-white">Britium Express</span><span className="text-[10px] uppercase tracking-[0.18em] text-[#94A3B8]">Delivery Management</span></div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3">
          <p className="mb-1.5 mt-2 px-4 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">Way Management</p>
          {wayTabs.map(([id, label, Icon, resource]) => {
            const disabled = !permissions[resource]?.review;
            return (
              <button key={id} disabled={disabled} onClick={() => setWayView(id)} className={`flex w-full items-center border-l-2 px-4 py-2 text-left text-xs font-medium transition ${wayView === id ? "border-[#FBBF24] bg-[#FBBF24]/5 text-[#FBBF24]" : "border-transparent text-[#94A3B8] hover:border-[#FBBF24] hover:bg-[#FBBF24]/5 hover:text-[#FBBF24]"} ${disabled ? "cursor-not-allowed opacity-30" : ""}`}>
                <Icon className="mr-2.5 h-4 w-4" />{label}
              </button>
            );
          })}
          <SidebarGroup title="Core Ops">
            <NavButton icon={PackagePlus} label="Pickups (First Mile)" onClick={() => openDrawer("pickup", "pickup_tasks", "create")} allowed={canDeliveryHub(role, "pickup_tasks", "create")} />
            <NavButton icon={ScanBarcode} label="Hub Sorting" onClick={() => openDrawer("hub", "hub_sorting", "create")} allowed={canDeliveryHub(role, "hub_sorting", "create")} />
            <NavButton icon={Route} label="Route Builder" onClick={() => openDrawer("dispatch", "route_dispatch", "create")} allowed={canDeliveryHub(role, "route_dispatch", "create")} />
          </SidebarGroup>
          <SidebarGroup title="Network">
            <NavButton icon={Store} label="Merchants" onClick={() => openDrawer("merchant", "merchant_profile", "create")} allowed={canDeliveryHub(role, "merchant_profile", "review")} />
            <NavButton icon={Users} label="Riders / Drivers / Helpers" onClick={() => openDrawer("riders", "rider_fleet", "review")} allowed={canDeliveryHub(role, "rider_fleet", "review")} />
            <NavButton icon={MapPinned} label="Township Pricing" onClick={() => openDrawer("townships", "township_pricing", "review")} allowed={canDeliveryHub(role, "township_pricing", "review")} />
          </SidebarGroup>
          <SidebarGroup title="Insight"><NavButton icon={ChartColumn} label="Report" onClick={() => openDrawer("report", "report", "review")} allowed={canDeliveryHub(role, "report", "review")} /></SidebarGroup>
          <SidebarGroup title="Finance"><NavButton icon={Banknote} label="COD Remittance" onClick={() => openDrawer("finance", "finance", "review")} allowed={canDeliveryHub(role, "finance", "review")} /></SidebarGroup>
        </nav>
        <div className="space-y-2 border-t border-[#FBBF24]/20 bg-[#0A192F]/80 p-3">
          <button onClick={() => openDrawer("printer", "printer_settings", "review")} className="flex w-full items-center rounded-lg border border-[#FBBF24]/10 px-3 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#FBBF24]"><Settings className="mr-2.5 h-4 w-4" /> Settings</button>
        </div>
      </aside>

      <main className="relative flex w-full flex-1 flex-col overflow-hidden">
        <header className="z-10 flex min-h-[72px] items-center gap-4 border-b border-[#FBBF24]/30 bg-[#0A192F] px-6 py-2">
          <div className="min-w-[240px] shrink-0"><h1 className="whitespace-nowrap text-sm font-bold text-white">Delivery management</h1><p className="mt-0.5 text-[10px] text-[#94A3B8]">{explainPermission(role, "all_ways")}</p></div>
          <div className="relative flex max-w-3xl flex-1 justify-center"><div className="relative w-full"><Scan className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FBBF24]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Scan / WAY-ID / phone" className="w-full rounded-md border border-[#FBBF24]/30 bg-[#112240] py-1.5 pl-9 pr-4 text-xs text-white shadow-inner outline-none focus:border-[#FBBF24]" /></div></div>
          <div className="flex shrink-0 items-center justify-end gap-3"><button onClick={() => openDrawer("hub", "hub_sorting", "create")} className="inline-flex items-center rounded bg-[#FBBF24] px-4 py-1.5 text-xs font-bold text-[#0A192F]"><Zap className="mr-1.5 h-3.5 w-3.5" /> Rapid Intake</button><div className="rounded-lg border border-[#FBBF24]/15 bg-[#112240] px-3 py-1.5"><div className="max-w-[180px] truncate text-xs font-bold text-white">{profile?.full_name || profile?.name || user?.email || "Current User"}</div><div className="text-[10px] uppercase tracking-widest text-[#94A3B8]">{role}</div></div><button onClick={load} className="rounded border border-[#FBBF24]/20 bg-[#112240] px-3 py-2 text-xs font-bold text-[#FBBF24]">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}</button></div>
        </header>

        <div className="flex flex-1 flex-col overflow-y-auto p-4">
          {message && <div className="mb-3 rounded-lg border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-3 text-xs font-bold text-[#FBBF24]">{message}</div>}
          <section className="mb-4 grid grid-cols-5 gap-3">
            <Kpi label="Pending Pickup" value={kpi(snapshot.summary?.pending_pickups)} suffix="bags" icon={Box} />
            <Kpi label="Hub Processing" value={kpi(snapshot.summary?.hub_processing)} suffix="ways" icon={Layers} blue />
            <Kpi label="Active Dispatch" value={kpi(snapshot.summary?.active_dispatch)} icon={Truck} accent />
            <Kpi label="Success Rate" value={snapshot.summary?.success_rate || "0%"} icon={CheckCircle} green />
            <Kpi label="COD To Collect" value={kpi(snapshot.summary?.cod_to_collect)} suffix="Ks" icon={Wallet} />
          </section>
          <section className="flex flex-1 flex-col overflow-hidden rounded-lg border border-[#FBBF24]/30 bg-[#112240]">
            <div className="flex items-center justify-between border-b border-[#FBBF24]/20 bg-[#0A192F]/50 px-4 py-2">
              <div className="flex flex-wrap items-center gap-2"><button onClick={() => setFilters((p) => ({ ...p, status: "all" }))} className="rounded border border-[#FBBF24]/20 bg-[#FBBF24]/10 px-2 py-1 text-xs font-bold text-[#FBBF24]">All Active</button><button onClick={() => setFilters((p) => ({ ...p, status: "needs-action" }))} className="ml-2 rounded border border-red-500/20 bg-red-500/10 px-2 py-1 text-xs text-red-400"><AlertTriangle className="mr-1 inline h-3 w-3" /> Needs Action ({needsActionCount})</button>{selectedIds.length > 0 && <button onClick={loadSelectedManifest} className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-1 text-xs font-bold text-[#10B981]">Load Selected ({selectedIds.length}) to Route Builder</button>}</div>
              <div className="flex gap-3"><button onClick={() => exportRowsToCsv(`delivery-hub-${todayIso()}.csv`, filteredRows)} className="flex items-center text-xs text-[#FBBF24] hover:text-white"><Sheet className="mr-1 h-3 w-3" /> Download Excel</button><button onClick={() => openDrawer("filters", "all_ways", "review")} className="flex items-center text-xs text-[#94A3B8] hover:text-white"><Filter className="mr-1 h-3 w-3" /> Filter</button></div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto pb-2 pr-1">
              <table className="w-full whitespace-nowrap text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-[#FBBF24]/20 bg-[#0A192F] text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]"><tr><th className="w-8 px-4 py-2"><input type="checkbox" checked={filteredRows.length > 0 && selectedIds.length === filteredRows.length} onChange={(event) => setSelectedIds(event.target.checked ? filteredRows.map((row: any) => row.way_id) : [])} className="accent-[#FBBF24]" /></th><th className="px-4 py-2">Waybill ID</th><th className="px-4 py-2">Merchant</th><th className="px-4 py-2">Receiver / Phone</th><th className="px-4 py-2">Township (Zone)</th><th className="px-4 py-2">Status</th><th className="px-4 py-2 text-right">COD (Ks)</th><th className="px-4 py-2 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-[#FBBF24]/10">
                  {loading ? <tr><td colSpan={8} className="px-4 py-10 text-center text-[#94A3B8]"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading live dispatch records...</td></tr> :
                  filteredRows.length === 0 ? <tr><td colSpan={8} className="px-4 py-10 text-center text-[#94A3B8]">No live dispatch records found.</td></tr> :
                  filteredRows.map((row: any) => <tr key={row.way_id} className="hover:bg-[#FBBF24]/5"><td className="px-4 py-2"><input type="checkbox" checked={selectedIds.includes(row.way_id)} onChange={() => toggleSelected(row.way_id)} className="accent-[#FBBF24]" /></td><td className="px-4 py-2 font-mono font-bold text-[#FBBF24]">{row.way_id}</td><td className="px-4 py-2">{row.merchant_name}</td><td className="px-4 py-2"><div className="font-bold text-white">{row.receiver_name || "-"}</div><div className="font-mono text-[10px] text-[#94A3B8]">{row.receiver_phone || "-"}</div></td><td className="px-4 py-2">{row.township}</td><td className="px-4 py-2"><StatusPill status={row.status} /></td><td className="px-4 py-2 text-right font-mono font-bold">{kpi(row.final_cod || row.cod_amount)}</td><td className="px-4 py-2 text-right"><button onClick={() => editShipment(row)} className="mr-2 rounded border border-[#FBBF24]/20 px-2 py-1 text-[10px] font-bold text-[#FBBF24]">Open</button>{canDeliveryHub(role, "shipment_detail", "delete") && <button onClick={() => deleteShipment(row)} className="rounded border border-red-500/20 px-2 py-1 text-[10px] font-bold text-red-400">Delete</button>}</td></tr>)}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {drawer && <div className="fixed inset-0 z-40 bg-[#0A192F]/80 backdrop-blur-[2px]" onClick={() => setDrawer("")} />}

        <RightDrawer open={drawer === "merchant"} width="w-[500px]" title="Merchant Profile Setup" icon={Store} subtitle="Register new client and define billing rules" onClose={() => setDrawer("")}>
          <DrawerSection title="Basic Information">
            <Input label="Business Name" value={merchantForm.business_name} onChange={(v) => setMerchantForm({ ...merchantForm, business_name: v })} />
            <TwoCols><Input label="Primary Phone" value={merchantForm.phone_primary} onChange={(v) => setMerchantForm({ ...merchantForm, phone_primary: v })} /><Select label="Default Pickup Township" value={merchantForm.pickup_township} onChange={(v) => setMerchantForm({ ...merchantForm, pickup_township: v })} options={snapshot.townships.map((t: any) => t.destination_name || t.name || t.township)} /></TwoCols>
            <Input label="Full Pickup Address" value={merchantForm.pickup_address} onChange={(v) => setMerchantForm({ ...merchantForm, pickup_address: v })} textarea />
          </DrawerSection>
          <DrawerSection title="COD Remittance Account">
            <TwoCols><Select label="Payment Method" value={merchantForm.payout_method} onChange={(v) => setMerchantForm({ ...merchantForm, payout_method: v })} options={["KBZ Pay (KPay)", "Wave Pay", "KBZ Bank Transfer", "AYA Bank Transfer"]} /><Input label="Account / Phone No." value={merchantForm.account_ref} onChange={(v) => setMerchantForm({ ...merchantForm, account_ref: v })} /></TwoCols>
            <Input label="Account Holder Name" value={merchantForm.account_holder_name} onChange={(v) => setMerchantForm({ ...merchantForm, account_holder_name: v })} />
          </DrawerSection>
          <DrawerFooter onCancel={() => setDrawer("")} onSave={saveMerchant} saveLabel="Save Merchant Profile" canSave={canDeliveryHub(role, "merchant_profile", "create") || canDeliveryHub(role, "merchant_profile", "edit")} />
        </RightDrawer>

        <RightDrawer open={drawer === "pickup"} width="w-[450px]" title="Dispatch Pickup Rider" icon={Truck} subtitle="Assign a rider to collect parcels from a merchant" onClose={() => setDrawer("")}>
          <DrawerSection title="1. Select Origin">
            <Select label="Search Merchant" value={pickupForm.merchant_code} onChange={(v) => { const m = snapshot.merchants.find((x: any) => [x.merchant_code, x.value, x.code].includes(v)); setPickupForm({ ...pickupForm, merchant_code: v, merchant_name: m?.merchant_name || m?.business_name || m?.label || v, pickup_address: m?.pickup_address || "", pickup_township: m?.pickup_township || m?.township || "" }); }} options={snapshot.merchants.map((m: any) => ({ value: m.merchant_code || m.value || m.code, label: m.merchant_name || m.business_name || m.label }))} />
            <InfoBox title={pickupForm.pickup_township || "Township"} text={pickupForm.pickup_address || "Select merchant to auto-fill address."} />
          </DrawerSection>
          <DrawerSection title="2. Expected Volume"><TwoCols><Input label="Est. Parcel Count" type="number" value={pickupForm.estimated_parcels} onChange={(v) => setPickupForm({ ...pickupForm, estimated_parcels: v })} /><Select label="Vehicle Type" value={pickupForm.vehicle_type} onChange={(v) => setPickupForm({ ...pickupForm, vehicle_type: v })} options={["Motorbike", "Light Truck (Van)"]} /></TwoCols></DrawerSection>
          <DrawerSection title="3. Dispatch Rider"><Select label="Assign Available Rider" value={pickupForm.assigned_rider_code} onChange={(v) => setPickupForm({ ...pickupForm, assigned_rider_code: v })} options={(snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id || r.code, label: `${r.name || r.full_name || r.rider_name || "Rider"} — ${r.rider_code || r.employee_id || ""}` }))} /><Input label="Dispatcher Notes for Rider" value={pickupForm.notes} onChange={(v) => setPickupForm({ ...pickupForm, notes: v })} textarea /></DrawerSection>
          <DrawerFooter onCancel={() => setDrawer("")} onSave={sendPickup} saveLabel="Send to Rider App" canSave={canDeliveryHub(role, "pickup_tasks", "create")} />
        </RightDrawer>

        <RightDrawer open={drawer === "hub"} width="w-[680px]" title="Rapid Intake & Sorting" icon={ScanBarcode} subtitle="Scan pickup ID and generate labels rapidly" onClose={() => setDrawer("")}>
          <DrawerSection title="1. Scan Origin Pickup Bag"><div className="flex gap-2"><Input label="Pickup ID" value={hubForm.pickup_id} onChange={(v) => setHubForm({ ...hubForm, pickup_id: v })} /><button className="mt-5 flex h-11 w-11 items-center justify-center rounded-lg border border-[#10B981]/40 bg-[#0A192F] text-[#10B981]"><Lock className="h-4 w-4" /></button></div></DrawerSection>
          <DrawerSection title="2. Rapid Entry Form">
            <TwoCols><Input label="Delivery Way ID" value={hubForm.deliver_way_id} onChange={(v) => setHubForm({ ...hubForm, deliver_way_id: v })} placeholder="Generated if blank" /><Input label="Merchant" value={hubForm.merchant_name} onChange={(v) => setHubForm({ ...hubForm, merchant_name: v })} /><Input label="Date of Collection" type="date" value={hubForm.collection_date} onChange={(v) => setHubForm({ ...hubForm, collection_date: v })} /><Input label="Date to Deliver" type="date" value={hubForm.delivery_date} onChange={(v) => setHubForm({ ...hubForm, delivery_date: v })} /></TwoCols>
            <Input label="Receiver Name" value={hubForm.receiver_name} onChange={(v) => setHubForm({ ...hubForm, receiver_name: v })} />
            <TwoCols><Input label="Phone Number" value={hubForm.receiver_phone} onChange={(v) => setHubForm({ ...hubForm, receiver_phone: v })} /><Select label="Destination (Auto-Zones)" value={hubForm.township} onChange={(v) => setHubForm({ ...hubForm, township: v })} options={snapshot.townships.map((t: any) => t.destination_name || t.name || t.township)} /></TwoCols>
            <Input label="Full Delivery Address" value={hubForm.delivery_address} onChange={(v) => setHubForm({ ...hubForm, delivery_address: v })} />
            <ThreeCols><Input label="Item Price" type="number" value={hubForm.item_price} onChange={(v) => setHubForm({ ...hubForm, item_price: v })} /><Input label="Deli Charge" type="number" value={hubForm.merchant_charge} onChange={(v) => setHubForm({ ...hubForm, merchant_charge: v })} /><Input label="COD" type="number" value={hubForm.final_cod} onChange={() => {}} readOnly /><Input label="Weight (kg)" type="number" value={hubForm.weight_kg} onChange={(v) => setHubForm({ ...hubForm, weight_kg: v })} /><Input label="Weight Surcharge" value={hubForm.surcharge} onChange={() => {}} readOnly /></ThreeCols>
            <TwoCols><Select label="Assign To (Primary)" value={hubForm.assigned_primary} onChange={(v) => setHubForm({ ...hubForm, assigned_primary: v })} options={(snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} /><Select label="Assign To (Secondary)" value={hubForm.assigned_secondary} onChange={(v) => setHubForm({ ...hubForm, assigned_secondary: v })} options={(snapshot.helpers || snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} /></TwoCols>
            <Input label="Remarks" value={hubForm.remarks} onChange={(v) => setHubForm({ ...hubForm, remarks: v })} />
            <div className="rounded-lg border border-[#FBBF24]/10 bg-[#112240] p-4"><div className="flex justify-between border-b border-[#FBBF24]/20 pb-2 text-xs"><span className="text-[#94A3B8]">Weight Surcharge</span><span className="font-mono">{kpi(hubForm.surcharge)} Ks</span></div><div className="mt-2 flex justify-between"><span className="text-sm font-bold text-[#FBBF24]">Final Delivery Fee / COD</span><span className="font-mono text-lg font-bold text-[#FBBF24]">{kpi(hubForm.final_cod)} Ks</span></div></div>
          </DrawerSection>
          <div className="flex flex-wrap justify-end gap-3 border-t border-[#FBBF24]/20 bg-[#0A192F] p-4"><button onClick={() => saveHubParcel(false)} disabled={!canDeliveryHub(role, "hub_sorting", "create")} className="rounded-lg border border-[#FBBF24]/30 bg-[#112240] px-5 py-2.5 text-xs font-bold text-[#FBBF24]">Press Enter to Submit</button><button onClick={() => setDrawer("")} className="rounded-lg border border-[#94A3B8]/20 bg-[#112240] px-5 py-2.5 text-xs font-bold text-[#94A3B8]">Close Session</button><button onClick={() => saveHubParcel(false)} disabled={!canDeliveryHub(role, "hub_sorting", "create")} className="inline-flex items-center rounded-lg bg-[#FBBF24] px-8 py-2.5 text-sm font-bold text-[#0A192F]"><Printer className="mr-2 h-4 w-4" /> Print Label & Next</button></div>
        </RightDrawer>

        <RightDrawer open={drawer === "dispatch"} width="w-[480px]" title="Build Delivery Route" icon={Route} subtitle="Assign scanned parcels to delivery rider / driver / helper" onClose={() => setDrawer("")}>
          <DrawerSection title="1. Select Delivery Team"><Select label="Rider" value={dispatchForm.assigned_rider_code} onChange={(v) => setDispatchForm({ ...dispatchForm, assigned_rider_code: v })} options={(snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} /><Select label="Driver" value={dispatchForm.assigned_driver_code} onChange={(v) => setDispatchForm({ ...dispatchForm, assigned_driver_code: v })} options={(snapshot.drivers || snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} /><Select label="Helper" value={dispatchForm.assigned_helper_code} onChange={(v) => setDispatchForm({ ...dispatchForm, assigned_helper_code: v })} options={(snapshot.helpers || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} /><Input label="Vehicle Plate" value={dispatchForm.vehicle_plate} onChange={(v) => setDispatchForm({ ...dispatchForm, vehicle_plate: v })} /></DrawerSection>
          <DrawerSection title="2. Scan Parcels to Assign"><div className="flex gap-2"><input value={dispatchForm.scan} onChange={(e) => setDispatchForm({ ...dispatchForm, scan: e.target.value })} placeholder="Scan WAY-ID barcode..." className="flex-1 rounded-lg border border-[#FBBF24]/30 bg-[#0A192F] px-3 py-2.5 text-sm font-mono text-white outline-none" /><button onClick={addManifestItem} className="rounded-lg border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-2 text-xs font-bold text-[#FBBF24]">Add</button><button onClick={loadSelectedManifest} className="rounded-lg border border-[#FBBF24]/20 bg-[#112240] px-4 py-2 text-xs font-bold text-white">Load Selected</button></div></DrawerSection>
          <DrawerSection title={`Route Manifest (${dispatchForm.items.length})`}><div className="max-h-72 space-y-2 overflow-y-auto">{dispatchForm.items.length === 0 ? <div className="rounded-lg border border-dashed border-[#FBBF24]/15 bg-[#112240]/40 p-4 text-[11px] text-[#94A3B8]">No parcels scanned yet.</div> : dispatchForm.items.map((row: any) => <div key={row.way_id} className="rounded-lg border border-[#FBBF24]/15 bg-[#0A192F]/50 p-3"><div className="flex justify-between"><span className="font-mono text-xs font-bold text-[#FBBF24]">{row.way_id}</span><span className="font-mono text-xs">{kpi(row.final_cod)} Ks</span></div><div className="mt-1 text-[11px] text-[#94A3B8]">{row.receiver_name} • {row.township}</div></div>)}</div><div className="flex justify-between text-xs"><span className="text-[#94A3B8]">Total COD to collect:</span><span className="font-mono font-bold">{kpi(dispatchForm.items.reduce((sum: number, r: any) => sum + num(r.final_cod), 0))} Ks</span></div></DrawerSection>
          <DrawerFooter onCancel={() => setDrawer("")} onSave={dispatchSelectedRoute} saveLabel="Dispatch Route to Rider" canSave={canDeliveryHub(role, "route_dispatch", "create")} />
        </RightDrawer>

        <RightDrawer open={drawer === "riders"} width="w-[520px]" title="Rider Fleet & App Sync" icon={Users} subtitle="Rider availability, app state, and route dispatch access" onClose={() => setDrawer("")}>
          <div className="grid grid-cols-3 gap-3 p-5"><MiniStat label="Online" value={(snapshot.riders || []).filter((r: any) => r.status === "online").length} green /><MiniStat label="En Route" value={(snapshot.riders || []).filter((r: any) => r.status === "on-route").length} accent /><MiniStat label="Offline" value={(snapshot.riders || []).filter((r: any) => r.status === "offline").length} red /></div>
          <DrawerSection title="Rider / Driver / Helper Registration"><TwoCols><Input label="Name" value={riderForm.name} onChange={(v) => setRiderForm({ ...riderForm, name: v })} /><Input label="Phone" value={riderForm.phone} onChange={(v) => setRiderForm({ ...riderForm, phone: v })} /><Input label="Employee ID" value={riderForm.employee_id} onChange={(v) => setRiderForm({ ...riderForm, employee_id: v })} /><Select label="Role" value={riderForm.role} onChange={(v) => setRiderForm({ ...riderForm, role: v })} options={["rider", "driver", "helper"]} /><Select label="Platform" value={riderForm.platform} onChange={(v) => setRiderForm({ ...riderForm, platform: v })} options={["Android", "iOS"]} /><Select label="Status" value={riderForm.status} onChange={(v) => setRiderForm({ ...riderForm, status: v })} options={["online", "on-route", "offline"]} /><Select label="Zone" value={riderForm.zone} onChange={(v) => setRiderForm({ ...riderForm, zone: v })} options={["Zone A", "Zone B", "Zone C", "Zone D", "Zone E"]} /><Input label="Vehicle / Bike No" value={riderForm.vehicle_no} onChange={(v) => setRiderForm({ ...riderForm, vehicle_no: v })} /></TwoCols><button onClick={saveRider} disabled={!canDeliveryHub(role, "rider_fleet", "create") && !canDeliveryHub(role, "rider_fleet", "edit")} className="rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-[#0A192F] disabled:opacity-40">Save Rider / Driver / Helper</button></DrawerSection>
          <DrawerSection title={`Registered Workforce (${(snapshot.riders || []).length})`}><div className="max-h-96 space-y-3 overflow-y-auto">{(snapshot.riders || []).map((r: any) => <div key={r.id || r.employee_id || r.rider_code} className="rounded-xl border border-[#FBBF24]/15 bg-[#0A192F]/40 p-3"><div className="flex items-center justify-between"><div><div className="font-bold text-white">{r.name || r.full_name || r.rider_name || "-"}</div><div className="text-[11px] text-[#94A3B8]">{r.employee_id || r.rider_code || r.code} • {r.role || "rider"} • {r.phone || "-"}</div></div><StatusPill status={r.status || "online"} /></div></div>)}</div></DrawerSection>
        </RightDrawer>

        <RightDrawer open={drawer === "townships"} width="w-[560px]" title="Township List & Pricing" icon={MapPinned} subtitle="Manage pricing used by hub sorting" onClose={() => setDrawer("")}>
          <DrawerSection title="Add or Update Pricing"><TwoCols><Input label="Destination Name" value={townshipForm.destination_name} onChange={(v) => setTownshipForm({ ...townshipForm, destination_name: v })} /><Input label="Base Fee (Ks)" type="number" value={townshipForm.base_fee} onChange={(v) => setTownshipForm({ ...townshipForm, base_fee: v })} /><Select label="Zone" value={townshipForm.zone} onChange={(v) => setTownshipForm({ ...townshipForm, zone: v })} options={["Zone A", "Zone B", "Zone C", "Zone D", "Zone E"]} /><Select label="Destination Type" value={townshipForm.destination_type} onChange={(v) => setTownshipForm({ ...townshipForm, destination_type: v })} options={["township", "highway_terminal", "other_city"]} /></TwoCols><button onClick={saveTownship} disabled={!canDeliveryHub(role, "township_pricing", "create") && !canDeliveryHub(role, "township_pricing", "edit")} className="rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-[#0A192F] disabled:opacity-40">Save Township</button></DrawerSection>
          <DrawerSection title="Active Pricing List"><div className="max-h-[520px] space-y-2 overflow-y-auto">{(snapshot.townships || []).map((t: any) => <div key={t.id || t.destination_name || t.name} className="rounded-lg border border-[#FBBF24]/15 bg-[#0A192F]/40 p-3"><div className="flex justify-between"><span className="font-bold text-white">{t.destination_name || t.name || t.township}</span><span className="font-mono text-[#FBBF24]">{kpi(t.base_fee || t.fee)} Ks</span></div><div className="mt-1 text-[11px] text-[#94A3B8]">{t.zone || "Zone A"} • {t.destination_type || t.category || "township"}</div></div>)}</div></DrawerSection>
        </RightDrawer>

        <RightDrawer open={drawer === "printer"} width="w-[520px]" title="Printer Profile" icon={Printer} subtitle="Configured thermal label printer" onClose={() => setDrawer("")}><DrawerSection title="Label Printer"><div className="rounded-xl border border-[#FBBF24]/20 bg-[#0A192F]/60 p-4"><p className="mb-2 text-[10px] uppercase tracking-widest text-[#94A3B8]">Printer Model</p><p className="font-bold text-white">RP4xx Series 200DPI</p><p className="mt-1 text-[11px] text-[#94A3B8]">Command Language: TSPL</p></div><TwoCols><Input label="Paper Width" value="101.6 mm" onChange={() => {}} /><Input label="Paper Height" value="152.4 mm" onChange={() => {}} /></TwoCols><Select label="Print Service" value="Browser Print" onChange={() => {}} options={["Browser Print", "QZ Tray", "Windows Driver"]} /></DrawerSection></RightDrawer>

        <RightDrawer open={drawer === "report"} width="w-[620px]" title="Operations Report" icon={ChartColumn} subtitle="Daily movement summary" onClose={() => setDrawer("")}><div className="grid grid-cols-2 gap-4 p-5"><MiniStat label="Pending Carry Forward" value={snapshot.summary?.hub_processing || 0} /><MiniStat label="Delivered Today" value={snapshot.summary?.delivered || 0} green /><MiniStat label="Failed Today" value={snapshot.summary?.failed || 0} red /><MiniStat label="Return Queue" value={snapshot.summary?.returns || 0} accent /></div><DrawerSection title="Status Breakdown"><StatusBreakdown rows={allWaybills} /></DrawerSection><DrawerSection title="Merchant Movement"><MerchantBreakdown rows={allWaybills} /></DrawerSection></RightDrawer>

        <RightDrawer open={drawer === "finance"} width="w-[550px]" title="Merchant Payout & Settlement" icon={Wallet} subtitle="Reconcile COD and deduct delivery fees" onClose={() => setDrawer("")}><DrawerSection title="1. Select Account"><Select label="Merchant" value={financeForm.merchant_code} onChange={(v) => setFinanceForm({ ...financeForm, merchant_code: v })} options={merchantNames} /></DrawerSection><DrawerSection title="Settlement Summary"><LedgerLine label="Total COD Collected" value={`+ ${kpi(financeTotalCod)} Ks`} green /><LedgerLine label="Delivery Fees" value={`- ${kpi(financeFees)} Ks`} red /><LedgerLine label="Weight Surcharges" value={`- ${kpi(financeSurcharge)} Ks`} red /><div className="mt-3 flex items-end justify-between border-t border-dashed border-[#FBBF24]/30 pt-3"><div><span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">Net Payout to Merchant</span><span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#10B981]">Ready</span></div><span className="font-mono text-2xl font-bold text-[#FBBF24]">{kpi(financeNet)} Ks</span></div></DrawerSection><DrawerSection title={`Included Waybills (${financeRows.length})`}><div className="max-h-40 overflow-y-auto rounded-lg border border-[#FBBF24]/10 bg-[#0A192F]/50">{financeRows.slice(0, 25).map((row: any) => <div key={row.way_id} className="flex justify-between border-b border-[#FBBF24]/10 p-3 text-[11px]"><span className="font-mono text-[#FBBF24]">{row.way_id}</span><span>{kpi(row.final_cod)} Ks</span></div>)}</div><Input label="Bank/KPay Transaction Reference ID" value={financeForm.transaction_ref} onChange={(v) => setFinanceForm({ ...financeForm, transaction_ref: v })} /></DrawerSection><DrawerFooter onCancel={() => setDrawer("")} onSave={confirmPayment} saveLabel="Confirm Payment & Send Invoice" canSave={canDeliveryHub(role, "finance", "edit")} /></RightDrawer>

        <RightDrawer open={drawer === "filters"} width="w-[380px]" title="Dispatch Filters" icon={Filter} subtitle="Filter live dispatch table" onClose={() => setDrawer("")}><DrawerSection title="Filters"><Input label="Search" value={filters.search} onChange={(v) => setFilters({ ...filters, search: v })} /><Select label="Status" value={filters.status} onChange={(v) => setFilters({ ...filters, status: v })} options={["all", "needs-action", "hub_processing", "in-transit", "delivered", "failed"]} /><Select label="Merchant" value={filters.merchant} onChange={(v) => setFilters({ ...filters, merchant: v })} options={["all", ...merchantNames]} /><Input label="Assigned To" value={filters.assigned} onChange={(v) => setFilters({ ...filters, assigned: v })} /></DrawerSection><DrawerFooter onCancel={() => setFilters({ search: "", status: "all", merchant: "all", assigned: "" })} onSave={() => setDrawer("")} saveLabel="Apply Filters" canSave /></RightDrawer>

        <RightDrawer open={drawer === "shipment"} width="w-[760px]" title="Shipment Detail" icon={PackageSearch} subtitle="Recipient | Merchant | Delivery | Cashier" onClose={() => setDrawer("")}><DrawerSection title="Recipient & Parcel"><TwoCols><Input label="Delivery Way ID" value={hubForm.deliver_way_id} onChange={() => {}} readOnly /><Input label="Pickup ID" value={hubForm.pickup_id} onChange={() => {}} readOnly /><Input label="Recipient" value={hubForm.receiver_name} onChange={(v) => setHubForm({ ...hubForm, receiver_name: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /><Input label="Phone" value={hubForm.receiver_phone} onChange={(v) => setHubForm({ ...hubForm, receiver_phone: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /><Select label="Township" value={hubForm.township} onChange={(v) => setHubForm({ ...hubForm, township: v })} options={snapshot.townships.map((t: any) => t.destination_name || t.name || t.township)} disabled={!canDeliveryHub(role, "shipment_detail", "edit")} /><Input label="Weight (kg)" type="number" value={hubForm.weight_kg} onChange={(v) => setHubForm({ ...hubForm, weight_kg: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /></TwoCols><Input label="Address" value={hubForm.delivery_address} onChange={(v) => setHubForm({ ...hubForm, delivery_address: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /></DrawerSection><DrawerSection title="Merchant & Charge"><Input label="Merchant" value={hubForm.merchant_name} onChange={() => {}} readOnly /><ThreeCols><Input label="Item Price" type="number" value={hubForm.item_price} onChange={(v) => setHubForm({ ...hubForm, item_price: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /><Input label="Merchant Charge" type="number" value={hubForm.merchant_charge} onChange={(v) => setHubForm({ ...hubForm, merchant_charge: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /><Input label="Total COD" type="number" value={hubForm.final_cod} onChange={() => {}} readOnly /></ThreeCols></DrawerSection><DrawerSection title="Delivery Assignment"><Select label="Status" value={hubForm.status} onChange={(v) => setHubForm({ ...hubForm, status: v })} options={["needs-action", "hub_processing", "in-transit", "delivered", "failed", "return"]} disabled={!canDeliveryHub(role, "shipment_detail", "edit")} /><TwoCols><Select label="Assign Primary" value={hubForm.assigned_primary} onChange={(v) => setHubForm({ ...hubForm, assigned_primary: v })} options={(snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} disabled={!canDeliveryHub(role, "shipment_detail", "edit")} /><Select label="Assign Secondary" value={hubForm.assigned_secondary} onChange={(v) => setHubForm({ ...hubForm, assigned_secondary: v })} options={(snapshot.helpers || snapshot.riders || []).map((r: any) => ({ value: r.rider_code || r.employee_id, label: r.name || r.full_name || r.rider_code }))} disabled={!canDeliveryHub(role, "shipment_detail", "edit")} /></TwoCols><Input label="Remarks" value={hubForm.remarks} onChange={(v) => setHubForm({ ...hubForm, remarks: v })} readOnly={!canDeliveryHub(role, "shipment_detail", "edit")} /></DrawerSection><DrawerFooter onCancel={() => setDrawer("")} onSave={saveShipmentDetail} saveLabel="Save Changes" canSave={canDeliveryHub(role, "shipment_detail", "edit")} /></RightDrawer>
      </main>
    </div>
  );
}

function SidebarGroup({ title, children }: any) { return <div><p className="mb-1.5 mt-5 px-4 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">{title}</p>{children}</div>; }
function NavButton({ icon: Icon, label, onClick, allowed }: any) { return <button disabled={!allowed} onClick={onClick} className={`flex w-full items-center border-l-2 border-transparent px-4 py-2 text-left text-xs font-medium text-[#94A3B8] transition hover:border-[#FBBF24] hover:bg-[#FBBF24]/5 hover:text-[#FBBF24] ${!allowed ? "cursor-not-allowed opacity-30" : ""}`}><Icon className="mr-2.5 h-4 w-4" /> {label}</button>; }
function Kpi({ label, value, suffix, icon: Icon, accent, green, blue }: any) { return <div className="flex items-center justify-between rounded-lg border border-[#FBBF24]/30 bg-[#112240] p-3 shadow-sm"><div><p className="mb-0.5 text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p><h2 className={`text-lg font-bold leading-none ${accent ? "text-[#FBBF24]" : green ? "text-[#10B981]" : "text-white"}`}>{value} {suffix && <span className="text-xs font-normal text-[#94A3B8]">{suffix}</span>}</h2></div><Icon className={`h-4 w-4 opacity-70 ${blue ? "text-[#3B82F6]" : green ? "text-[#10B981]" : "text-[#FBBF24]"}`} /></div>; }
function StatusPill({ status }: any) { const s = clean(status, "pending").toLowerCase(); const cls = ["delivered", "successful", "completed", "online"].includes(s) ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]" : ["failed", "exception", "offline", "lost", "damaged"].includes(s) ? "border-red-500/30 bg-red-500/10 text-red-400" : ["in-transit", "on-route", "dispatched"].includes(s) ? "border-yellow-500/30 bg-yellow-500/10 text-yellow-400" : "border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]"; return <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${cls}`}>{s.replace(/_/g, " ")}</span>; }
function RightDrawer({ open, width, title, subtitle, icon: Icon, onClose, children }: any) { if (!open) return null; return <div className={`fixed right-0 top-0 z-50 flex h-full ${width} flex-col border-l border-[#FBBF24]/40 bg-[#112240] shadow-[-10px_0_30px_rgba(0,0,0,0.7)]`}><div className="flex items-center justify-between border-b border-[#FBBF24]/20 bg-[#0A192F]/90 px-5 py-4"><div><h2 className="flex items-center text-sm font-bold text-white"><Icon className="mr-2 h-4 w-4 text-[#FBBF24]" /> {title}</h2><p className="mt-0.5 text-[10px] text-[#94A3B8]">{subtitle}</p></div><button onClick={onClose} className="rounded border border-[#FBBF24]/20 bg-[#112240] p-1.5 text-[#94A3B8] hover:text-white"><X className="h-4 w-4" /></button></div><div className="flex-1 space-y-5 overflow-y-auto p-5">{children}</div></div>; }
function DrawerSection({ title, children }: any) { return <section className="space-y-4"><h3 className="flex items-center border-b border-[#FBBF24]/20 pb-2 text-[10px] font-bold uppercase tracking-widest text-[#FBBF24]">{title}</h3>{children}</section>; }
function DrawerFooter({ onCancel, onSave, saveLabel, canSave }: any) { return <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-3 border-t border-[#FBBF24]/20 bg-[#0A192F] p-4"><button onClick={onCancel} className="rounded-lg border border-transparent px-5 py-2.5 text-xs font-bold text-[#94A3B8] hover:border-[#94A3B8]/30 hover:text-white">Cancel</button><button disabled={!canSave} onClick={onSave} className="inline-flex items-center rounded-lg bg-[#FBBF24] px-6 py-2.5 text-xs font-bold text-[#0A192F] disabled:cursor-not-allowed disabled:opacity-40"><Save className="mr-2 h-4 w-4" /> {saveLabel}</button></div>; }
function Input({ label, value, onChange, type = "text", textarea, readOnly, placeholder }: any) { return <label className="block"><span className="mb-1.5 block text-xs text-[#94A3B8]">{label}</span>{textarea ? <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} readOnly={readOnly} placeholder={placeholder} className="h-16 w-full rounded-lg border border-[#FBBF24]/30 bg-[#0A192F] p-2.5 text-sm text-white outline-none focus:border-[#FBBF24] read-only:opacity-60" /> : <input type={type} value={value || ""} onChange={(e) => onChange(e.target.value)} readOnly={readOnly} placeholder={placeholder} className="w-full rounded-lg border border-[#FBBF24]/30 bg-[#0A192F] p-2.5 text-sm text-white outline-none focus:border-[#FBBF24] read-only:opacity-60" />}</label>; }
function Select({ label, value, onChange, options, disabled }: any) { const normalized = (options || []).map((option: any) => (typeof option === "string" ? { value: option, label: option } : option)).filter((option: any) => option?.value || option?.label); return <label className="block"><span className="mb-1.5 block text-xs text-[#94A3B8]">{label}</span><select value={value || ""} onChange={(e) => onChange(e.target.value)} disabled={disabled} className="w-full rounded-lg border border-[#FBBF24]/30 bg-[#0A192F] p-2.5 text-sm text-white outline-none focus:border-[#FBBF24] disabled:opacity-40"><option value="">-- Select --</option>{normalized.map((option: any) => <option key={option.value || option.label} value={option.value || option.label}>{option.label || option.value}</option>)}</select></label>; }
function TwoCols({ children }: any) { return <div className="grid grid-cols-2 gap-3">{children}</div>; }
function ThreeCols({ children }: any) { return <div className="grid grid-cols-3 gap-3">{children}</div>; }
function InfoBox({ title, text }: any) { return <div className="rounded-lg border border-[#FBBF24]/20 bg-[#0A192F] p-3"><div className="mb-1 flex justify-between"><span className="text-xs text-[#94A3B8]">Pickup Location</span><span className="rounded border border-blue-500/20 bg-blue-500/10 px-1.5 py-0.5 text-[10px] text-blue-400">{title}</span></div><p className="text-xs text-white">{text}</p></div>; }
function MiniStat({ label, value, green, red, accent }: any) { return <div className={`rounded-xl border p-4 ${green ? "border-[#10B981]/25 bg-[#10B981]/10" : red ? "border-red-500/25 bg-red-500/10" : accent ? "border-yellow-500/25 bg-yellow-500/10" : "border-[#FBBF24]/15 bg-[#0A192F]/40"}`}><p className="mb-1 text-[10px] uppercase tracking-widest text-[#94A3B8]">{label}</p><p className={`text-xl font-bold ${green ? "text-[#10B981]" : red ? "text-red-400" : accent ? "text-yellow-400" : "text-white"}`}>{kpi(value)}</p></div>; }
function LedgerLine({ label, value, green, red }: any) { return <div className="flex items-center justify-between text-sm"><span className="text-[#94A3B8]">{label}</span><span className={`font-mono font-bold ${green ? "text-[#10B981]" : red ? "text-red-400" : "text-white"}`}>{value}</span></div>; }
function StatusBreakdown({ rows }: any) { const grouped = rows.reduce((acc: any, row: any) => { const s = clean(row.status, "pending"); acc[s] = (acc[s] || 0) + 1; return acc; }, {}); return <div className="grid grid-cols-2 gap-3">{Object.entries(grouped).map(([status, count]) => <div key={status} className="rounded-lg border border-[#FBBF24]/15 bg-[#0A192F]/40 p-3"><div className="flex justify-between"><span className="text-xs text-[#94A3B8]">{status}</span><span className="font-bold text-white">{String(count)}</span></div></div>)}</div>; }
function MerchantBreakdown({ rows }: any) { const grouped = rows.reduce((acc: any, row: any) => { const key = clean(row.merchant_name, "Unknown"); acc[key] ||= { count: 0, cod: 0 }; acc[key].count += 1; acc[key].cod += num(row.final_cod); return acc; }, {}); return <div className="max-h-72 divide-y divide-[#FBBF24]/10 overflow-y-auto rounded-lg border border-[#FBBF24]/10">{Object.entries(grouped).map(([merchant, data]: any) => <div key={merchant} className="flex justify-between p-3"><span className="text-xs font-bold text-white">{merchant}</span><span className="text-xs text-[#94A3B8]">{data.count} ways • {kpi(data.cod)} Ks</span></div>)}</div>; }
