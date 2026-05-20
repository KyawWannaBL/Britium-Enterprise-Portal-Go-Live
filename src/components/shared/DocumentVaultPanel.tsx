// @ts-nocheck
import { useState } from 'react';
import { beApi } from '@/lib/beGoLiveApi';
interface Props { entityType?: string; entityId?: string; title?: string; }
export default function DocumentVaultPanel({ entityType, title = 'Document Vault' }: Props) {
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  async function load() {
    setLoading(true); setErr('');
    try { const d = await beApi.documentSnapshot(entityType); setDocs((d as any)?.documents || []); }
    catch (e: any) { setErr(e?.message||'Failed'); } finally { setLoading(false); }
  }
  return (
    <div className="rounded-2xl border bg-white p-5 space-y-3">
      <div className="flex items-center justify-between"><h3 className="font-black">{title}</h3><button onClick={load} className="text-xs font-bold text-blue-600">{loading?'Loading…':'Load Docs'}</button></div>
      {err && <p className="text-red-600 text-sm">{err}</p>}
      {docs.length === 0 ? <p className="text-sm text-slate-500 text-center py-6">No documents loaded.</p> : docs.map((d: any, i: number) => <div key={d.id||i} className="rounded-xl border p-3 text-sm"><div className="font-bold">{d.file_name||d.document_no}</div><div className="text-slate-500">{d.status}</div></div>)}
    </div>
  );
}
