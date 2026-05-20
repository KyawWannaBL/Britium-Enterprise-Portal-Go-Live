// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Box,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

type Summary = {
  total_shipments: number;
  total_delivered: number;
  failed: number;
  pending: number;
  success_rate: number;
  on_time_rate: number;
  avg_delivery_hours: number;
  revenue: number;
  cod: number;
  delivery_change: number;
  revenue_change: number;
  parcels_in_hub: number;
  outbound_ready: number;
  warehouse_exceptions: number;
  settlement_batches: number;
  settlement_amount: number;
  pending_settlements: number;
};

type AnalyticsSnapshot = {
  period_days: number;
  summary: Summary;
  delivery_trend: Array<Record<string, any>>;
  revenue_trend: Array<Record<string, any>>;
  driver_performance: Array<Record<string, any>>;
  top_merchants: Array<Record<string, any>>;
  township_breakdown: Array<Record<string, any>>;
  status_breakdown: Array<Record<string, any>>;
  warehouse: {
    parcels_in_hub: number;
    outbound_ready: number;
    exceptions: number;
    warehouses: Array<Record<string, any>>;
  };
  generated_at: string;
};

const EMPTY: AnalyticsSnapshot = {
  period_days: 7,
  summary: {
    total_shipments: 0,
    total_delivered: 0,
    failed: 0,
    pending: 0,
    success_rate: 0,
    on_time_rate: 0,
    avg_delivery_hours: 0,
    revenue: 0,
    cod: 0,
    delivery_change: 0,
    revenue_change: 0,
    parcels_in_hub: 0,
    outbound_ready: 0,
    warehouse_exceptions: 0,
    settlement_batches: 0,
    settlement_amount: 0,
    pending_settlements: 0,
  },
  delivery_trend: [],
  revenue_trend: [],
  driver_performance: [],
  top_merchants: [],
  township_breakdown: [],
  status_breakdown: [],
  warehouse: {
    parcels_in_hub: 0,
    outbound_ready: 0,
    exceptions: 0,
    warehouses: [],
  },
  generated_at: '',
};

const tabs = ['overview', 'revenue', 'drivers', 'warehouse'] as const;

function formatNumber(value: number | string | null | undefined) {
  return Number(value || 0).toLocaleString();
}

