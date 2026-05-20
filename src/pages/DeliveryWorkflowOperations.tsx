// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Map,
  Play,
  RefreshCw,
  Route,
  Search,
  Truck,
  UserPlus,
  XCircle,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type WayplanRow = {
  id: string;
  wayplan_no: string;
  route_name: string;
  planned_date: string;
  status: string;
  total_stops: number;
  total_cod: number;
  google_maps_url: string;
  assigned_rider_name: string;
  assigned_driver_name: string;
  assigned_helper_name: string;
  assigned_vehicle_plate: string;
  dispatcher_note: string;
  updated_at: string;
};

type StopPreviewRow = {
  id: string;
  wayplan_id: string;
  stop_seq: number;
  tracking_no: string;
  merchant_name: string;
  receiver_name: string;
  receiver_phone: string;
  township: string;
  address: string;
  cod_amount: number;
  delivery_fee: number;
  status: string;
  rider_name: string;
  google_maps_url: string;
};

type Snapshot = {
  summary: {
    routes: number;
    stops: number;
    total_cod: number;
    selected_stops: number;
  };
  wayplans: WayplanRow[];
  preview_stops: StopPreviewRow[];
  generated_at: string;
};

const EMPTY: Snapshot = {
  summary: {
    routes: 0,
    stops: 0,
    total_cod: 0,
    selected_stops: 0,
  },
  wayplans: [],
  preview_stops: [],
  generated_at: '',
};

function formatMoney(value: number | string | null | undefined) {
  return `${Number(value || 0).toLocaleString()} MMK`;
}

function StatusBadge({ status }: { status: string }) {
  const normalized = (status || 'draft').toLowerCase();

  if (['completed', 'delivered', 'resolved'].includes(normalized)) {
    return <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{normalized}</span>;
  }

  if (['assigned', 'in_progress', 'in_transit', 'out_for_delivery'].includes(normalized)) {
    return <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">{normalized}</span>;
  }

  if (['failed', 'exception', 'cancelled'].includes(normalized)) {
    return <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">{normalized}</span>;
  }

  return <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{normalized}</span>;
}

function StatCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-3 text-3xl font-black text-slate-950">{value}</p>
    </div>
  );
}

