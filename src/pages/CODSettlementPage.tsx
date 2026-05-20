// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Flag,
  Loader2,
  RefreshCw,
  Search,
  WalletCards,
  XCircle,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type CodDelivery = {
  id: string;
  tracking_no: string;
  receiver_name: string;
  receiver_phone: string;
  rider_name: string;
  cod_amount: number;
  cod_status: string;
  collected_at: string | null;
  note: string | null;
  batch_id: string;
};

type CodBatch = {
  id: string;
  batch_no: string;
  batch_name: string;
  status: string;
  total_deliveries: number;
  total_amount: number;
  selected_amount: number;
  note: string | null;
  head_office_note: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

type CodItem = {
  id: string;
  batch_id: string;
  shipment_id: string;
  tracking_no: string;
  receiver_name: string;
  receiver_phone: string;
  rider_name: string;
  cod_amount: number;
  item_status: string;
  collected_at: string | null;
  settled_at: string | null;
  note: string | null;
};

type CodFlag = {
  id: string;
  shipment_id: string | null;
  batch_id: string | null;
  tracking_no: string | null;
  reason: string;
  severity: string;
  status: string;
  note: string | null;
  created_at: string;
  resolved_at: string | null;
};

type Snapshot = {
  summary: {
    pending_deliveries: number;
    pending_amount: number;
    open_batches: number;
    batch_amount: number;
    open_flags: number;
  };
  pending: CodDelivery[];
  batches: CodBatch[];
  items: CodItem[];
  flags: CodFlag[];
  generated_at: string;
};

const EMPTY: Snapshot = {
  summary: {
    pending_deliveries: 0,
    pending_amount: 0,
    open_batches: 0,
    batch_amount: 0,
    open_flags: 0,
  },
  pending: [],
  batches: [],
  items: [],
  flags: [],
  generated_at: '',
};

function formatMmk(value: number | string | null | undefined) {
  const amount = Number(value || 0);
  return `${amount.toLocaleString()} MMK`;
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || 'pending').toLowerCase();

  if (['paid', 'settled', 'approved', 'reconciled'].includes(s)) {
    return <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{s}</span>;
  }

  if (['flagged', 'rejected', 'failed'].includes(s)) {
    return <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">{s}</span>;
  }

  if (['submitted', 'review'].includes(s)) {
    return <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">{s}</span>;
  }

  return <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">{s}</span>;
}

function StatCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-slate-500">{title}</p>
      <p className="mt-2 text-3xl font-black text-slate-950">{value}</p>
    </div>
  );
}

