// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, PackageSearch, RefreshCw, Search, Send, Ticket } from "lucide-react";
import {
  createCsPickupRequest,
  createCsTicket,
  fetchCsMerchantOptions,
  fetchCsPickupRequests,
  normalizeCsMerchant,
  searchCsShipments,
  type CsMerchantOption,
  type CsPickupRequest,
} from "@/lib/customerServiceMerchantAutofill";

type Tab = "pickup" | "tickets" | "shipment";

const EMPTY_FORM = {
  requester_type: "Merchant",
  merchant_id: "",
  merchant_code: "",
  merchant_name: "",
  sender_name: "",
  sender_phone: "",
  pickup_address: "",
  township: "",
  city_region: "",
  payment_terms: "COD",
  tariff_code: "",
  assigned_branch: "",
  pickup_date: "",
  pickup_time: "",
  parcel_count: "1",
  cod_amount: "0",
  priority: "Normal",
  special_instructions: "",
};

const clean = (value: any, fallback = "") => String(value ?? "").trim() || fallback;
const pickupId = (row: any) => clean(row.pickup_id || row.pickup_way_id || row.pickup_request_id || row.id);
const money = (value: any) => `${Number(value || 0).toLocaleString()} MMK`;

export default function CustomerServicePage() {
  const [tab, setTab] = useState<Tab>("pickup");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [merchants, setMerchants] = useState<CsMerchantOption[]>([]);
  const [pickups, setPickups] = useState<CsPickupRequest[]>([]);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [searchText, setSearchText] = useState("");
  const [ticketForm, setTicketForm] = useState({ subject: "", description: "", priority: "Medium" });
  const [shipmentSearch, setShipmentSearch] = useState("");
  const [shipmentRows, setShipmentRows] = useState<any[]>([]);

  const selectedMerchant = useMemo(
    () => merchants.find((m) => m.id === form.merchant_id || m.merchant_code === form.merchant_code) || null,
    [merchants, form.merchant_id, form.merchant_code],
  );

  const filteredPickups = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return pickups;
    return pickups.filter((row) => Object.values(row || {}).join(" ").toLowerCase().includes(q));
  }, [pickups, searchText]);

  async function load() {
    setLoading(true);
    setMessage("");
    try {
      const [merchantRows, pickupRows] = await Promise.all([
        fetchCsMerchantOptions(1000),
        fetchCsPickupRequests(50),
      ]);
      setMerchants(merchantRows);
      setPickups(Array.isArray(pickupRows) ? pickupRows : []);
    } catch (error: any) {
      setMessage(error?.message || "Unable to load Customer Service data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function applyMerchant(rawMerchant: any) {
    const merchant = normalizeCsMerchant(rawMerchant);
    setForm((prev) => ({
      ...prev,
      merchant_id: merchant.id,
      merchant_code: merchant.merchant_code,
      merchant_name: merchant.merchant_name,
      sender_name: merchant.sender_name || merchant.merchant_name,
      sender_phone: merchant.sender_phone,
      // FIX: this is now normalized from pickup_address / pickupAddress / registered_address / business_address / sender_address / address.
      pickup_address: merchant.pickup_address,
      township: merchant.township,
      city_region: merchant.city_region,
      payment_terms: merchant.payment_terms || "COD",
      tariff_code: merchant.tariff_code,
      assigned_branch: merchant.assigned_branch,
    }));

    if (!merchant.pickup_address) {
      setMessage(`${merchant.merchant_name || merchant.merchant_code} was selected, but Master Data has no pickup address value. Update this merchant in Master Data.`);
    } else {
      setMessage("");
    }
  }

  function clearMerchant() {
    setForm({ ...EMPTY_FORM });
    setMessage("");
  }

  async function submitPickup() {
    setSaving(true);
    setMessage("");
    try {
      if (!form.merchant_code && !form.merchant_name) throw new Error("Select merchant first.");
      if (!form.pickup_address) throw new Error("Pickup address is blank. Please update this merchant's pickup address in Master Data.");
      await createCsPickupRequest(form);
      setMessage("Pickup request created and sent to Data Entry.");
      setForm({ ...EMPTY_FORM });
      await load();
    } catch (error: any) {
      setMessage(error?.message || "Unable to create pickup request.");
    } finally {
      setSaving(false);
    }
  }

  async function submitTicket() {
    setSaving(true);
    setMessage("");
    try {
      if (!ticketForm.subject.trim()) throw new Error("Ticket subject is required.");
      await createCsTicket(ticketForm);
      setTicketForm({ subject: "", description: "", priority: "Medium" });
      setMessage("Ticket created.");
    } catch (error: any) {
      setMessage(error?.message || "Unable to create ticket.");
    } finally {
      setSaving(false);
    }
  }

  async function runShipmentSearch() {
    setSaving(true);
    setMessage("");
    try {
      const rows = await searchCsShipments(shipmentSearch);
      setShipmentRows(Array.isArray(rows) ? rows : []);
      if (!rows?.length) setMessage("No shipment rows found.");
    } catch (error: any) {
      setMessage(error?.message || "Unable to search shipment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h1 className="text-3xl font-black text-slate-950 sm:text-5xl">Customer Service</h1>
            <p className="mt-2 max-w-4xl text-sm font-semibold text-slate-500">
              Tickets, pickup intake, shipment search, backend queue, supervisor assignment, and notifications.
            </p>
          </div>
          <button type="button" onClick={load} disabled={loading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-black text-slate-700 shadow-sm ring-1 ring-slate-200 disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </button>
        </header>

        {message ? (
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-black text-blue-800">
            <AlertCircle className="mr-2 inline h-4 w-4" />{message}
          </div>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Metric label="Total Tickets" value="0" />
          <Metric label="Open Requests" value={pickups.filter((p) => clean(p.status).toLowerCase().includes("open")).length} />
          <Metric label="Pickup Requests" value={pickups.length} />
          <Metric label="Urgent Open" value={pickups.filter((p) => clean(p.priority).toLowerCase().includes("urgent")).length} />
          <Metric label="Merchant Options" value={merchants.length} />
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={searchText} onChange={(event) => setSearchText(event.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 pl-11 pr-4 text-sm font-semibold outline-none focus:border-blue-500" placeholder="Search pickup ID, merchant, phone, ticket, tracking..." />
            </label>
            <button type="button" onClick={load} disabled={loading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 text-sm font-black text-white disabled:opacity-60">
              <Search className="h-4 w-4" /> Search / Sync
            </button>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_220px]">
            <input value={ticketForm.subject} onChange={(event) => setTicketForm((prev) => ({ ...prev, subject: event.target.value }))} className="h-12 rounded-2xl border border-slate-200 px-4 text-sm font-semibold" placeholder="New ticket subject" />
            <input value={ticketForm.description} onChange={(event) => setTicketForm((prev) => ({ ...prev, description: event.target.value }))} className="h-12 rounded-2xl border border-slate-200 px-4 text-sm font-semibold" placeholder="Description / customer request" />
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <select value={ticketForm.priority} onChange={(event) => setTicketForm((prev) => ({ ...prev, priority: event.target.value }))} className="h-12 rounded-2xl border border-slate-200 px-3 text-sm font-bold">
                <option>Low</option><option>Medium</option><option>High</option><option>Urgent</option>
              </select>
              <button type="button" onClick={submitTicket} disabled={saving} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-blue-700 px-5 text-sm font-black text-white disabled:opacity-50">
                <Ticket className="h-4 w-4" /> Create Ticket
              </button>
            </div>
          </div>
        </section>

        <nav className="grid gap-2 rounded-[28px] bg-slate-100 p-2 md:grid-cols-3">
          {[["pickup", "Pickup Request Intake"], ["tickets", "Tickets"], ["shipment", "Shipment Search"]].map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id as Tab)} className={`rounded-2xl px-5 py-3 text-sm font-black ${tab === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>
              {label}
            </button>
          ))}
        </nav>

        {loading ? (
          <div className="rounded-[32px] border bg-white p-12 text-center text-slate-500">
            <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-blue-700" /> Loading Customer Service backend data...
          </div>
        ) : null}

        {!loading && tab === "pickup" ? (
          <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-2xl font-black text-slate-950">Create pickup request for Data Entry</h2>
                  <p className="mt-1 text-sm font-semibold text-slate-500">
                    Select merchant from Master Data. Related fields auto-fill and lock for checking only.
                  </p>
                </div>
                {selectedMerchant ? (
                  <button type="button" onClick={clearMerchant} className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-black text-red-700">
                    Clear Merchant
                  </button>
                ) : null}
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <Field label="Requester Type">
                  <select value={form.requester_type} onChange={(event) => setForm((prev) => ({ ...prev, requester_type: event.target.value }))} className="field">
                    <option>Merchant</option><option>Customer</option><option>Branch</option>
                  </select>
                </Field>

                <Field label="Merchant">
                  <select value={form.merchant_id} onChange={(event) => {
                    const found = merchants.find((m) => m.id === event.target.value);
                    if (found) applyMerchant(found);
                  }} className="field">
                    <option value="">Select merchant...</option>
                    {merchants.map((merchant) => (
                      <option key={merchant.id} value={merchant.id}>
                        {merchant.merchant_name || merchant.sender_name || merchant.merchant_code} — {merchant.merchant_code || "-"}
                      </option>
                    ))}
                  </select>
                </Field>

                <ReadField label="Merchant Code" value={form.merchant_code} />
                <ReadField label="Sender Name" value={form.sender_name} />
                <ReadField label="Sender Phone" value={form.sender_phone} />
                <ReadField label="Township" value={form.township} />
                <ReadField className="md:col-span-2" label="Pickup Address" value={form.pickup_address} multiline />
                <ReadField label="City / Region" value={form.city_region} />
                <ReadField label="Payment Terms" value={form.payment_terms} />
                <ReadField label="Tariff Code" value={form.tariff_code} />
                <ReadField label="Assigned Branch" value={form.assigned_branch} />

                <Field label="Pickup Date"><input type="date" value={form.pickup_date} onChange={(e) => setForm((p) => ({ ...p, pickup_date: e.target.value }))} className="field" /></Field>
                <Field label="Pickup Time"><input type="time" value={form.pickup_time} onChange={(e) => setForm((p) => ({ ...p, pickup_time: e.target.value }))} className="field" /></Field>
                <Field label="Parcel Count"><input type="number" min="1" value={form.parcel_count} onChange={(e) => setForm((p) => ({ ...p, parcel_count: e.target.value }))} className="field" /></Field>
                <Field label="COD Amount"><input type="number" value={form.cod_amount} onChange={(e) => setForm((p) => ({ ...p, cod_amount: e.target.value }))} className="field" /></Field>
                <Field label="Priority"><select value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))} className="field"><option>Normal</option><option>High</option><option>Urgent</option></select></Field>
                <Field label="Special Instructions" className="md:col-span-3">
                  <input value={form.special_instructions} onChange={(e) => setForm((p) => ({ ...p, special_instructions: e.target.value }))} className="field" />
                </Field>
              </div>

              <button type="button" onClick={submitPickup} disabled={saving || !form.merchant_code || !form.pickup_address} className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
                {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} Create Pickup Request
              </button>
            </div>

            <aside className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-2xl font-black text-slate-950">Recent CS Pickups</h2>
              <div className="mt-5 space-y-3">
                {filteredPickups.length === 0 ? (
                  <div className="flex min-h-[180px] items-center justify-center rounded-3xl border border-dashed p-6 text-center font-black text-slate-400">
                    No live pickup requests found.
                  </div>
                ) : filteredPickups.slice(0, 8).map((row) => (
                  <button key={pickupId(row)} type="button" onClick={() => {
                    const merchant = merchants.find((m) => m.merchant_code === row.merchant_code || m.merchant_name === row.merchant_name || m.sender_name === row.sender_name);
                    if (merchant) applyMerchant(merchant);
                  }} className="w-full rounded-2xl border p-4 text-left hover:bg-slate-50">
                    <div className="font-mono text-sm font-black text-blue-700">{pickupId(row)}</div>
                    <div className="mt-1 font-black text-slate-950">{clean(row.merchant_name || row.sender_name)}</div>
                    <div className="mt-1 line-clamp-2 text-sm font-semibold text-slate-500">{clean(row.pickup_address || row.township)}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-black text-slate-500"><span>{clean(row.status)}</span><span>{money(row.cod_amount)}</span></div>
                  </button>
                ))}
              </div>
            </aside>
          </section>
        ) : null}

        {!loading && tab === "tickets" ? (
          <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-black text-slate-950">Tickets</h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">Ticket creation is available from the top Create Ticket bar. Backend ticket list will show here after your ticket RPC/table is enabled.</p>
          </section>
        ) : null}

        {!loading && tab === "shipment" ? (
          <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-black text-slate-950">Shipment Search</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto]">
              <input value={shipmentSearch} onChange={(event) => setShipmentSearch(event.target.value)} className="h-12 rounded-2xl border border-slate-200 px-4 text-sm font-semibold" placeholder="Search waybill, pickup ID, receiver phone..." />
              <button type="button" onClick={runShipmentSearch} disabled={saving} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 text-sm font-black text-white disabled:opacity-50"><PackageSearch className="h-4 w-4" /> Search</button>
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-black uppercase text-slate-500">
                  <tr><th className="px-4 py-3">ID</th><th className="px-4 py-3">Pickup</th><th className="px-4 py-3">Receiver</th><th className="px-4 py-3">Township</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">COD</th></tr>
                </thead>
                <tbody className="divide-y">
                  {shipmentRows.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-12 text-center font-black text-slate-400">No shipment search results.</td></tr>
                  ) : shipmentRows.map((row, index) => (
                    <tr key={row.id || row.waybill_id || index}>
                      <td className="px-4 py-3 font-mono font-black text-blue-700">{clean(row.waybill_id || row.id)}</td>
                      <td className="px-4 py-3">{clean(row.pickup_id)}</td>
                      <td className="px-4 py-3">{clean(row.receiver_name || row.recipient_name)}</td>
                      <td className="px-4 py-3">{clean(row.township || row.recipient_town)}</td>
                      <td className="px-4 py-3">{clean(row.status)}</td>
                      <td className="px-4 py-3 text-right font-mono font-black">{money(row.cod || row.cod_amount || row.final_cod)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>

      <style>{`
        .field{height:3.5rem;width:100%;border-radius:1rem;border:1px solid rgb(226 232 240);background:white;padding:0 1rem;font-weight:700;outline:none}
        .field:focus{border-color:rgb(37 99 235);box-shadow:0 0 0 3px rgb(37 99 235 / .12)}
        .locked{min-height:3.5rem;width:100%;border-radius:1rem;border:1px solid rgb(226 232 240);background:rgb(241 245 249);padding:1rem;font-weight:900;color:rgb(30 41 59);overflow-wrap:anywhere}
      `}</style>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: any }) {
  return <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm"><div className="text-sm font-black text-slate-500">{label}</div><div className="mt-3 text-4xl font-black text-slate-950">{value}</div></div>;
}

function Field({ label, children, className = "" }: any) {
  return <label className={`block ${className}`}><span className="mb-2 block text-xs font-black uppercase tracking-wide text-slate-600">{label}</span>{children}</label>;
}

function ReadField({ label, value, className = "", multiline = false }: any) {
  return <div className={className}><span className="mb-2 block text-xs font-black uppercase tracking-wide text-slate-600">{label}</span><div className={`locked ${multiline ? "min-h-[4.8rem]" : "flex items-center"}`}>{clean(value)}</div></div>;
}
