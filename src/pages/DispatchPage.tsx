// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Map,
  RefreshCw,
  Route,
  Search,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type RosterRow = {
  staff_key: string;
  name: string;
  role: string;
  zone: string;
  status: string;
  phone?: string;
  current_jobs: number;
};

type RouteRow = {
  id: string;
  wayplan_no: string;
  route_name: string;
  planned_date: string;
  status: string;
  total_stops: number;
  total_cod: number;
  assigned_rider_name: string;
  assigned_driver_name: string;
  assigned_helper_name: string;
  assigned_vehicle_plate: string;
  dispatcher_note: string;
  google_maps_url: string;
  updated_at: string;
};

type HistoryRow = {
  id: string;
  wayplan_no: string;
  route_name: string;
  staff_name: string;
  staff_role: string;
  action: string;
  note: string;
  created_at: string;
};

type Snapshot = {
  summary: {
    active_routes: number;
    total_stops: number;
    completed_routes: number;
    over_capacity: number;
  };
  roster: RosterRow[];
  routes: RouteRow[];
  history: HistoryRow[];
  generated_at: string;
};

const EMPTY: Snapshot = {
  summary: { active_routes: 0, total_stops: 0, completed_routes: 0, over_capacity: 0 },
  roster: [],
  routes: [],
  history: [],
  generated_at: '',
};

function StatCard({ title, value, icon: Icon, tone }: {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'blue' | 'green' | 'amber';
}) {
  const toneMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-black text-slate-950">{value}</p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${toneMap[tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || 'draft').toLowerCase();

  if (s === 'completed') {
    return <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">Completed</span>;
  }

  if (s === 'in_progress') {
    return <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">In Progress</span>;
  }

  if (s === 'assigned') {
    return <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">Assigned</span>;
  }

  return <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{s}</span>;
}