export default function DeliveryWorkflowOperations() {
  const navigate = useNavigate();

  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [activeTab, setActiveTab] = useState<'wayplans' | 'preview'>('wayplans');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedWayplan, setSelectedWayplan] = useState<WayplanRow | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadWorkflow(dateOverride = selectedDate) {
    setLoading(true);
    setError('');

    const { data, error: rpcError } = await supabase.rpc('be_delivery_workflow_snapshot' as any, {
      p_planned_date: dateOverride || null,
    } as any);

    if (rpcError) {
      setError(rpcError.message);
      setSnapshot(EMPTY);
    } else {
      setSnapshot((data || EMPTY) as Snapshot);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadWorkflow('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredWayplans = useMemo(() => {
    const q = search.trim().toLowerCase();

    return (snapshot.wayplans || []).filter((wayplan) => {
      if (!q) return true;

      return [
        wayplan.wayplan_no,
        wayplan.route_name,
        wayplan.status,
        wayplan.assigned_rider_name,
        wayplan.assigned_driver_name,
        wayplan.assigned_helper_name,
        wayplan.assigned_vehicle_plate,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.wayplans, search]);

  const previewStops = useMemo(() => {
    const rows = selectedWayplan
      ? snapshot.preview_stops.filter((stop) => stop.wayplan_id === selectedWayplan.id)
      : snapshot.preview_stops;

    const q = search.trim().toLowerCase();

    if (!q) return rows;

    return rows.filter((stop) =>
      [
        stop.tracking_no,
        stop.merchant_name,
        stop.receiver_name,
        stop.receiver_phone,
        stop.township,
        stop.address,
        stop.status,
        stop.rider_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [snapshot.preview_stops, selectedWayplan, search]);

  async function generateWayplans() {
    const plannedDate = selectedDate || new Date().toISOString().slice(0, 10);
    const confirmed = window.confirm(`Generate/rebuild draft wayplans for ${plannedDate}?`);

    if (!confirmed) return;

    setActionLoading('generate');
    setError('');
    setMessage('');

    const { data, error: rpcError } = await supabase.rpc('be_delivery_generate_wayplans_wrapper' as any, {
      p_planned_date: plannedDate,
      p_source_file: 'BE_MasterData_April.xlsx',
      p_replace_draft: true,
    } as any);

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setSnapshot((data || EMPTY) as Snapshot);
      setSelectedDate(plannedDate);
      setMessage('Wayplans generated/refreshed successfully.');
    }

    setActionLoading('');
  }

  function previewWayplan(wayplan: WayplanRow) {
    setSelectedWayplan(wayplan);
    setActiveTab('preview');
    setMessage(`Previewing stops for ${wayplan.wayplan_no}.`);
    setError('');
  }

  function openWayplan(wayplan: WayplanRow) {
    navigate(`/delivery-workflow/${wayplan.id}`);
  }

  async function assignWayplan(wayplan: WayplanRow) {
    const riderName = window.prompt('Rider name', wayplan.assigned_rider_name || '');
    if (riderName === null) return;

    const driverName = window.prompt('Driver name, optional', wayplan.assigned_driver_name || '') || '';
    const helperName = window.prompt('Helper name, optional', wayplan.assigned_helper_name || '') || '';
    const vehiclePlate = window.prompt('Vehicle plate, optional', wayplan.assigned_vehicle_plate || '') || '';
    const note = window.prompt('Assignment note, optional', wayplan.dispatcher_note || '') || '';

    setActionLoading(`${wayplan.id}-assign`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_delivery_assign_wayplan' as any, {
      p_wayplan_id: wayplan.id,
      p_rider_name: riderName,
      p_driver_name: driverName,
      p_helper_name: helperName,
      p_vehicle_plate: vehiclePlate,
      p_note: note,
    } as any);

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${wayplan.wayplan_no} assignment saved.`);
      await loadWorkflow();
    }

    setActionLoading('');
  }

  async function setWayplanStatus(wayplan: WayplanRow, status: string) {
    const note = window.prompt(`Note for ${status}, optional`, '') || '';

    setActionLoading(`${wayplan.id}-${status}`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_delivery_set_wayplan_status' as any, {
      p_wayplan_id: wayplan.id,
      p_status: status,
      p_note: note,
    } as any);

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${wayplan.wayplan_no} changed to ${status}.`);
      await loadWorkflow();
    }

    setActionLoading('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="text-3xl font-black text-slate-950">Delivery Workflow Operations</h1>
          <p className="mt-1 text-slate-500">
            Generate wayplans, assign coverage, preview stops and open detailed route screens.
          </p>
          {snapshot.generated_at && (
            <p className="mt-1 text-xs text-slate-400">
              Last loaded: {new Date(snapshot.generated_at).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="date"
            value={selectedDate}
            onChange={(event) => {
              const date = event.target.value;
              setSelectedDate(date);
              loadWorkflow(date);
            }}
            className="w-full sm:w-44"
          />

          <Button variant="outline" onClick={() => loadWorkflow()} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Refresh
          </Button>

          <Button onClick={generateWayplans} disabled={!!actionLoading}>
            {actionLoading === 'generate' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Route className="mr-2 h-4 w-4" />}
            Generate Wayplans
          </Button>
        </div>
      </div>

      {(message || error) && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            error
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {error || message}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Routes" value={snapshot.summary.routes} />
        <StatCard title="Stops" value={snapshot.summary.stops} />
        <StatCard title="Total COD" value={formatMoney(snapshot.summary.total_cod)} />
        <StatCard title="Selected Stops" value={snapshot.summary.selected_stops} />
      </div>

      <div className="relative max-w-2xl">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search wayplan, route, stop, customer, phone..."
          className="pl-10"
        />
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
        {[
          ['wayplans', 'Wayplans'],
          ['preview', 'Route Stops Preview'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id as any)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'wayplans' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-4">
            <h2 className="text-lg font-black">Wayplans</h2>
            <p className="text-sm text-slate-500">Preview opens inline stops. Open goes to the dedicated route detail screen.</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Wayplan</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Stops</th>
                  <th className="px-4 py-3">COD</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                      Loading delivery workflow...
                    </td>
                  </tr>
                ) : filteredWayplans.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      No wayplans found. Click Generate Wayplans or clear the date filter.
                    </td>
                  </tr>
                ) : (
                  filteredWayplans.map((wayplan) => (
                    <tr key={wayplan.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono font-bold">{wayplan.wayplan_no}</td>
                      <td className="px-4 py-3">{wayplan.route_name}</td>
                      <td className="px-4 py-3">{wayplan.planned_date ? new Date(wayplan.planned_date).toLocaleDateString() : '-'}</td>
                      <td className="px-4 py-3">{wayplan.total_stops}</td>
                      <td className="px-4 py-3 font-semibold">{formatMoney(wayplan.total_cod)}</td>
                      <td className="px-4 py-3">
                        <div className="text-xs">
                          <div>Rider: {wayplan.assigned_rider_name || '-'}</div>
                          <div>Driver: {wayplan.assigned_driver_name || '-'}</div>
                          <div>Helper: {wayplan.assigned_helper_name || '-'}</div>
                          <div>Vehicle: {wayplan.assigned_vehicle_plate || '-'}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={wayplan.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => previewWayplan(wayplan)}>
                            <Eye className="mr-1 h-3 w-3" />
                            Preview
                          </Button>
                          <Button size="sm" onClick={() => openWayplan(wayplan)}>
                            <Map className="mr-1 h-3 w-3" />
                            Open
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => assignWayplan(wayplan)} disabled={!!actionLoading}>
                            <UserPlus className="mr-1 h-3 w-3" />
                            Assign
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setWayplanStatus(wayplan, 'in_progress')} disabled={!!actionLoading}>
                            <Play className="mr-1 h-3 w-3" />
                            Start
                          </Button>
                          <Button size="sm" onClick={() => setWayplanStatus(wayplan, 'completed')} disabled={!!actionLoading}>
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Complete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'preview' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center">
            <div>
              <h2 className="text-lg font-black">Route Stops Preview</h2>
              <p className="text-sm text-slate-500">
                {selectedWayplan ? `${selectedWayplan.wayplan_no} · ${selectedWayplan.route_name}` : 'Showing latest stops across wayplans.'}
              </p>
            </div>
            {selectedWayplan && (
              <Button onClick={() => openWayplan(selectedWayplan)}>
                <Map className="mr-2 h-4 w-4" />
                Open Full Detail
              </Button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Seq</th>
                  <th className="px-4 py-3">Tracking</th>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Receiver</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Township</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">COD</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>

              <tbody>
                {previewStops.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      No stop preview rows found. Open the wayplan for full detail or regenerate wayplans.
                    </td>
                  </tr>
                ) : (
                  previewStops.map((stop) => (
                    <tr key={stop.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">{stop.stop_seq || '-'}</td>
                      <td className="px-4 py-3 font-mono font-bold">{stop.tracking_no || '-'}</td>
                      <td className="px-4 py-3">{stop.merchant_name || '-'}</td>
                      <td className="px-4 py-3">{stop.receiver_name || '-'}</td>
                      <td className="px-4 py-3">{stop.receiver_phone || '-'}</td>
                      <td className="px-4 py-3">{stop.township || '-'}</td>
                      <td className="max-w-sm truncate px-4 py-3">{stop.address || '-'}</td>
                      <td className="px-4 py-3 font-semibold">{formatMoney(stop.cod_amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={stop.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
