// @ts-nocheck
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, CheckCircle, AlertCircle, Banknote, Clock, Ticket, TrendingUp, AlertTriangle } from 'lucide-react';
import { KPICard } from '@/components/enterprise/KPICard';
import { StatusBadge } from '@/components/enterprise/StatusBadge';
import { getDashboardMetrics, getShipments, getPlatformEvents } from '@/lib/enterpriseApi';
import { ROUTE_PATHS, formatCurrency, formatDate } from '@/lib/index';
import { Button } from '@/components/ui/button';
import type { Shipment, PlatformEvent } from '@/lib/index';

interface DashboardMetrics {
  shipments_today: number;
  delivered_today: number;
  failed_attempts: number;
  pending_shipments: number;
  cod_collected_today: number;
  open_tickets: number;
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [events, setEvents] = useState<PlatformEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [metricsData, shipmentsData, eventsData] = await Promise.all([
        getDashboardMetrics(),
        getShipments(10),
        getPlatformEvents(10),
      ]);
      setMetrics(metricsData);
      setShipments(shipmentsData);
      setEvents(eventsData);
    } catch (err) {
      setError('Failed to load dashboard data');
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const interval = setInterval(() => {
      fetchData();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  if (loading && !metrics) {
    return (
      <div className="w-full p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="h-8 w-48 bg-muted animate-pulse rounded" />
            <div className="h-4 w-64 bg-muted animate-pulse rounded mt-2" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-xl p-6">
              <div className="h-4 w-24 bg-muted animate-pulse rounded mb-4" />
              <div className="h-8 w-16 bg-muted animate-pulse rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div className="w-full p-6">
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-6 text-center">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">Error Loading Dashboard</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={fetchData}>Retry</Button>
        </div>
      </div>
    );
  }

  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="w-full p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">{currentDate}</p>
        </div>
        <div className="flex gap-3">
          <Link to={ROUTE_PATHS.OPERATIONS}>
            <Button variant="outline" size="sm">
              Operations Board
            </Button>
          </Link>
          <Link to={ROUTE_PATHS.COD_SETTLEMENT}>
            <Button variant="outline" size="sm">
              COD Queue
            </Button>
          </Link>
          <Link to={ROUTE_PATHS.EXCEPTIONS}>
            <Button variant="outline" size="sm">
              Exceptions
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Shipments Today"
          value={metrics?.shipments_today || 0}
          icon={Package}
          variant="info"
        />
        <KPICard
          title="Delivered Today"
          value={metrics?.delivered_today || 0}
          icon={CheckCircle}
          variant="success"
          trend={metrics?.delivered_today && metrics?.shipments_today ? 
            Math.round((metrics.delivered_today / metrics.shipments_today) * 100) : 0}
          trendLabel="success rate"
        />
        <KPICard
          title="Failed Attempts"
          value={metrics?.failed_attempts || 0}
          icon={AlertCircle}
          variant="danger"
        />
        <KPICard
          title="COD Collected Today"
          value={formatCurrency(metrics?.cod_collected_today || 0)}
          icon={Banknote}
          variant="warning"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Pending Handover"
          value={metrics?.pending_shipments || 0}
          icon={Clock}
          variant="warning"
        />
        <KPICard
          title="Open Tickets"
          value={metrics?.open_tickets || 0}
          icon={Ticket}
          variant="info"
        />
        <KPICard
          title="Live Routes"
          value={shipments.filter(s => s.status === 'out_for_delivery').length}
          icon={TrendingUp}
          variant="info"
        />
        <KPICard
          title="SLA Breaches"
          value={0}
          icon={AlertTriangle}
          variant="danger"
          subtitle="Last 24h"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Recent Shipments</h2>
            <Link to={ROUTE_PATHS.OPERATIONS}>
              <Button variant="ghost" size="sm">
                View All
              </Button>
            </Link>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : shipments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No recent shipments
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-2 text-sm font-medium text-muted-foreground">Tracking</th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-muted-foreground">Receiver</th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-left py-3 px-2 text-sm font-medium text-muted-foreground">Rider</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.map((shipment) => (
                    <tr key={shipment.id} className="border-b border-border/50 hover:bg-muted/50 transition-colors">
                      <td className="py-3 px-2">
                        <span className="font-mono text-sm text-foreground">{shipment.tracking_no}</span>
                      </td>
                      <td className="py-3 px-2">
                        <div className="text-sm">
                          <div className="text-foreground font-medium">{shipment.receiver_name}</div>
                          <div className="text-muted-foreground text-xs">{shipment.township || 'N/A'}</div>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <StatusBadge status={shipment.status} size="sm" />
                      </td>
                      <td className="py-3 px-2 text-sm text-muted-foreground">
                        {shipment.rider_name || 'Unassigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Platform Events</h2>
            <Link to={ROUTE_PATHS.AUDIT_LOGS}>
              <Button variant="ghost" size="sm">
                View All
              </Button>
            </Link>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No recent events
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((event) => (
                <div key={event.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                  <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">{event.event_name}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {event.entity_type} • {event.entity_id}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {formatDate(event.created_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to={ROUTE_PATHS.OPERATIONS}>
          <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2">
            <Package className="w-5 h-5" />
            <span className="text-sm font-medium">Operations Board</span>
          </Button>
        </Link>
        <Link to={ROUTE_PATHS.COD_SETTLEMENT}>
          <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2">
            <Banknote className="w-5 h-5" />
            <span className="text-sm font-medium">COD Queue</span>
          </Button>
        </Link>
        <Link to={ROUTE_PATHS.DISPATCH}>
          <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            <span className="text-sm font-medium">Delayed Routes</span>
          </Button>
        </Link>
        <Link to={ROUTE_PATHS.BRANCH_OFFICE}>
          <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center gap-2">
            <Clock className="w-5 h-5" />
            <span className="text-sm font-medium">Branch Backlog</span>
          </Button>
        </Link>
      </div>
    </div>
  );
}