export default function CODSettlementPage() {
  const [activeTab, setActiveTab] = useState<'queue' | 'batches' | 'flags'>('queue');
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadSnapshot() {
    setLoading(true);
    setError('');

    const { data, error: rpcError } = await supabase.rpc('be_cod_settlement_snapshot' as any, {
      p_search: search || null,
    });

    if (rpcError) {
      setError(rpcError.message);
      setSnapshot(EMPTY);
    } else {
      setSnapshot((data || EMPTY) as Snapshot);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadSnapshot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedDeliveries = useMemo(
    () => snapshot.pending.filter((row) => selectedIds.includes(row.id)),
    [snapshot.pending, selectedIds],
  );

  const selectedTotal = useMemo(
    () => selectedDeliveries.reduce((sum, row) => sum + Number(row.cod_amount || 0), 0),
    [selectedDeliveries],
  );

  const visibleBatchItems = useMemo(() => {
    if (!selectedBatchId) return snapshot.items.slice(0, 100);
    return snapshot.items.filter((item) => item.batch_id === selectedBatchId);
  }, [snapshot.items, selectedBatchId]);

  function toggleSelection(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function selectAllVisible() {
    const ids = snapshot.pending.map((row) => row.id);
    const allSelected = ids.every((id) => selectedIds.includes(id));

    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(ids);
    }
  }

  async function createBatch() {
    if (selectedIds.length === 0) {
      setError('Select at least one COD delivery first.');
      return;
    }

    const name = window.prompt('Batch name, optional', `COD Batch ${new Date().toLocaleDateString()}`) || '';
    const note = window.prompt('Settlement note, optional', '') || '';

    setActionLoading('create_batch');
    setError('');
    setMessage('');

    const { data, error: rpcError } = await supabase.rpc('be_cod_create_settlement_batch' as any, {
      p_shipment_ids: selectedIds,
      p_batch_name: name,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      const batchNo = (data as any)?.batch_no || 'new batch';
      setMessage(`Created ${batchNo} with ${selectedIds.length} deliveries.`);
      setSelectedIds([]);
      setActiveTab('batches');
      await loadSnapshot();
    }

    setActionLoading('');
  }

  async function updateDelivery(row: CodDelivery, status: string) {
    const note = window.prompt(`Note for ${status}, optional`, row.note || '') || '';

    setActionLoading(`${row.id}-${status}`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_cod_set_delivery_status' as any, {
      p_shipment_id: row.id,
      p_status: status,
      p_collected_at: status === 'collected' ? new Date().toISOString() : null,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${row.tracking_no} updated to ${status}.`);
      await loadSnapshot();
    }

    setActionLoading('');
  }

  async function setBatchStatus(batch: CodBatch, status: string) {
    const note = window.prompt(`Head Office note for ${status}, optional`, batch.head_office_note || '') || '';

    setActionLoading(`${batch.id}-${status}`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_cod_set_batch_status' as any, {
      p_batch_id: batch.id,
      p_status: status,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${batch.batch_no} set to ${status}.`);
      await loadSnapshot();
    }

    setActionLoading('');
  }

  async function flagDelivery(row: CodDelivery) {
    const reason = window.prompt('Flag reason', 'COD amount mismatch') || '';
    if (!reason) return;
    const note = window.prompt('Flag note, optional', '') || '';

    setActionLoading(`${row.id}-flag`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_cod_create_flag' as any, {
      p_shipment_id: row.id,
      p_batch_id: null,
      p_reason: reason,
      p_severity: 'medium',
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`${row.tracking_no} flagged for finance review.`);
      await loadSnapshot();
    }

    setActionLoading('');
  }

  async function resolveFlag(flag: CodFlag, status: string) {
    const note = window.prompt(`Resolution note for ${status}`, flag.note || '') || '';

    setActionLoading(`${flag.id}-${status}`);
    setError('');
    setMessage('');

    const { error: rpcError } = await supabase.rpc('be_cod_resolve_flag' as any, {
      p_flag_id: flag.id,
      p_status: status,
      p_note: note,
    });

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setMessage(`Flag ${status}.`);
      await loadSnapshot();
    }

    setActionLoading('');
  }

  function exportCsv() {
    const rows =
      activeTab === 'queue'
        ? snapshot.pending
        : activeTab === 'batches'
          ? snapshot.batches
          : snapshot.flags;

    const csv = [
      Object.keys(rows[0] || { message: 'No data' }).join(','),
      ...rows.map((row: any) =>
        Object.values(row)
          .map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`)
          .join(','),
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `cod-settlement-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="text-3xl font-black text-slate-950">COD Settlement Center</h1>
          <p className="mt-1 text-slate-500">Manage COD collections and settlement batches</p>
          {snapshot.generated_at && (
            <p className="mt-1 text-xs text-slate-400">
              Last loaded: {new Date(snapshot.generated_at).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={loadSnapshot} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Refresh
          </Button>
        </div>
      </div>

      {(message || error) && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {error || message}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="Pending Deliveries" value={snapshot.summary.pending_deliveries} />
        <StatCard title="Pending Amount" value={formatMmk(snapshot.summary.pending_amount)} />
        <StatCard title="Open Batches" value={snapshot.summary.open_batches} />
        <StatCard title="Open Flags" value={snapshot.summary.open_flags} />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full max-w-xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') loadSnapshot();
            }}
            placeholder="Search delivery ID, receiver, rider or batch..."
            className="pl-10"
          />
        </div>

        <Button variant="outline" onClick={loadSnapshot}>
          Search
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
        {[
          ['queue', 'COD Queue'],
          ['batches', 'Settlement Batches'],
          ['flags', 'Flags'],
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

      {activeTab === 'queue' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-black">Pending COD Deliveries</h2>
              <p className="text-sm text-slate-500">Select deliveries to create settlement batch</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="text-sm text-slate-600">
                Selected: <strong>{selectedIds.length}</strong> deliveries · Total:{' '}
                <strong>{formatMmk(selectedTotal)}</strong>
              </div>
              <Button onClick={createBatch} disabled={selectedIds.length === 0 || !!actionLoading}>
                <WalletCards className="mr-2 h-4 w-4" />
                Create Settlement Batch
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={snapshot.pending.length > 0 && snapshot.pending.every((row) => selectedIds.includes(row.id))}
                      onChange={selectAllVisible}
                    />
                  </th>
                  <th className="px-4 py-3">Delivery ID</th>
                  <th className="px-4 py-3">Receiver Name</th>
                  <th className="px-4 py-3">Receiver Phone</th>
                  <th className="px-4 py-3">Rider Name</th>
                  <th className="px-4 py-3">COD Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Collected At</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                      Loading COD queue...
                    </td>
                  </tr>
                ) : snapshot.pending.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      No pending COD deliveries found.
                    </td>
                  </tr>
                ) : (
                  snapshot.pending.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleSelection(row.id)}
                        />
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">{row.tracking_no}</td>
                      <td className="px-4 py-3">{row.receiver_name || 'N/A'}</td>
                      <td className="px-4 py-3">{row.receiver_phone || 'N/A'}</td>
                      <td className="px-4 py-3">{row.rider_name || 'Unassigned'}</td>
                      <td className="px-4 py-3 font-bold">{formatMmk(row.cod_amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.cod_status} />
                      </td>
                      <td className="px-4 py-3">
                        {row.collected_at ? new Date(row.collected_at).toLocaleString() : 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!!actionLoading}
                            onClick={() => updateDelivery(row, 'collected')}
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Collected
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!!actionLoading}
                            onClick={() => flagDelivery(row)}
                          >
                            <Flag className="mr-1 h-3 w-3" />
                            Flag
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

      {activeTab === 'batches' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="text-2xl font-black">Settlement Batches</h2>
              <p className="text-sm text-slate-500">Head Office review and settlement workflow</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Deliveries</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {snapshot.batches.map((batch) => (
                    <tr key={batch.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedBatchId(batch.id)}
                          className="font-mono font-bold text-blue-700 hover:underline"
                        >
                          {batch.batch_no}
                        </button>
                        <p className="text-xs text-slate-500">{batch.batch_name}</p>
                      </td>
                      <td className="px-4 py-3">{batch.total_deliveries}</td>
                      <td className="px-4 py-3 font-bold">{formatMmk(batch.total_amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={batch.status} />
                      </td>
                      <td className="px-4 py-3">{new Date(batch.created_at).toLocaleString()}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setSelectedBatchId(batch.id)}>
                            View
                          </Button>
                          <Button size="sm" variant="outline" disabled={!!actionLoading} onClick={() => setBatchStatus(batch, 'review')}>
                            Review
                          </Button>
                          <Button size="sm" disabled={!!actionLoading} onClick={() => setBatchStatus(batch, 'approved')}>
                            Approve
                          </Button>
                          <Button size="sm" disabled={!!actionLoading} onClick={() => setBatchStatus(batch, 'paid')}>
                            Paid
                          </Button>
                          <Button size="sm" variant="destructive" disabled={!!actionLoading} onClick={() => setBatchStatus(batch, 'rejected')}>
                            Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {snapshot.batches.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        No settlement batches found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="text-xl font-black">Batch Items</h2>
              <p className="text-sm text-slate-500">
                {selectedBatchId ? 'Items for selected batch' : 'Latest batch items'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Tracking</th>
                    <th className="px-4 py-3">Receiver</th>
                    <th className="px-4 py-3">Rider</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Settled</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleBatchItems.map((item) => (
                    <tr key={item.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono font-bold">{item.tracking_no}</td>
                      <td className="px-4 py-3">{item.receiver_name}</td>
                      <td className="px-4 py-3">{item.rider_name}</td>
                      <td className="px-4 py-3 font-bold">{formatMmk(item.cod_amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.item_status} />
                      </td>
                      <td className="px-4 py-3">
                        {item.settled_at ? new Date(item.settled_at).toLocaleString() : '-'}
                      </td>
                    </tr>
                  ))}

                  {visibleBatchItems.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                        No batch items found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'flags' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-2xl font-black">COD Flags</h2>
            <p className="text-sm text-slate-500">Mismatch, fraud and exception review</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Tracking</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {snapshot.flags.map((flag) => (
                  <tr key={flag.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono font-bold">{flag.tracking_no || '-'}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{flag.reason}</p>
                      <p className="text-xs text-slate-500">{flag.note}</p>
                    </td>
                    <td className="px-4 py-3">{flag.severity}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={flag.status} />
                    </td>
                    <td className="px-4 py-3">{new Date(flag.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" disabled={!!actionLoading} onClick={() => resolveFlag(flag, 'review')}>
                          <AlertTriangle className="mr-1 h-3 w-3" />
                          Review
                        </Button>
                        <Button size="sm" disabled={!!actionLoading} onClick={() => resolveFlag(flag, 'resolved')}>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Resolve
                        </Button>
                        <Button size="sm" variant="destructive" disabled={!!actionLoading} onClick={() => resolveFlag(flag, 'closed')}>
                          <XCircle className="mr-1 h-3 w-3" />
                          Close
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}

                {snapshot.flags.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      No open COD flags.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
