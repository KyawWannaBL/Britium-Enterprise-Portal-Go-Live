// @ts-nocheck
import { useMemo, useState } from "react";
import { Calculator, RefreshCw, Search } from "lucide-react";

type Tier = "STANDARD" | "ROYAL";

type TariffRow = {
  township: string;
  zone: string;
  zoneCode: string;
  customerTier: Tier;
  baseFee: number;
  includedKg: number;
  extraPerKg: number;
  highwayDropoffFee: number;
};

const SOURCE_TARIFFS: Array<Omit<TariffRow, "customerTier" | "includedKg" | "extraPerKg" | "highwayDropoffFee">> = [
  ["ပန်းဘဲတန်း", "Yangon", "YGN", 4000],
  ["ကျောက်တံတား", "Yangon", "YGN", 4000],
  ["လမ်းမတော်", "Yangon", "YGN", 4000],
  ["လသာ", "Yangon", "YGN", 4000],
  ["ပုဇွန်တောင်", "Yangon", "YGN", 4000],
  ["ဗိုလ်တထောင်", "Yangon", "YGN", 4000],
  ["ဒဂုံ", "Yangon", "YGN", 4000],
  ["အလုံ", "Yangon", "YGN", 4000],
  ["ကြည့်မြင်တိုင်", "Yangon", "YGN", 4000],
  ["စမ်းချောင်း", "Yangon", "YGN", 4000],
  ["မင်္ဂလာတောင်ညွန့်", "Yangon", "YGN", 4000],
  ["တာမွေ", "Yangon", "YGN", 4000],
  ["ဗဟန်း", "Yangon", "YGN", 4000],
  ["တောင်ဥက္ကလာပ", "Yangon", "YGN", 4000],
  ["မြောက်ဒဂုံ", "Yangon", "YGN", 4000],
  ["အရှေ့ဒဂုံ", "Yangon", "YGN", 4000],
  ["ရန်ကင်း", "Yangon", "YGN", 4000],
  ["ကမာရွတ်", "Yangon", "YGN", 4000],
  ["သာကေတ", "Yangon", "YGN", 4000],
  ["သင်္ဃန်းကျွန်း", "Yangon", "YGN", 4000],
  ["မရမ်းကုန်း", "Yangon", "YGN", 4000],
  ["တောင်ဒဂုံ", "Yangon", "YGN", 4000],
  ["ဒဂုံဆိပ်ကမ်း", "Yangon", "YGN", 4000],
  ["ဒေါပုံ", "Yangon", "YGN", 4000],
  ["လှိုင်", "Yangon", "YGN", 4000],
  ["အင်းစိန်", "Yangon", "YGN", 4000],
  ["မြောက်ဥက္ကလာပ", "Yangon", "YGN", 4500],
  ["မင်္ဂလာဒုံ", "Yangon", "YGN", 4500],
  ["ရွှေပြည်သာ", "Yangon", "YGN", 4500],
  ["လှိုင်သာယာ", "Yangon", "YGN", 4500],
  ["ရွှေပေါက်ကံ", "Yangon", "YGN", 4500],
  ["အောင်မင်္ဂလာကားဂိတ်", "Yangon", "YGN", 3000],
  ["ပရမီ ကားဝင်း (ဗန္ဓုလ)", "Yangon", "YGN", 3000],
  ["အောင်ဆန်းကွင်း", "Yangon", "YGN", 3000],
  ["ဂိတ်ချ", "Yangon", "YGN", 3000],
  ["အဝေးပြေး ဂိတ်ချ", "Yangon", "YGN", 3000],
  ["ရန်ကုန်စာတိုက်ကြီး", "Yangon", "YGN", 3000],
  ["ဘုရင့်နောင် ကားဝင်း", "Yangon", "YGN", 4000],
  ["လိူင်သာယာအဝေးပြေး (ဒဂုံဧရာ)", "Yangon", "YGN", 4000],
  ["အောင်မြေသာစံမြို့နယ်", "Mandalay", "MDY", 6000],
  ["ချမ်းအေးသာစံမြို့နယ်", "Mandalay", "MDY", 6000],
  ["မဟာအောင်မြေမြို့နယ်", "Mandalay", "MDY", 6000],
  ["ချမ်းမြသာစည်မြို့နယ်", "Mandalay", "MDY", 6000],
  ["ပြည်ကြီးတံခွန်မြို့နယ်", "Mandalay", "MDY", 6000],
  ["အမရပူရမြို့နယ်", "Mandalay", "MDY", 6000],
  ["ပုသိမ်ကြီးမြို့နယ်", "Mandalay", "MDY", 6000],
  ["ဇမ္ဗူသီရိမြို့နယ်", "Nay Pyi Taw", "NPT", 6000],
  ["ဒက္ခိဏသီရိမြို့နယ်", "Nay Pyi Taw", "NPT", 6000],
  ["ပုဗ္ဗသီရိမြို့နယ်", "Nay Pyi Taw", "NPT", 6000],
  ["ဥတ္တရသီရိမြို့နယ်", "Nay Pyi Taw", "NPT", 6000],
  ["ဇေယျာသီရိမြို့နယ်", "Nay Pyi Taw", "NPT", 6000],
  ["ပျဉ်းမနားမြို့နယ်", "Nay Pyi Taw", "NPT", 6000],
].map(([township, zone, zoneCode, baseFee]) => ({
  township,
  zone,
  zoneCode,
  baseFee,
}));

