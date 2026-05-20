// @ts-nocheck
// @ts-nocheck
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Package, TrendingUp, DollarSign, CheckCircle, RefreshCw, ArrowRight, Truck } from 'lucide-react';
import { useAppState } from '@/hooks/useAppState';
import { ROUTE_PATHS, t } from '@/lib/index';

// WIREUP CONNECTION: Import the cross-portal synchronization structures
import { pullActiveRiderManifest, useLiveMobileSyncEngine, useIsMobile } from "../hooks/useMobileTaskSync";

export function RiderDashboard() {
  const { currentUser, language: lang } = useAppState();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  // Local state groups matching live synced parameters
  const [syncedBatches, setSyncedBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Sync profile name string context references cleanly
  const currentRiderName = currentUser?.nameEn || "Ko Kyaw Zin Khant";

  // Core Data Retrieval Pass Function
  const fetchLiveManifestData = async () => {
    setLoading(true);
    try {
      const activeData = await pullActiveRiderManifest(currentRiderName);
      setSyncedBatches(Array.isArray(activeData) ? activeData : []);
    } catch (err) {
      console.error("Dashboard network retry parsing error", err);
    } finally {
      setLoading(false);
    }
  };

  // 1. Initial Pull Fetch Trigger on mount
  useEffect(() => {
    void fetchLiveManifestData();
  }, [currentRiderName, refreshTrigger]);

  // 2. Wire up background Supabase Realtime WS Socket Channel listener
  useLiveMobileSyncEngine(currentRiderName, () => {
    void fetchLiveManifestData();
  });

  // 3. Compute High-Performance Real-Time Metrics over synced relations
  const metrics = useMemo(() => {
    let pendingCount = 0;
    let deliveredCount = 0;
    let totalCOD = 0;

    syncedBatches.forEach((batch) => {
      if (['assigned', 'data_entry_in_progress'].includes(batch.status)) {
        pendingCount += 1;
      } else if (batch.status === 'data_entry_ready') {
        deliveredCount += 1;
      }
      
      // Accumulate individual parcel COD balances line-by-line 
      if (Array.isArray(batch.parcels)) {
        batch.parcels.forEach((parcel) => {
          totalCOD += Number(parcel.total_amount || parcel.cod_amount || 0);
        });
      }
    });

    const totalJobsCount = syncedBatches.length;
    const successRateValue = totalJobsCount > 0 
      ? Math.round((deliveredCount / totalJobsCount) * 100) 
      : 0;

    return {
      pending: pendingCount,
      completed: deliveredCount,
      cod: totalCOD,
      successRate: successRateValue
    };
  }, [syncedBatches]);

  const stats = [
    { label: t('dashboard.todayDeliveries', lang), value: metrics.completed, icon: Package, color: 'oklch(0.68 0.18 45)', nav: ROUTE_PATHS.RIDER_JOBS },
    { label: t('dashboard.pendingJobs', lang), value: metrics.pending, icon: RefreshCw, color: 'oklch(0.55 0.18 240)', nav: ROUTE_PATHS.RIDER_JOBS },
    { label: t('dashboard.codPending', lang), value: `${metrics.cod.toLocaleString()} K`, icon: DollarSign, color: 'oklch(0.70 0.18 55)', nav: ROUTE_PATHS.RIDER_COD },
    { label: t('dashboard.successRate', lang), value: `${metrics.successRate}%`, icon: TrendingUp, color: 'oklch(0.62 0.18 152)', nav: ROUTE_PATHS.RIDER_EARNINGS },
  ];

  return (
    <div className={`p-4 space-y-5 ${isMobile ? 'w-full' : 'max-w-md mx-auto bg-slate-950 min-h-screen text-slate-100'}`}>
      
      {/* Welcome & Profile Branding Context Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="pt-2 flex justify-between items-start">
        <div>
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-widest text-slate-400">
            {lang === 'en' ? 'Welcome back,' : 'ကြိုဆိုပါသည်,'}
          </p>
          <h1 className="text-2xl font-black text-foreground mt-0.5 text-white">
            {currentRiderName}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5 text-slate-400">
            {currentUser?.zoneEn || "Yangon Outbound Gate"} · {currentUser?.shift || "Day"} {lang === 'en' ? 'Shift' : 'ဆင့်'}
          </p>
        </div>
        <button 
          onClick={() => setRefreshTrigger(prev => prev + 1)}
          className="p-3 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className={`h-4 w-4 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </motion.div>

      {/* Stats Grid Dashboard Cards */}
      <div className="grid grid-cols-2 gap-3">
        {stats.map(({ label, value, icon: Icon, color, nav }, i) => (
          <motion.button
            key={label}
            onClick={() => navigate(nav)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
            className="rounded-2xl p-4 text-left transition-transform active:scale-[0.97]"
            style={{ background: 'oklch(0.14 0.035 258)', border: '1px solid oklch(0.20 0.038 260)' }}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: `${color}22` }}>
                <Icon className="h-4.5 w-4.5" style={{ color }} />
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
            </div>
            <p className="text-2xl font-black text-white leading-none font-mono">{loading ? '…' : value}</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">{label}</p>
          </motion.button>
        ))}
      </div>

      {/* Live Dispatched Shipments Manifest Section Container */}
      <div className="space-y-2.5">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">
          {lang === 'en' ? 'Live Dispatched Wayplans' : 'လက်ရှိတာဝန်ပေးချက်များ'}
        </p>
        
        {syncedBatches.map((batch) => (
          <div 
            key={batch.id} 
            className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3"
            style={{ border: '1px solid oklch(0.19 0.036 260)' }}
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-indigo-400" />
                <span className="font-mono font-black text-sm text-indigo-400">
                  {batch.display_pickup_id} {/* Correctly displays custom format tokens */}
                </span>
              </div>
              <span className="text-[10px] uppercase tracking-wider font-black px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {batch.status}
              </span>
            </div>
            <div className="text-xs space-y-1">
              <div className="text-white font-bold">{batch.sender_name || "Su Su Fashion World"}</div>
              <div className="text-slate-400">Staged Stops: <span className="font-mono text-white font-bold">{batch.parcels?.length || batch.parcel_count} parcels</span></div>
              {batch.supervisor_note && <div className="text-orange-400 italic text-[11px]">Note: {batch.supervisor_note}</div>}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions List Row Links */}
      <div className="space-y-2.5">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">
          {lang === 'en' ? 'Quick Actions' : 'မြန်ဆန်သောလုပ်ဆောင်ချက်'}
        </p>
        {[
          { label: lang === 'en' ? 'Scan & Verify Pickup' : 'ကောက်ယူမှုစိစစ်', path: ROUTE_PATHS.RIDER_PICKUP, color: 'oklch(0.68 0.18 45)' },
          { label: lang === 'en' ? 'Submit Delivery Proof' : 'ပို့ဆောင်သက်သေ', path: ROUTE_PATHS.RIDER_PROOF, color: 'oklch(0.62 0.18 152)' },
          { label: lang === 'en' ? 'Portal Sync' : 'ပေါ်တယ်ဆင့်ကဲ', path: ROUTE_PATHS.RIDER_SYNC, color: 'oklch(0.55 0.18 240)' },
        ].map(({ label, path, color }) => (
          <button
            key={path}
            onClick={() => navigate(path)}
            className="flex items-center justify-between w-full rounded-2xl px-4 py-3.5 transition-colors active:bg-slate-900"
            style={{ background: 'oklch(0.13 0.032 258)', border: '1px solid oklch(0.19 0.036 260)' }}
          >
            <span className="text-sm font-semibold text-white">{label}</span>
            <ArrowRight className="h-4 w-4" style={{ color }} />
          </button>
        ))}
      </div>

      {/* Empty State Fallback Screen View Notices */}
      {!loading && syncedBatches.length === 0 && (
        <div className="flex flex-col items-center justify-center py-8 text-center bg-slate-900/20 rounded-2xl border border-dashed border-slate-800">
          <CheckCircle className="h-10 w-10 text-slate-600 mb-3" />
          <p className="text-sm text-slate-400 font-semibold">
            {lang === 'en' ? 'No active jobs assigned yet' : 'အလုပ်မရှိသေးပါ'}
          </p>
          <button onClick={() => setRefreshTrigger(prev => prev + 1)} className="mt-3 text-xs font-bold text-indigo-400 hover:underline">
            {t('common.refresh', lang) || "Refresh Pipeline"}
          </button>
        </div>
      )}
    </div>
  );
}