// @ts-nocheck
// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";

const card = {
  border: "1px solid #dbe4ee",
  borderRadius: 22,
  background: "#fff",
  padding: 18,
  boxShadow: "0 10px 24px rgba(15,23,42,.04)",
} as React.CSSProperties;

const inputStyle = {
  width: "100%",
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  padding: "9px 10px",
  fontSize: 13,
  fontFamily: "inherit",
  background: "#fff", 
} as React.CSSProperties;

function safe(v: any, fb = "-") {
  return v === null || v === undefined || v === "" ? fb : String(v);
}

function money(v: any) {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n.toLocaleString("en-US") : "0";
}

async function readJson(res: Response) {
  const text = await res.text();
  const trimmed = String(text || "").trim();
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const parsed = trimmed ? JSON.parse(trimmed) : {};
      message = parsed?.error || parsed?.message || message;
    } catch {
      if (trimmed) message = trimmed;
    }
    throw new Error(message);
  }
  if (!trimmed) return {};
  if (trimmed.startsWith("<!doctype html") || trimmed.startsWith("<html")) {
    throw new Error("API returned HTML instead of JSON");
  }
  return JSON.parse(trimmed);
}

// Master Dropdown Configuration Maps
const CITIES = ["Yangon", "Mandalay", "Naypyidaw", "Bago", "Other"];
const TOWNSHIPS: Record<string, string[]> = {
  Yangon: ["ကမာရွတ်", "မရမ်းကုန်း", "ရန်ကင်း", "တောင်ဒဂုံ", "ဗဟန်း", "တာမွေ", "မြောက်ဥက္ကလာပ", "အလုံ", "လှည်းတန်း", "စမ်းချောင်း", "တောင်ဥက္ကလာပ", "ဒဂုံဆိပ်ကမ်း", "ဗိုလ်တထောင်", "လမ်းမတော်", "လှိုင်", "လှိုင်သာယာ", "သင်္ဃန်းကျွန်း", "အင်းစိန်", "အရှေ့ဒဂုံ", "မင်္ဂလာတောင်ညွန့်", "မင်္ဂလာဒုံ", "ဒဂုံ"],
  Mandalay: ["ချမ်းမြသာစည်", "ချမ်းအေးသာစံ", "မဟာအောင်မြေ", "အောင်မြေသာစံ", "ပြည်ကြီးတံခွန်"],
  Naypyidaw: ["ဇမ္ဗူသီရိ", "ဥတ္တရသီရိ", "ဒက္ခိဏသီရိ", "ပုဗ္ဗသီရိ"],
  Bago: ["ပဲခူး", "ဝေါ", "သနပ်ပင်"],
  Other: ["ဂိတ်ချ", "ကလေးမြို့", "ဖျာပုံမြို့", "မုံရွာမြို့", "စစ်ကိုင်းမြို့", "ညောင်ဦးမြို့", "ရွှေဘိုမြို့"]
};