const TARIFF_ROWS: TariffRow[] = SOURCE_TARIFFS.flatMap((row) => [
  {
    ...row,
    customerTier: "STANDARD" as Tier,
    includedKg: 3,
    extraPerKg: 500,
    highwayDropoffFee: 3000,
  },
  {
    ...row,
    customerTier: "ROYAL" as Tier,
    includedKg: 5,
    extraPerKg: 500,
    highwayDropoffFee: 3000,
  },
]);

function calculateTariff(row: TariffRow, weightKg: number, highwayDropoff: boolean) {
  const chargeableWeight = Math.ceil(Math.max(0, weightKg || 0));
  const extraKg = Math.max(0, chargeableWeight - row.includedKg);
  const weightSurcharge = extraKg * row.extraPerKg;
  const highwayFee = highwayDropoff ? row.highwayDropoffFee : 0;
  const total = row.baseFee + weightSurcharge + highwayFee;

  return {
    chargeableWeight,
    extraKg,
    weightSurcharge,
    highwayFee,
    total,
  };
}

export default function TariffMasterGoLivePage() {
  const [search, setSearch] = useState("");
  const [township, setTownship] = useState("တာမွေ");
  const [tier, setTier] = useState<Tier>("STANDARD");
  const [weightKg, setWeightKg] = useState(1.5);
  const [highwayDropoff, setHighwayDropoff] = useState(false);

  const rows = TARIFF_ROWS;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter((row) => {
      const text = `${row.township} ${row.zone} ${row.zoneCode} ${row.customerTier}`.toLowerCase();
      return !q || text.includes(q);
    });
  }, [rows, search]);

  const selected = useMemo(() => {
    return (
      rows.find((row) => row.township === township && row.customerTier === tier) ||
      rows.find((row) => row.customerTier === tier) ||
      rows[0]
    );
  }, [township, tier, rows]);

  const quote = calculateTariff(selected, weightKg, highwayDropoff);

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-3xl font-black text-slate-950">Tariff Master</h1>
            <p className="mt-1 text-slate-500">
              Go-live township delivery charges with Standard/Royal weight rules.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 shadow-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </section>

        <section className="grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Township Rows</p>
            <p className="mt-3 text-3xl font-black text-slate-950">{SOURCE_TARIFFS.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Tariff Rows</p>
            <p className="mt-3 text-3xl font-black text-slate-950">{rows.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Base Range</p>
            <p className="mt-3 text-3xl font-black text-slate-950">3,000–6,000</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Extra / KG</p>
            <p className="mt-3 text-3xl font-black text-slate-950">500</p>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-blue-700" />
            <h2 className="text-xl font-black text-slate-950">Quick Quote Calculator</h2>
          </div>

          <div className="grid gap-4 md:grid-cols-5">
            <div>
              <label className="text-xs font-black uppercase text-slate-500">Township</label>
              <select
                value={township}
                onChange={(e) => setTownship(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {SOURCE_TARIFFS.map((row) => (
                  <option key={`${row.zoneCode}-${row.township}`} value={row.township}>
                    {row.township} — {row.zone}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-black uppercase text-slate-500">Tier</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as Tier)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="STANDARD">Standard — 3kg</option>
                <option value="ROYAL">Royal — 5kg</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-black uppercase text-slate-500">Weight KG</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>

            <label className="mt-6 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={highwayDropoff}
                onChange={(e) => setHighwayDropoff(e.target.checked)}
              />
              Highway / bus drop-off +3,000
            </label>

            <div className="rounded-2xl bg-blue-700 p-4 text-white">
              <p className="text-xs font-black uppercase opacity-80">Total</p>
              <p className="mt-1 text-3xl font-black">{quote.total.toLocaleString()} MMK</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm md:grid-cols-5">
            <p><b>Base:</b> {selected.baseFee.toLocaleString()} MMK</p>
            <p><b>Allowance:</b> {selected.includedKg} kg</p>
            <p><b>Chargeable:</b> {quote.chargeableWeight} kg</p>
            <p><b>Extra:</b> {quote.extraKg} kg × 500</p>
            <p><b>Drop-off:</b> {quote.highwayFee.toLocaleString()} MMK</p>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <h2 className="text-xl font-black text-slate-950">Tariff Master Table</h2>

            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search township, zone, tier..."
                className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Township</th>
                  <th className="px-4 py-3">Zone</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3 text-right">Base Charge</th>
                  <th className="px-4 py-3 text-right">Included KG</th>
                  <th className="px-4 py-3 text-right">Extra / KG</th>
                  <th className="px-4 py-3 text-right">Highway Drop-off</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={`${row.zoneCode}-${row.township}-${row.customerTier}`} className="border-b">
                    <td className="px-4 py-3 font-bold">{row.township}</td>
                    <td className="px-4 py-3">{row.zone}</td>
                    <td className="px-4 py-3">{row.customerTier}</td>
                    <td className="px-4 py-3 text-right font-black">{row.baseFee.toLocaleString()} MMK</td>
                    <td className="px-4 py-3 text-right">{row.includedKg}</td>
                    <td className="px-4 py-3 text-right">{row.extraPerKg.toLocaleString()} MMK</td>
                    <td className="px-4 py-3 text-right">{row.highwayDropoffFee.toLocaleString()} MMK</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-700">
                        active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
