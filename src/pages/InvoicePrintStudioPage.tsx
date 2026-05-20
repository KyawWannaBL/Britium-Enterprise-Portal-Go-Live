// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Printer, ReceiptText, RefreshCw } from "lucide-react";
import { generateInvoiceForPickup, getInvoicePrintRows, getPickupOptions, type PickupOption } from "@/lib/goLivePrintApi";

function money(value: unknown) {
  return Number(value || 0).toLocaleString("en-US");
}

export default function InvoicePrintStudioPage() {
  const [options, setOptions] = useState<PickupOption[]>([]);
  const [pickupId, setPickupId] = useState("");
  const [invoice, setInvoice] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const pickup = invoice?.pickup || {};
  const rows = Array.isArray(invoice?.rows) ? invoice.rows : [];
  const totals = invoice?.totals || {};

  async function loadOptions() {
    setOptions(await getPickupOptions(200));
  }

  async function loadInvoice(nextPickupId = pickupId) {
    if (!nextPickupId) return;
    setBusy(true);
    setMessage("");
    try {
      setInvoice(await getInvoicePrintRows(nextPickupId));
    } catch (err: any) {
      setMessage(err?.message || "Failed to load invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function issueInvoice() {
    if (!pickupId) return;
    setBusy(true);
    setMessage("");
    try {
      await generateInvoiceForPickup(pickupId);
      await loadInvoice(pickupId);
      setMessage("Invoice issued and synchronized with Finance.");
    } catch (err: any) {
      setMessage(err?.message || "Failed to issue invoice.");
    } finally {
      setBusy(false);
    }
  }

  function downloadCsv() {
    const keys = ["deliver_way_id", "recipient_name", "recipient_phone", "recipient_town", "item_price", "deli_fee_os", "surcharge", "final_cod", "finance_status"];
    const csv = [keys.join(","), ...rows.map((r: any) => keys.map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pickupId || "invoice"}_invoice_rows.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    void loadOptions();
  }, []);

  useEffect(() => {
    if (pickupId) void loadInvoice(pickupId);
  }, [pickupId]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 print:bg-white print:p-0">
      <section className="mx-auto max-w-6xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm print:border-0 print:shadow-none">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between print:hidden">
          <div>
            <h1 className="text-2xl font-black text-slate-950">Invoice Print Studio</h1>
            <p className="text-sm text-slate-500">Issue invoices from live waybill rows and Finance totals.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void loadOptions()} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <button onClick={() => void issueInvoice()} disabled={!pickupId || busy} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-black text-white disabled:opacity-50">
              <ReceiptText className="h-4 w-4" /> Issue Invoice
            </button>
            <button onClick={downloadCsv} disabled={!rows.length} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-50">
              <Download className="h-4 w-4" /> CSV
            </button>
            <button onClick={() => window.print()} disabled={!rows.length} className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold disabled:opacity-50">
              <Printer className="h-4 w-4" /> Print
            </button>
          </div>
        </div>

        {message && <div className={`mb-4 rounded-xl p-3 text-sm font-bold print:hidden ${message.includes("Failed") ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{message}</div>}

        <div className="mb-6 print:hidden">
          <select value={pickupId} onChange={(e) => setPickupId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold">
            <option value="">Select Pickup Way ID...</option>
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {busy && <div className="rounded-2xl bg-slate-50 p-8 text-center font-bold print:hidden">Loading...</div>}

        {!busy && !rows.length && (
          <div className="rounded-2xl border border-dashed p-10 text-center text-slate-500 print:hidden">
            <FileText className="mx-auto mb-2 h-10 w-10" />
            Select a pickup and issue invoice.
          </div>
        )}

        {!!rows.length && (
          <div>
            <div className="mb-8 grid gap-4 border-b pb-6 md:grid-cols-[1fr_260px]">
              <div>
                <h2 className="text-2xl font-black">{invoice?.company?.name || "Britium Express Delivery Service"}</h2>
                <p className="text-sm text-slate-600">{invoice?.company?.address}</p>
                <p className="text-sm text-slate-600">{invoice?.company?.phone} · {invoice?.company?.email}</p>
              </div>
              <div className="rounded-2xl bg-slate-100 p-4">
                <div className="text-xs font-black uppercase text-slate-500">Invoice</div>
                <div className="font-mono text-lg font-black text-blue-700">{pickup.invoice_no || "Draft / Not Issued"}</div>
                <div className="mt-2 text-xs font-bold text-slate-600">Pickup: {pickup.pickup_id || pickupId}</div>
                <div className="text-xs font-bold text-slate-600">Merchant: {pickup.merchant_name || pickup.merchant_code}</div>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  <th className="p-3">Way ID</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Town</th>
                  <th className="p-3 text-right">Deli</th>
                  <th className="p-3 text-right">Surcharge</th>
                  <th className="p-3 text-right">Final COD</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={r.id || r.deliver_way_id} className="border-b">
                    <td className="p-3 font-mono font-black text-blue-700">{r.deliver_way_id}</td>
                    <td className="p-3">{r.recipient_name || "-"}</td>
                    <td className="p-3">{r.recipient_town || "-"}</td>
                    <td className="p-3 text-right">{money(r.deli_fee_os)}</td>
                    <td className="p-3 text-right">{money(r.surcharge)}</td>
                    <td className="p-3 text-right font-black">{money(r.final_cod)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto mt-6 max-w-sm rounded-2xl bg-slate-50 p-4">
              <Line label="Parcel Count" value={totals.parcel_count} />
              <Line label="Delivery Fee Total" value={`${money(totals.delivery_fee_total)} MMK`} />
              <Line label="Surcharge Total" value={`${money(totals.surcharge_total)} MMK`} />
              <Line label="COD Total" value={`${money(totals.cod_total)} MMK`} bold />
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

function Line({ label, value, bold = false }: { label: string; value: any; bold?: boolean }) {
  return <div className={`flex justify-between py-1 ${bold ? "text-base font-black" : "text-sm font-bold"}`}><span>{label}</span><span>{value}</span></div>;
}
