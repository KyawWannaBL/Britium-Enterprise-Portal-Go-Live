// @ts-nocheck
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
interface KPICardProps { title:string; value:number|string; icon:LucideIcon; variant?:'default'|'success'|'danger'|'warning'|'info'; trend?:number; trendLabel?:string; subtitle?:string; }
const colors: Record<string,string> = { default:'bg-slate-50 text-slate-700', success:'bg-emerald-50 text-emerald-700', danger:'bg-red-50 text-red-700', warning:'bg-amber-50 text-amber-700', info:'bg-blue-50 text-blue-700' };
export function KPICard({ title, value, icon:Icon, variant='default', trend, trendLabel, subtitle }: KPICardProps) {
  return (
    <div className="bg-card border border-border rounded-xl p-6 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
        <div className={cn('p-2 rounded-lg', colors[variant])}><Icon className="w-4 h-4" /></div>
      </div>
      <div className="text-3xl font-bold text-foreground">{value}</div>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      {typeof trend === 'number' && <p className="text-xs font-medium text-muted-foreground">{trend}% {trendLabel}</p>}
    </div>
  );
}