export default function DispatchPage() {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [activeTab, setActiveTab] = useState<'roster' | 'routes' | 'reassignments'>('roster');
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<RosterRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadDispatch() {
    setLoading(true);
    setError('');

    const { data, error: rpcError } = await supabase.rpc('be_dispatch_center_snapshot' as any);

    if (rpcError) {
      setError(rpcError.message);
      setSnapshot(EMPTY);
    } else {
      setSnapshot((data || EMPTY) as Snapshot);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadDispatch();
  }, []);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();

    return snapshot.roster.filter((person) => {
      if (roleFilter !== 'all' && person.role !== roleFilter) return false;
      if (!q) return true;

      return [person.name, person.role, person.zone, person.status, person.phone]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.roster, roleFilter, search]);

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();

    return snapshot.routes.filter((route) => {
      if (!q) return true;

      return [
        route.wayplan_no,
        route.route_name,
        route.status,
        route.assigned_rider_name,
        route.assigned_driver_name,
        route.assigned_helper_name,
        route.assigned_vehicle_plate,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.routes, search]);

  async function assignRoute(person?: RosterRow, route?: RouteRow) {
    const staff = person || selectedStaff;

    if (!staff) {
      setError('Please select a rider/driver/helper first.');
      return;
    }

    let targetRoute = route;

    if (!targetRoute) {
      const routeChoice =
        selectedRouteId ||
        window.prompt(`Enter Wayplan No. for ${staff.name}`, snapshot.routes[0]?.wayplan_no || '') ||
        '';

      targetRoute = snapshot.routes.find(
        (item) =>
          item.id === routeChoice ||
          item.wayplan_no.toLowerCase() === routeChoice.toLowerCase() ||
          item.route_name.toLowerCase().includes(routeChoice.toLowerCase()),
      );
    }

    if (!targetRoute) {
      setError('Route not found. Open Routes tab and choose a valid route.');
      return;
    }

    const vehiclePlate = window.prompt('Vehicle plate number, optional', targetRoute.assigned_vehicle_plate || '') || '';
    const note = window.prompt('Dispatch note, optional', '') || '';

    setActionLoading(`${staff.staff_key}-${targetRoute.id}`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_dispatch_assign_route' as any, {
      p_wayplan_id: targetRoute.id,
      p_staff_name: staff.name,
      p_staff_role: staff.role,
      p_vehicle_plate: vehiclePlate,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${targetRoute.wayplan_no} assigned to ${staff.name}.`);
      setSelectedStaff(null);
      setSelectedRouteId('');
      await loadDispatch();
    }

    setActionLoading('');
  }

  async function unassignRoute(route: RouteRow) {
    const role = window.prompt('Unassign which role? rider / driver / helper / all', 'all') || 'all';
    const note = window.prompt('Reason, optional', '') || '';

    setActionLoading(`${route.id}-unassign`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_dispatch_unassign_route' as any, {
      p_wayplan_id: route.id,
      p_staff_role: role,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${route.wayplan_no} unassigned.`);
      await loadDispatch();
    }

    setActionLoading('');
  }

  async function setRouteStatus(route: RouteRow, status: string) {
    const note = window.prompt(`Note for ${status}, optional`, '') || '';

    setActionLoading(`${route.id}-${status}`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_dispatch_set_route_status' as any, {
      p_wayplan_id: route.id,
      p_status: status,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${route.wayplan_no} set to ${status}.`);
      await loadDispatch();
    }

    setActionLoading('');
  }

  function openRouteDetail(route: RouteRow) {
    window.location.hash = `/delivery-workflow/${route.id}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="text-3xl font-black text-slate-950">Dispatch Center</h1>
          <p className="mt-1 text-slate-500">Route assignment and rider/driver/helper management</p>
          {snapshot.generated_at && (
            <p className="mt-1 text-xs text-slate-400">Last loaded: {new Date(snapshot.generated_at).toLocaleString()}</p>
          )}
        </div>

        <Button variant="outline" onClick={loadDispatch} disabled={loading}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      {(message || error) && (
        <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {error || message}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Active Routes" value={snapshot.summary.active_routes} icon={Truck} tone="blue" />
        <StatCard title="Total Stops" value={snapshot.summary.total_stops} icon={Users} tone="blue" />
        <StatCard title="Completed Routes" value={snapshot.summary.completed_routes} icon={CheckCircle2} tone="green" />
        <StatCard title="Over-Capacity" value={snapshot.summary.over_capacity} icon={Clock} tone="amber" />
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
        {[['roster', 'Roster'], ['routes', 'Routes'], ['reassignments', 'Reassignments']].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id as any)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${activeTab === id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search dispatch data..." className="pl-10" />
          </div>

          <div className="flex flex-wrap gap-2">
            {activeTab === 'roster' && (
              <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="all">All Roles</option>
                <option value="rider">Rider</option>
                <option value="driver">Driver</option>
                <option value="helper">Helper</option>
              </select>
            )}

            {selectedStaff && (
              <select value={selectedRouteId} onChange={(event) => setSelectedRouteId(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select route for {selectedStaff.name}</option>
                {snapshot.routes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.wayplan_no} · {route.route_name}
                  </option>
                ))}
              </select>
            )}

            {selectedStaff && (
              <Button onClick={() => assignRoute()} disabled={!!actionLoading}>
                <UserPlus className="mr-2 h-4 w-4" />
                Confirm Assign
              </Button>
            )}
          </div>
        </div>

        {activeTab === 'roster' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Zone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Current Jobs</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500"><Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />Loading dispatch roster...</td></tr>
                ) : filteredRoster.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">No rider/driver/helper found.</td></tr>
                ) : (
                  filteredRoster.map((person) => (
                    <tr key={`${person.staff_key}-${person.role}`} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-bold">{person.name}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold capitalize">{person.role}</span></td>
                      <td className="px-4 py-3">{person.zone || '-'}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{person.status || 'active'}</span></td>
                      <td className="px-4 py-3">{person.current_jobs || 0}</td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant={selectedStaff?.staff_key === person.staff_key ? 'default' : 'outline'}
                          disabled={!!actionLoading}
                          onClick={() => {
                            setSelectedStaff(person);
                            setMessage(`Selected ${person.name}. Choose a route and click Confirm Assign.`);
                            setError('');
                          }}
                        >
                          <UserPlus className="mr-2 h-4 w-4" />
                          Assign Route
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'routes' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Wayplan</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Stops</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoutes.map((route) => (
                  <tr key={route.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono font-bold">{route.wayplan_no}</td>
                    <td className="px-4 py-3">{route.route_name}</td>
                    <td className="px-4 py-3">{route.planned_date || '-'}</td>
                    <td className="px-4 py-3">{route.total_stops}</td>
                    <td className="px-4 py-3"><div className="text-xs"><div>Rider: {route.assigned_rider_name || '-'}</div><div>Driver: {route.assigned_driver_name || '-'}</div><div>Helper: {route.assigned_helper_name || '-'}</div></div></td>
                    <td className="px-4 py-3">{route.assigned_vehicle_plate || '-'}</td>
                    <td className="px-4 py-3"><StatusBadge status={route.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => openRouteDetail(route)}><Map className="mr-1 h-3 w-3" />Open</Button>
                        <Button size="sm" variant="outline" disabled={!!actionLoading} onClick={() => setRouteStatus(route, 'in_progress')}><Route className="mr-1 h-3 w-3" />Start</Button>
                        <Button size="sm" disabled={!!actionLoading} onClick={() => setRouteStatus(route, 'completed')}><CheckCircle2 className="mr-1 h-3 w-3" />Complete</Button>
                        <Button size="sm" variant="destructive" disabled={!!actionLoading} onClick={() => unassignRoute(route)}><XCircle className="mr-1 h-3 w-3" />Unassign</Button>
                      </div>
                    </td>
                  </tr>
                ))}

                {!loading && filteredRoutes.length === 0 && (
                  <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">No routes found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'reassignments' && (
          <div className="space-y-3">
            {snapshot.history.length === 0 ? (
              <div className="py-12 text-center text-slate-500">No reassignment history found.</div>
            ) : (
              snapshot.history.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-col justify-between gap-2 md:flex-row">
                    <div>
                      <p className="font-bold">{item.wayplan_no} · {item.route_name}</p>
                      <p className="text-sm text-slate-500">{item.action} {item.staff_name ? `→ ${item.staff_name}` : ''} {item.staff_role ? `(${item.staff_role})` : ''}</p>
                      {item.note && <p className="mt-1 text-xs text-slate-400">{item.note}</p>}
                    </div>
                    <div className="text-xs text-slate-400">{new Date(item.created_at).toLocaleString()}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