export default function DataEntryPage() {
  const tr = (text: string) => text;

  const [message, setMessage] = useState("");
  const [payload, setPayload] = useState<any>(null);
  const [selectedPickupId, setSelectedPickupId] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [savingId, setSavingId] = useState("");

  async function loadCenter(pickupId?: string) {
    setMessage("");
    try {
      const qs = new URLSearchParams();
      if (pickupId || selectedPickupId) qs.set("pickup_id", pickupId || selectedPickupId);

      const res = await fetch(`/api/v1/delivery-control-center?${qs.toString()}`, {
        headers: { Accept: "application/json" },
      });
      const data = await readJson(res);

      const selected = data?.data?.selected_pickup_id || pickupId || selectedPickupId || "";
      const deliveryRows = Array.isArray(data?.data?.delivery_rows) ? data.data.delivery_rows : [];
      const activePickups = Array.isArray(data?.data?.active_pickups) ? data.data.active_pickups : [];

      setPayload({
        ...(data?.data || {}),
        active_pickups: activePickups,
      });
      setSelectedPickupId(selected);

      setRows(
        deliveryRows.map((x: any, i: number) => {
          const itemVal = Number(x.item_value || 0);
          const deliOS = Number(x.delivery_fee_os || x.base_fee || 0);
          const surcharge = Number(x.surcharge || 0);
          
          return {
            ...x,
            row_key: x.delivery_id || `existing-${i}`,
            pickup_way_id: x.pickup_way_id || selected,
            delivery_way_id: x.delivery_way_id || x.delivery_id || "",
            item_value: itemVal,
            delivery_fee_os: deliOS,
            surcharge: surcharge,
            cod_amount_os: itemVal + deliOS, // Item Price + Deli Fee
            final_cod: itemVal + deliOS + surcharge, // Grand Total
          };
        })
      );
    } catch (error: any) {
      setMessage(error?.message || "Failed to parse delivery control center queues.");
    }
  }

  function updateRow(index: number, key: string, value: any) {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const next = { ...r, [key]: value };

        if (key === "receiver_city") {
          next.receiver_township = ""; 
        }

        // Live Real-Time Spreadsheet Calculation Updates
        const itemVal = Number(next.item_value || 0);
        const deliOS = Number(next.delivery_fee_os || 0);
        const surcharge = Number(next.surcharge || 0);

        next.cod_amount_os = itemVal + deliOS;
        next.final_cod = itemVal + deliOS + surcharge;

        return next;
      })
    );
  }

  async function saveRow(index: number) {
    const p = rows[index];
    setSavingId(p.row_key);
    try {
      const res = await fetch("/api/v1/deliveries/save-row", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pickup_way_id: selectedPickupId,
          delivery_way_id: p.delivery_way_id,
          receiver_name: p.receiver_name,
          receiver_phone: p.receiver_phone,
          city: p.receiver_city,
          township: p.receiver_township,
          receiver_address: p.receiver_address,
          item_value: Number(p.item_value || 0),
          delivery_fee_os: Number(p.delivery_fee_os || 0),
          surcharge: Number(p.surcharge || 0),
          final_cod: Number(p.final_cod || 0),
          general_remarks: p.general_remarks || "",
        }),
      });
      await readJson(res);
      setMessage(`Saved Row ${p.delivery_way_id} successfully.`);
    } catch (err: any) {
      setMessage(err?.message || "Row save exception encountered.");
    } finally {
      setSavingId("");
    }
  }

  useEffect(() => {
    void loadCenter("");
  }, []);

  const activePickups = payload?.active_pickups || [];
  const selectedPickup = activePickups.find((x: any) => String(x.pickup_id || "") === String(selectedPickupId || ""));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 18, alignItems: "flex-start", marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: "0", fontSize: 26, fontWeight: 900, color: "#0f172a" }}>
              {tr("Data Entry Form Workspace")}
            </h1>
            <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>
              {tr("Alphanumeric spreadsheet entry mapping tracking layers (`PXXXX-XXX-XXX` / `DXXXX-XXX-XXX`).")}
            </p>
          </div>

          <div style={{ minWidth: 240, border: "1px solid #dbe4ee", borderRadius: 14, padding: 12, background: "#f8fafc" }}>
            <div style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", color: "#64748b" }}>{tr("Active Pickup Batch")}</div>
            <div style={{ marginTop: 6, fontSize: 18, fontWeight: 900, color: "#1d4ed8" }}>{safe(selectedPickupId)}</div>
            <div style={{ marginTop: 4, color: "#475569", fontSize: 12, fontWeight: 700 }}>
              {safe(selectedPickup?.merchant_code || selectedPickup?.merchant_name)}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, itemsCenter: "center" }}>
          <select style={{ ...inputStyle, width: 320 }} value={selectedPickupId} onChange={(e) => void loadCenter(e.target.value)}>
            <option value="">{tr("Select Operational Batch ID...")}</option>
            {activePickups.map((row: any) => (
              <option key={row.pickup_id} value={row.pickup_id}>
                {row.pickup_id} · {row.merchant_code || row.merchant_name}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => void loadCenter()} style={{ border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff", padding: "10px 16px", fontWeight: 700, cursor: "pointer" }}>
            🔄 {tr("Sync Queue")}
          </button>
        </div>
      </section>

      {message && (
        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1e40af", padding: "12px 16px", borderRadius: 12, fontSize: 13, fontWeight: 700 }}>
          {message}
        </div>
      )}

      <section style={card}>
        {/* SPREADSHEET SCROLLBAR CONTAINER */}
        <div style={{ overflowX: "auto", paddingBottom: 12 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 3200 }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {[
                  "Pickup Way ID", "Deliver Way ID", "Merchant Code", "Recipient Name", "Recipient Phone", 
                  "City Gateway", "Recipient Town", "Recipient Address", "Item Price", "Deli Fee (OS)", 
                  "COD (OS)", "Std Deli", "Max Deli", "Weight (KG)", "Surcharge", "Final COD", 
                  "Destination Context", "General Remarks", "Actions"
                ].map((col) => (
                  <th key={col} style={{ textAlign: "left", padding: "12px 10px", fontSize: 11, fontWeight: 800, color: "#475569", borderBottom: "2px solid #e2e8f0" }}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={19} style={{ padding: 40, textAlign: "center", color: "#94a3b8" }}>
                    {tr("No pipeline elements active. Select an Alphanumeric Batch ID above.")}
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.row_key || index} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    
                    {/* Alphanumeric ID Display Layout Columns */}
                    <td style={{ ...cellStyle, fontMono: true, fontWeight: 700, color: "#64748b" }}>{row.pickup_way_id}</td>
                    <td style={{ ...cellStyle, fontMono: true, fontWeight: 900, color: "#1d4ed8" }}>{row.delivery_way_id}</td>
                    <td style={{ ...cellStyle, fontWeight: 700, color: "#0f172a" }}>{row.merchant_code || selectedPickup?.merchant_code || "-"}</td>
                    
                    {/* Recipient Input Handlers */}
                    <td style={cellStyle}>
                      <input style={inputStyle} value={row.receiver_name || ""} onChange={(e) => updateRow(index, "receiver_name", e.target.value)} placeholder="Name" />
                    </td>
                    <td style={cellStyle}>
                      <input style={inputStyle} value={row.receiver_phone || ""} onChange={(e) => updateRow(index, "receiver_phone", e.target.value)} placeholder="Phone" />
                    </td>

                    {/* Regional Dropdowns */}
                    <td style={cellStyle}>
                      <select style={inputStyle} value={row.receiver_city || "Yangon"} onChange={(e) => updateRow(index, "receiver_city", e.target.value)}>
                        {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </td>
                    <td style={cellStyle}>
                      <select style={{ ...inputStyle, fontWeight: "bold" }} value={row.receiver_township || ""} onChange={(e) => updateRow(index, "receiver_township", e.target.value)}>
                        <option value="">Select Town...</option>
                        {(TOWNSHIPS[row.receiver_city || "Yangon"] || []).map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </td>

                    <td style={cellStyle}>
                      <input style={{ ...inputStyle, minWidth: 260 }} value={row.receiver_address || ""} onChange={(e) => updateRow(index, "receiver_address", e.target.value)} placeholder="Full Destination Address" />
                    </td>

                    {/* Pricing Ledger Layout Columns */}
                    <td style={cellStyle}>
                      <input style={inputStyle} type="number" value={row.item_value || 0} onChange={(e) => updateRow(index, "item_value", e.target.value)} />
                    </td>
                    <td style={cellStyle}>
                      <input style={inputStyle} type="number" value={row.delivery_fee_os || 0} onChange={(e) => updateRow(index, "delivery_fee_os", e.target.value)} />
                    </td>

                    {/* Real-time Math Computing Passes */}
                    <td style={{ ...cellStyle, fontWeight: 700, color: "#475569" }}>{money(row.cod_amount_os)}</td>
                    <td style={{ ...cellStyle, color: "#94a3b8" }}>{money(row.delivery_fee_os)}</td>
                    <td style={{ ...cellStyle, color: "#94a3b8" }}>{money(row.delivery_fee_os)}</td>

                    <td style={cellStyle}>
                      <input style={inputStyle} type="number" step="0.1" value={row.weight_kg || 0} onChange={(e) => updateRow(index, "weight_kg", e.target.value)} />
                    </td>
                    <td style={cellStyle}>
                      <input style={inputStyle} type="number" value={row.surcharge || 0} onChange={(e) => updateRow(index, "surcharge", e.target.value)} />
                    </td>

                    {/* Final Output Sums */}
                    <td style={{ ...cellStyle, fontWeight: 900, color: "#047857", fontSize: 14 }}>{money(row.final_cod)} MMK</td>

                    <td style={cellStyle}>
                      <input style={inputStyle} value={row.destination_context || row.receiver_township || ""} onChange={(e) => updateRow(index, "destination_context", e.target.value)} placeholder="Destination" />
                    </td>
                    <td style={cellStyle}>
                      <input style={inputStyle} value={row.general_remarks || ""} onChange={(e) => updateRow(index, "general_remarks", e.target.value)} placeholder="Remarks..." />
                    </td>

                    {/* Save Core Accessors */}
                    <td style={cellStyle}>
                      <button type="button" disabled={savingId === row.row_key} onClick={() => void saveRow(index)} style={{ border: "none", borderRadius: 8, background: "#0f172a", color: "#fff", padding: "8px 14px", fontWeight: 700, cursor: "pointer", opacity: savingId === row.row_key ? 0.5 : 1 }}>
                        {savingId === row.row_key ? "Saving..." : "Save"}
                      </button>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const cellStyle: React.CSSProperties = {
  padding: "10px 8px",
  verticalAlign: "middle",
  fontSize: 13,
};