function formatMoney(value: number | string | null | undefined) {
  return `${Number(value || 0).toLocaleString()} MMK`;
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  change,
  money,
}: {
  title: string;
  value: number | string;
  subtitle: string;
  icon: any;
  change?: number;
  money?: boolean;
}) {
  const positive = Number(change || 0) >= 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Icon className="h-5 w-5" />
        </div>

        {typeof change === 'number' && (
          <div
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
              positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
            }`}
          >
            {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(change)}%
          </div>
        )}
      </div>

      <div className="mt-6">
        <p className="text-3xl font-black text-slate-950">
          {money ? formatMoney(value) : formatNumber(value)}
        </p>
        <p className="mt-2 font-bold text-slate-700">{title}</p>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-5 text-lg font-black text-slate-950">{title}</h2>
      <div className="h-80">{children}</div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(7);
  const [tab, setTab] = useState<(typeof tabs)[number]>('overview');
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAnalytics(nextDays = days) {
    setLoading(true);
    setError('');

    const { data, error: rpcError } = await supabase.rpc('be_analytics_snapshot' as any, {
      p_days: nextDays,
    });

    if (rpcError) {
      setError(rpcError.message);
      setSnapshot(EMPTY);
    } else {
      setSnapshot((data || EMPTY) as AnalyticsSnapshot);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadAnalytics(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const deliveryTrend = useMemo(
    () =>
      (snapshot.delivery_trend || []).map((row) => ({
        ...row,
        label: String(row.day || '').slice(5),
        shipments: Number(row.shipments || 0),
        delivered: Number(row.delivered || 0),
        revenue: Number(row.revenue || 0),
        cod: Number(row.cod || 0),
      })),
    [snapshot.delivery_trend],
  );

  const driverRows = useMemo(
    () =>
      (snapshot.driver_performance || []).map((row) => ({
        ...row,
        shipments: Number(row.shipments || 0),
        delivered: Number(row.delivered || 0),
        failed: Number(row.failed || 0),
        success_rate: Number(row.success_rate || 0),
        cod: Number(row.cod || 0),
      })),
    [snapshot.driver_performance],
  );

  const warehouseRows = snapshot.warehouse?.warehouses || [];
  const summary = snapshot.summary || EMPTY.summary;

  function exportCsv() {
    const rows = [
      ['Metric', 'Value'],
      ['Period Days', days],
      ['Total Shipments', summary.total_shipments],
      ['Total Delivered', summary.total_delivered],
      ['Success Rate', `${summary.success_rate}%`],
      ['On-Time Rate', `${summary.on_time_rate}%`],
      ['Avg Delivery Hours', summary.avg_delivery_hours],
      ['Revenue', summary.revenue],
      ['COD', summary.cod],
      ['Parcels In Hub', summary.parcels_in_hub],
      ['Outbound Ready', summary.outbound_ready],
      ['Warehouse Exceptions', summary.warehouse_exceptions],
    ];

    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `britium-analytics-${days}-days.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="text-3xl font-black text-slate-950">Analytics</h1>
          <p className="mt-1 text-slate-500">Performance insights and business intelligence</p>
          {snapshot.generated_at && (
            <p className="mt-1 text-xs text-slate-400">
              Last loaded: {new Date(snapshot.generated_at).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={() => loadAnalytics(days)} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[7, 30, 90].map((value) => (
          <Button
            key={value}
            variant={days === value ? 'default' : 'outline'}
            onClick={() => setDays(value)}
          >
            Last {value} Days
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-xl px-4 py-2 text-sm font-bold capitalize transition ${
              tab === item ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard
              title="Total Delivered"
              value={summary.total_delivered}
              subtitle="parcels"
              icon={Box}
              change={summary.delivery_change}
            />
            <StatCard
              title="Success Rate"
              value={`${summary.success_rate}%`}
              subtitle="delivery success"
              icon={CheckCircle2}
            />
            <StatCard
              title="On-Time Rate"
              value={`${summary.on_time_rate}%`}
              subtitle="on-time deliveries"
              icon={Clock}
            />
            <StatCard
              title="Avg Delivery Time"
              value={`${summary.avg_delivery_hours}h`}
              subtitle="hours"
              icon={Truck}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard title="Delivery Trend">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={deliveryTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="shipments" stroke="currentColor" strokeWidth={2} />
                  <Line type="monotone" dataKey="delivered" stroke="currentColor" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Revenue Trend">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={deliveryTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis tickFormatter={(value) => `${Number(value) / 1000000}M`} />
                  <Tooltip formatter={(value) => formatMoney(value as number)} />
                  <Area type="monotone" dataKey="revenue" stroke="currentColor" fill="currentColor" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}

      {tab === 'revenue' && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard title="Revenue" value={summary.revenue} subtitle="delivery revenue" icon={TrendingUp} change={summary.revenue_change} money />
            <StatCard title="COD Total" value={summary.cod} subtitle="COD / collect amount" icon={CheckCircle2} money />
            <StatCard title="Settlement Amount" value={summary.settlement_amount} subtitle="settlement batches" icon={Users} money />
            <StatCard title="Pending Settlements" value={summary.pending_settlements} subtitle="waiting action" icon={Clock} />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard title="Revenue vs COD">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deliveryTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis tickFormatter={(value) => `${Number(value) / 1000000}M`} />
                  <Tooltip formatter={(value) => formatMoney(value as number)} />
                  <Bar dataKey="revenue" fill="currentColor" />
                  <Bar dataKey="cod" fill="currentColor" fillOpacity={0.35} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Top Merchants">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(snapshot.top_merchants || []).slice(0, 10)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="merchant" width={130} />
                  <Tooltip formatter={(value) => formatNumber(value as number)} />
                  <Bar dataKey="shipments" fill="currentColor" />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}

      {tab === 'drivers' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-xl font-black">Driver / Rider Performance</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Rider / Driver</th>
                  <th className="px-4 py-3">Shipments</th>
                  <th className="px-4 py-3">Delivered</th>
                  <th className="px-4 py-3">Failed</th>
                  <th className="px-4 py-3">Success Rate</th>
                  <th className="px-4 py-3">COD</th>
                </tr>
              </thead>
              <tbody>
                {driverRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      No driver performance data found.
                    </td>
                  </tr>
                ) : (
                  driverRows.map((row) => (
                    <tr key={row.rider} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-bold">{row.rider || 'Unassigned'}</td>
                      <td className="px-4 py-3">{formatNumber(row.shipments)}</td>
                      <td className="px-4 py-3">{formatNumber(row.delivered)}</td>
                      <td className="px-4 py-3">{formatNumber(row.failed)}</td>
                      <td className="px-4 py-3">{row.success_rate}%</td>
                      <td className="px-4 py-3">{formatMoney(row.cod)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'warehouse' && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard title="Parcels In Hub" value={summary.parcels_in_hub} subtitle="storage / received" icon={Warehouse} />
            <StatCard title="Outbound Ready" value={summary.outbound_ready} subtitle="ready or dispatched" icon={Truck} />
            <StatCard title="Exceptions" value={summary.warehouse_exceptions} subtitle="warehouse issues" icon={Clock} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="text-xl font-black">Warehouse Breakdown</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Warehouse</th>
                    <th className="px-4 py-3">Parcels</th>
                    <th className="px-4 py-3">In Storage</th>
                    <th className="px-4 py-3">Outbound</th>
                    <th className="px-4 py-3">Exceptions</th>
                  </tr>
                </thead>
                <tbody>
                  {warehouseRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                        No warehouse analytics data found.
                      </td>
                    </tr>
                  ) : (
                    warehouseRows.map((row) => (
                      <tr key={row.warehouse} className="border-t border-slate-100">
                        <td className="px-4 py-3 font-bold">{row.warehouse}</td>
                        <td className="px-4 py-3">{formatNumber(row.parcels)}</td>
                        <td className="px-4 py-3">{formatNumber(row.in_storage)}</td>
                        <td className="px-4 py-3">{formatNumber(row.outbound)}</td>
                        <td className="px-4 py-3">{formatNumber(row.exceptions)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
