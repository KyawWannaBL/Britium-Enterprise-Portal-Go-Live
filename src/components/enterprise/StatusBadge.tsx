// @ts-nocheck
import { cn } from '@/lib/cn';
const STATUS_MAP: Record<string,string> = {
  delivered:'bg-emerald-100 text-emerald-800', completed:'bg-emerald-100 text-emerald-800',
  out_for_delivery:'bg-blue-100 text-blue-800', in_transit:'bg-blue-100 text-blue-800',
  failed_attempt:'bg-red-100 text-red-800', cancelled:'bg-red-100 text-red-800',
  pending:'bg-amber-100 text-amber-800', assigned:'bg-indigo-100 text-indigo-800',
  hub_processing:'bg-slate-100 text-slate-700',
};
interface StatusBadgeProps { status:string; size?:'sm'|'md'; }
export function StatusBadge({ status, size='md' }: StatusBadgeProps) {
  const cls = STATUS_MAP[status?.toLowerCase()] || 'bg-slate-100 text-slate-700';
  return <span className={cn('inline-flex items-center rounded-full font-medium capitalize', size==='sm'?'px-2 py-0.5 text-xs':'px-2.5 py-1 text-sm', cls)}>{status?.replace(/_/g,' ')}</span>;
}
