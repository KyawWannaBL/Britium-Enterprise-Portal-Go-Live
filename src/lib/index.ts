// @ts-nocheck
export const ROUTE_PATHS = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  OPERATIONS: '/operations',
  OPERATION_MANAGEMENT: '/operation-management',
  SUPERVISOR: '/supervisor',
  DISPATCH: '/dispatch',
  DELIVERY_DISPATCH: '/delivery-dispatch',
  DELIVERY_WORKFLOW: '/delivery-workflow',
  DELIVERY_EXCEPTIONS: '/delivery-exceptions',
  DELIVERY_HIGH_DENSITY: '/delivery-high-density',
  COD_SETTLEMENT: '/cod-settlement',
  COD_CENTER: '/cod-center',
  EXCEPTIONS: '/exceptions',
  ANALYTICS: '/analytics',
  AUDIT_LOGS: '/audit-logs',
  BRANCH_OFFICE: '/branch-office',
  CUSTOMER_SERVICE: '/customer-service',
  CS_GOLIVE: '/cs-golive',
  DATA_ENTRY: '/data-entry',
  DATA_ENTRY_BATCH: '/data-entry-batch',
  DATA_ENTRY_OPS: '/data-entry-ops',
  FINANCE: '/finance',
  FINANCE_REPORTS: '/finance-reports',
  INVOICE_PRINT: '/invoice-print',
  ACCOUNT_MANAGEMENT: '/account-management',
  ADMIN_HR: '/admin-hr',
  WAREHOUSE: '/warehouse',
  FIELD_TEAM: '/field-team',
  BD_MANAGER: '/bd-manager',
  MARKETING: '/marketing',
  MERCHANT: '/merchant',
  DRIVER: '/driver',
  MASTER_DATA: '/master-data',
  TARIFF: '/tariff',
  WAY_MANAGEMENT: '/way-management',
  WAYPLAN_GOLIVE: '/wayplan-golive',
  // Rider sub-routes
  RIDER_DASHBOARD: '/rider/dashboard',
  RIDER_JOBS: '/rider/jobs',
  RIDER_COD: '/rider/cod',
  RIDER_EARNINGS: '/rider/earnings',
  RIDER_PICKUP: '/rider/pickup',
  RIDER_PROOF: '/rider/proof',
  RIDER_SYNC: '/rider/sync',
};

export function getDefaultRouteForRole(role: string): string {
  const map: Record<string, string> = {
    superadmin: ROUTE_PATHS.DASHBOARD,
    admin: ROUTE_PATHS.ADMIN_HR,
    ops: ROUTE_PATHS.DASHBOARD,
    operations: ROUTE_PATHS.DASHBOARD,
    operations_manager: ROUTE_PATHS.OPERATION_MANAGEMENT,
    supervisor: ROUTE_PATHS.SUPERVISOR,
    cs: ROUTE_PATHS.CUSTOMER_SERVICE,
    customer_service: ROUTE_PATHS.CUSTOMER_SERVICE,
    data_entry: ROUTE_PATHS.DATA_ENTRY,
    finance: ROUTE_PATHS.COD_SETTLEMENT,
    marketing: ROUTE_PATHS.MARKETING,
    bd: ROUTE_PATHS.BD_MANAGER,
    business_development: ROUTE_PATHS.BD_MANAGER,
    rider: ROUTE_PATHS.RIDER_DASHBOARD,
    driver: ROUTE_PATHS.DRIVER,
    helper: ROUTE_PATHS.RIDER_DASHBOARD,
    warehouse: ROUTE_PATHS.WAREHOUSE,
    field: ROUTE_PATHS.FIELD_TEAM,
  };
  return map[role?.toLowerCase()] || ROUTE_PATHS.DASHBOARD;
}

export function formatCurrency(value: number | string | null | undefined): string {
  return `${Number(value || 0).toLocaleString()} MMK`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  try { return new Date(value).toLocaleString(); } catch { return value; }
}

// t() translation helper — delegates to bilingual module if extended
const _tr: Record<string, Record<string, string>> = {
  'dashboard.todayDeliveries': { en: 'Today Deliveries', my: 'ယနေ့ပို့ဆောင်' },
  'dashboard.pendingJobs': { en: 'Pending Jobs', my: 'ဆိုင်းငံ့လုပ်ငန်း' },
  'dashboard.codPending': { en: 'COD Pending', my: 'COD ကျန်' },
  'dashboard.successRate': { en: 'Success Rate', my: 'အောင်မြင်မှုနှုန်း' },
  'common.refresh': { en: 'Refresh', my: 'ပြန်လည်ဆွဲယူ' },
};
export function t(key: string, lang = 'en'): string {
  return _tr[key]?.[lang] || _tr[key]?.en || key;
}

export type Shipment = {
  id: string; tracking_no: string; receiver_name: string; township?: string;
  status: string; rider_name?: string;
};
export type PlatformEvent = {
  id: string; event_name: string; entity_type: string; entity_id: string; created_at: string;
};

// ── Status colour helper ────────────────────────────────────────────────────
export function getStatusColor(status: string): string {
  const s = (status || '').toLowerCase();
  if (['delivered','completed','success','paid','resolved','active'].some(x => s.includes(x))) return 'green';
  if (['pending','processing','in_transit','assigned','in_progress'].some(x => s.includes(x))) return 'yellow';
  if (['failed','error','exception','rejected','cancelled','overdue'].some(x => s.includes(x))) return 'red';
  if (['draft','new','open'].some(x => s.includes(x))) return 'blue';
  return 'gray';
}
