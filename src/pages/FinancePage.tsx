// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Flag,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  WalletCards,
} from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type CodRow = {
  id: string;
  tracking_no: string;
  merchant_name: string;
  rider_name: string;
  amount: number;
  status: string;
  collected_at: string | null;
  notes?: string | null;
  updated_at?: string | null;
};

type SettlementRow = {
  id: string;
  request_no: string;
  merchant_name: string;
  period_label: string;
  amount: number;
  status: string;
  note?: string | null;
  head_office_note?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
};

type InvoiceRow = {
  id: string;
  invoice_no: string;
  merchant_name: string;
  period_label: string;
  amount: number;
  status: string;
  note?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
};

type FraudFlagRow = {
  id: string;
  flag_no: string;
  reference_type: string;
  reference_id: string;
  tracking_no: string;
  merchant_name: string;
  amount: number;
  severity: string;
  status: string;
  reason: string;
  note?: string | null;
  resolution_note?: string | null;
  created_at?: string | null;
};

type FinanceSnapshot = {
  summary: {
    cod_total: number;
    settlement_due: number;
    invoice_total: number;
    open_fraud_flags: number;
    pending_cod: number;
    approved_cod: number;
  };
  cod: CodRow[];
  settlements: SettlementRow[];
  invoices: InvoiceRow[];
  fraud_flags: FraudFlagRow[];
  generated_at: string;
};

type LedgerRow = {
  id: string;
  date: string;
  reference: string;
  account: string;
  description: string;
  cash_in: number;
  cash_out: number;
  balance: number;
};

type CashBalanceReport = {
  opening_balance: number;
  cash_in: number;
  cash_out: number;
  closing_balance: number;
};

type ProfitLossReport = {
  delivery_revenue: number;
  other_income: number;
  commission_expense: number;
  operating_expense: number;
  gross_profit: number;
  net_profit: number;
};

type EmployeeWalletRow = {
  employee_id: string;
  employee_name: string;
  role: 'rider' | 'driver' | 'helper';
  assigned_ways: number;
  delivered_ways: number;
  commission_rate: number;
  commission_amount: number;
  wallet_balance: number;
};

type PeriodicReports = {
  ledger: LedgerRow[];
  cash_balance: CashBalanceReport;
  profit_loss: ProfitLossReport;
  employee_wallets: EmployeeWalletRow[];
};

const EMPTY: FinanceSnapshot = {
  summary: {
    cod_total: 0,
    settlement_due: 0,
    invoice_total: 0,
    open_fraud_flags: 0,
    pending_cod: 0,
    approved_cod: 0,
  },
  cod: [],
  settlements: [],
  invoices: [],
  fraud_flags: [],
  generated_at: '',
};

const EMPTY_REPORTS: PeriodicReports = {
  ledger: [],
  cash_balance: {
    opening_balance: 0,
    cash_in: 0,
    cash_out: 0,
    closing_balance: 0,
  },
  profit_loss: {
    delivery_revenue: 0,
    other_income: 0,
    commission_expense: 0,
    operating_expense: 0,
    gross_profit: 0,
    net_profit: 0,
  },
  employee_wallets: [],
};

const COMMISSION_RULES = {
  rider: {
    per_delivered_way: 400,
    percent_of_delivery_fee: 0,
  },
  driver: {
    per_delivered_way: 200,
    percent_of_delivery_fee: 0,
  },
  helper: {
    per_delivered_way: 200,
    percent_of_delivery_fee: 0,
  },
};

const tabs = [
  { id: 'cod', label: 'COD Reconciliation' },
  { id: 'settlements', label: 'Settlements' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'flags', label: 'Fraud / Mismatch Flags' },
  { id: 'reports', label: 'Periodic Reports' },
  { id: 'wallets', label: 'Employee Wallets' },
] as const;

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;

  if (typeof value === 'string') {
    const parsed = Number(value.replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function toStringValue(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function toNullableString(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  return String(value);
}

function toArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value : [];
}

function todayDateInput() {
  return new Date().toISOString().slice(0, 10);
}

function firstDayOfCurrentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
}

function moneyFrom(row: any, fields: string[]) {
  for (const field of fields) {
    const value = toNumber(row?.[field]);
    if (Number.isFinite(value) && value > 0) return value;
  }

  return 0;
}

function isDeliveredWay(row: any) {
  const status = String(row?.delivery_status || row?.waybill_status || row?.status || '').toLowerCase();

  return (
    ['delivered', 'completed', 'success', 'done'].includes(status) ||
    Boolean(row?.delivered_at) ||
    Boolean(row?.completed_at)
  );
}

function commissionFor(role: 'rider' | 'driver' | 'helper', deliveryFee: number) {
  const rule = COMMISSION_RULES[role];

  return Number(rule.per_delivered_way || 0) + deliveryFee * Number(rule.percent_of_delivery_fee || 0);
}

function normalizeCodRow(row: any, index: number): CodRow {
  return {
    id: toStringValue(row?.id, `cod-${index}`),
    tracking_no: toStringValue(row?.tracking_no),
    merchant_name: toStringValue(row?.merchant_name, '-'),
    rider_name: toStringValue(row?.rider_name, '-'),
    amount: toNumber(row?.amount),
    status: toStringValue(row?.status, 'pending'),
    collected_at: toNullableString(row?.collected_at),
    notes: toNullableString(row?.notes),
    updated_at: toNullableString(row?.updated_at),
  };
}

function normalizeSettlementRow(row: any, index: number): SettlementRow {
  return {
    id: toStringValue(row?.id, `settlement-${index}`),
    request_no: toStringValue(row?.request_no, `SET-${index + 1}`),
    merchant_name: toStringValue(row?.merchant_name, '-'),
    period_label: toStringValue(row?.period_label, '-'),
    amount: toNumber(row?.amount),
    status: toStringValue(row?.status, 'pending'),
    note: toNullableString(row?.note),
    head_office_note: toNullableString(row?.head_office_note),
    paid_at: toNullableString(row?.paid_at),
    created_at: toNullableString(row?.created_at),
  };
}

function normalizeInvoiceRow(row: any, index: number): InvoiceRow {
  return {
    id: toStringValue(row?.id, `invoice-${index}`),
    invoice_no: toStringValue(row?.invoice_no, `INV-${index + 1}`),
    merchant_name: toStringValue(row?.merchant_name, '-'),
    period_label: toStringValue(row?.period_label, '-'),
    amount: toNumber(row?.amount),
    status: toStringValue(row?.status, 'pending'),
    note: toNullableString(row?.note),
    paid_at: toNullableString(row?.paid_at),
    created_at: toNullableString(row?.created_at),
  };
}

function normalizeFraudFlagRow(row: any, index: number): FraudFlagRow {
  return {
    id: toStringValue(row?.id, `flag-${index}`),
    flag_no: toStringValue(row?.flag_no, `FLAG-${index + 1}`),
    reference_type: toStringValue(row?.reference_type, 'cod'),
    reference_id: toStringValue(row?.reference_id),
    tracking_no: toStringValue(row?.tracking_no),
    merchant_name: toStringValue(row?.merchant_name, '-'),
    amount: toNumber(row?.amount),
    severity: toStringValue(row?.severity, 'medium'),
    status: toStringValue(row?.status, 'open'),
    reason: toStringValue(row?.reason, '-'),
    note: toNullableString(row?.note),
    resolution_note: toNullableString(row?.resolution_note),
    created_at: toNullableString(row?.created_at),
  };
}

function normalizeFinanceSnapshot(value: unknown): FinanceSnapshot {
  const raw = Array.isArray(value) ? value[0] ?? {} : value && typeof value === 'object' ? (value as any) : {};
  const summary = raw?.summary && typeof raw.summary === 'object' ? raw.summary : {};

  return {
    summary: {
      cod_total: toNumber(summary.cod_total),
      settlement_due: toNumber(summary.settlement_due),
      invoice_total: toNumber(summary.invoice_total),
      open_fraud_flags: toNumber(summary.open_fraud_flags),
      pending_cod: toNumber(summary.pending_cod),
      approved_cod: toNumber(summary.approved_cod),
    },
    cod: toArray<any>(raw?.cod).map(normalizeCodRow),
    settlements: toArray<any>(raw?.settlements).map(normalizeSettlementRow),
    invoices: toArray<any>(raw?.invoices).map(normalizeInvoiceRow),
    fraud_flags: toArray<any>(raw?.fraud_flags).map(normalizeFraudFlagRow),
    generated_at: toStringValue(raw?.generated_at),
  };
}

function buildPeriodicReports(shipments: any[], financeTransactions: any[] = []): PeriodicReports {
  const ledger: LedgerRow[] = [];
  const employeeWalletMap = new Map<string, EmployeeWalletRow>();

  let balance = 0;
  let cashIn = 0;
  let cashOut = 0;
  let deliveryRevenue = 0;
  let otherIncome = 0;
  let operatingExpense = 0;
  let commissionExpense = 0;

  function addLedger(row: Omit<LedgerRow, 'id' | 'balance'>) {
    balance += row.cash_in - row.cash_out;

    ledger.push({
      id: `ledger-${ledger.length + 1}`,
      ...row,
      balance,
    });
  }

  function addEmployeeWallet(params: {
    employee_id: string | null | undefined;
    employee_name: string | null | undefined;
    role: 'rider' | 'driver' | 'helper';
    delivered: boolean;
    deliveryFee: number;
    trackingNo: string;
  }) {
    if (!params.employee_id) return;

    const key = `${params.role}-${params.employee_id}`;
    const existing =
      employeeWalletMap.get(key) ||
      ({
        employee_id: params.employee_id,
        employee_name: params.employee_name || `${params.role.toUpperCase()} ${String(params.employee_id).slice(0, 8)}`,
        role: params.role,
        assigned_ways: 0,
        delivered_ways: 0,
        commission_rate: COMMISSION_RULES[params.role].per_delivered_way,
        commission_amount: 0,
        wallet_balance: 0,
      } satisfies EmployeeWalletRow);

    existing.assigned_ways += 1;

    if (params.delivered) {
      const commission = commissionFor(params.role, params.deliveryFee);

      existing.delivered_ways += 1;
      existing.commission_amount += commission;
      existing.wallet_balance += commission;
      commissionExpense += commission;

      addLedger({
        date: todayDateInput(),
        reference: params.trackingNo,
        account: 'Employee Wallet Payable',
        description: `${params.role} commission accrued for ${params.trackingNo}`,
        cash_in: 0,
        cash_out: 0,
      });
    }

    employeeWalletMap.set(key, existing);
  }

  shipments.forEach((shipment, index) => {
    const trackingNo = String(shipment?.tracking_no || shipment?.waybill_no || `WAY-${index + 1}`);

    const date = shipment?.delivered_at || shipment?.completed_at || shipment?.created_at || todayDateInput();

    const codAmount = moneyFrom(shipment, ['actual_collect', 'calculated_collect_amount', 'cod_amount']);

    const deliveryFee = moneyFrom(shipment, [
      'calculated_delivery_fee',
      'customer_delivery_fee',
      'delivery_fee_os',
      'delivery_fee_max',
      'delivery_fee',
      'surcharge',
    ]);

    const delivered = isDeliveredWay(shipment);

    if (codAmount > 0) {
      cashIn += codAmount;

      addLedger({
        date,
        reference: trackingNo,
        account: 'Cash / COD Collected',
        description: `COD collected from shipment ${trackingNo}`,
        cash_in: codAmount,
        cash_out: 0,
      });
    }

    if (deliveryFee > 0) {
      deliveryRevenue += deliveryFee;

      addLedger({
        date,
        reference: trackingNo,
        account: 'Delivery Revenue',
        description: `Delivery fee earned for ${trackingNo}`,
        cash_in: deliveryFee,
        cash_out: 0,
      });
    }

    addEmployeeWallet({
      employee_id: shipment?.assigned_rider_id,
      employee_name: shipment?.assigned_rider_name,
      role: 'rider',
      delivered,
      deliveryFee,
      trackingNo,
    });

    addEmployeeWallet({
      employee_id: shipment?.assigned_driver_id,
      employee_name: shipment?.assigned_to_name,
      role: 'driver',
      delivered,
      deliveryFee,
      trackingNo,
    });

    addEmployeeWallet({
      employee_id: shipment?.assigned_helper_id,
      employee_name: 'Assigned Helper',
      role: 'helper',
      delivered,
      deliveryFee,
      trackingNo,
    });
  });

  financeTransactions.forEach((tx, index) => {
    const amount = moneyFrom(tx, ['amount', 'total_amount']);
    const type = String(tx?.entry_type || tx?.transaction_type || tx?.type || '').toLowerCase();
    const date = tx?.transaction_date || tx?.created_at || todayDateInput();
    const reference = String(tx?.reference_no || tx?.id || `TX-${index + 1}`);
    const category = String(tx?.category || 'Finance Transaction');

    if (['income', 'credit', 'cash_in', 'receipt'].includes(type)) {
      otherIncome += amount;
      cashIn += amount;

      addLedger({
        date,
        reference,
        account: category,
        description: String(tx?.notes || 'Finance income'),
        cash_in: amount,
        cash_out: 0,
      });
    } else if (amount > 0) {
      operatingExpense += amount;
      cashOut += amount;

      addLedger({
        date,
        reference,
        account: category,
        description: String(tx?.notes || 'Finance expense'),
        cash_in: 0,
        cash_out: amount,
      });
    }
  });

  const grossProfit = deliveryRevenue - commissionExpense;
  const netProfit = deliveryRevenue + otherIncome - commissionExpense - operatingExpense;

  return {
    ledger,
    cash_balance: {
      opening_balance: 0,
      cash_in: cashIn,
      cash_out: cashOut,
      closing_balance: cashIn - cashOut,
    },
    profit_loss: {
      delivery_revenue: deliveryRevenue,
      other_income: otherIncome,
      commission_expense: commissionExpense,
      operating_expense: operatingExpense,
      gross_profit: grossProfit,
      net_profit: netProfit,
    },
    employee_wallets: Array.from(employeeWalletMap.values()).sort((a, b) => b.wallet_balance - a.wallet_balance),
  };
}

function formatMMK(value: number | string | null | undefined) {
  const numeric = toNumber(value);
  return `${numeric.toLocaleString()} MMK`;
}

function formatDate(value?: string | null) {
  if (!value) return '-';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function StatusBadge({ status }: { status: string }) {
  const s = (status || 'pending').toLowerCase();

  if (['paid', 'approved', 'reconciled', 'resolved', 'closed'].includes(s)) {
    return <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{s}</span>;
  }

  if (['flagged', 'open', 'review', 'overdue', 'rejected'].includes(s)) {
    return <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">{s}</span>;
  }

  return <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">{s}</span>;
}

function StatCard({
  title,
  value,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string | number;
  icon: any;
  tone: string;
}) {
  const toneMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-emerald-50 text-emerald-600',
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">{title}</p>
          <p className="mt-3 text-2xl font-black text-slate-950">{value}</p>
        </div>

        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${toneMap[tone] || toneMap.blue}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export default function FinancePage() {
  const [snapshot, setSnapshot] = useState<FinanceSnapshot>(EMPTY);
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]['id']>('cod');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [periodStart, setPeriodStart] = useState(firstDayOfCurrentMonth());
  const [periodEnd, setPeriodEnd] = useState(todayDateInput());
  const [reportLoading, setReportLoading] = useState(false);
  const [reports, setReports] = useState<PeriodicReports>(EMPTY_REPORTS);

  const safeSnapshot = useMemo(() => normalizeFinanceSnapshot(snapshot), [snapshot]);

  const filteredCounts = useMemo(
    () => ({
      cod: safeSnapshot.cod.length,
      settlements: safeSnapshot.settlements.length,
      invoices: safeSnapshot.invoices.length,
      flags: safeSnapshot.fraud_flags.length,
      reports: reports.ledger.length,
      wallets: reports.employee_wallets.length,
    }),
    [safeSnapshot, reports]
  );

  async function loadFinance(nextSearch = search) {
    setLoading(true);
    setError('');

    try {
      const { data, error: rpcError } = await supabase.rpc('be_finance_snapshot' as any, {
        p_search: nextSearch || null,
      });

      if (rpcError) {
        setError(rpcError.message);
        setSnapshot(EMPTY);
      } else {
        setSnapshot(normalizeFinanceSnapshot(data));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load finance snapshot.');
      setSnapshot(EMPTY);
    } finally {
      setLoading(false);
    }
  }

  async function loadPeriodReports() {
    setReportLoading(true);
    setError('');

    try {
      const startIso = new Date(`${periodStart}T00:00:00`).toISOString();
      const endIso = new Date(`${periodEnd}T23:59:59`).toISOString();

      const { data: shipmentRows, error: shipmentError } = await (supabase as any)
        .from('shipments')
        .select(`
          id,
          tracking_no,
          merchant_name,
          status,
          delivery_status,
          waybill_status,
          cod_amount,
          actual_collect,
          calculated_collect_amount,
          prepaid_amount,
          customer_delivery_fee,
          calculated_delivery_fee,
          delivery_fee_os,
          delivery_fee_max,
          surcharge,
          total_amount,
          assigned_to,
          assigned_to_name,
          assigned_rider_id,
          assigned_rider_name,
          assigned_driver_id,
          assigned_helper_id,
          delivered_at,
          completed_at,
          created_at
        `)
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .limit(5000);

      if (shipmentError) {
        throw shipmentError;
      }

      let financeRows: any[] = [];

      const { data: txRows, error: txError } = await (supabase as any)
        .from('finance_transactions')
        .select('*')
        .gte('transaction_date', periodStart)
        .lte('transaction_date', periodEnd)
        .limit(5000);

      if (!txError && Array.isArray(txRows)) {
        financeRows = txRows;
      }

      setReports(buildPeriodicReports(Array.isArray(shipmentRows) ? shipmentRows : [], financeRows));
    } catch (err) {
      setReports(EMPTY_REPORTS);
      setError(err instanceof Error ? err.message : 'Unable to generate periodic reports.');
    } finally {
      setReportLoading(false);
    }
  }

  useEffect(() => {
    void loadFinance('');
    void loadPeriodReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateCodStatus(row: CodRow, status: string) {
    const note = window.prompt(`Note for ${status}`, row.notes || '') || '';

    setActionLoading(`${row.tracking_no}-${status}`);
    setError('');
    setMessage('');

    try {
      const { error: rpcError } = await supabase.rpc('be_finance_set_cod_status' as any, {
        p_tracking_no: row.tracking_no,
        p_status: status,
        p_note: note,
      });

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setMessage(`${row.tracking_no} updated to ${status}.`);
        await loadFinance();
      }
    } finally {
      setActionLoading('');
    }
  }

  async function flagCod(row: CodRow) {
    const reason = window.prompt('Fraud/mismatch reason', 'COD amount mismatch');
    if (!reason) return;

    const note = window.prompt('Additional note', '') || '';
    const severity = window.prompt('Severity: low / medium / high / critical', 'medium') || 'medium';

    setActionLoading(`${row.tracking_no}-flag`);
    setError('');
    setMessage('');

    try {
      const { error: rpcError } = await supabase.rpc('be_finance_create_fraud_flag' as any, {
        p_reference_type: 'cod',
        p_reference_id: row.id,
        p_tracking_no: row.tracking_no,
        p_merchant_name: row.merchant_name,
        p_amount: row.amount,
        p_reason: reason,
        p_note: note,
        p_severity: severity,
      });

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setMessage(`${row.tracking_no} flagged for finance review.`);
        await loadFinance();
        setActiveTab('flags');
      }
    } finally {
      setActionLoading('');
    }
  }

  async function updateSettlement(row: SettlementRow, status: string) {
    const note = window.prompt(`Head Office note for ${status}`, row.head_office_note || '') || '';

    setActionLoading(`${row.id}-${status}`);
    setError('');
    setMessage('');

    try {
      const { error: rpcError } = await supabase.rpc('be_finance_settlement_action' as any, {
        p_request_id: row.id,
        p_status: status,
        p_note: note,
      });

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setMessage(`${row.request_no} updated to ${status}.`);
        await loadFinance();
      }
    } finally {
      setActionLoading('');
    }
  }

  async function createInvoice() {
    const merchantName = window.prompt('Merchant name');
    if (!merchantName) return;

    const periodLabel =
      window.prompt('Period label', new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' })) || '';
    const amountText = window.prompt('Invoice amount MMK', '0') || '0';
    const amount = toNumber(amountText);
    const note = window.prompt('Invoice note, optional', '') || '';

    if (!Number.isFinite(amount) || amount < 0) {
      setError('Invalid invoice amount.');
      return;
    }

    setActionLoading('create-invoice');
    setError('');
    setMessage('');

    try {
      const { error: rpcError } = await supabase.rpc('be_finance_create_invoice' as any, {
        p_merchant_name: merchantName,
        p_period_label: periodLabel,
        p_amount: amount,
        p_note: note,
      });

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setMessage('Invoice created.');
        await loadFinance();
        setActiveTab('invoices');
      }
    } finally {
      setActionLoading('');
    }
  }

  async function updateInvoice(row: InvoiceRow, status: string) {
    const note = window.prompt(`Invoice note for ${status}`, row.note || '') || '';

    setActionLoading(`${row.id}-${status}`);
    setError('');
    setMessage('');

    try {
      const { error: rpcError } = await supabase.rpc('be_finance_set_invoice_status' as any, {
        p_invoice_id: row.id,
        p_status: status,
        p_note: note,
      });

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setMessage(`${row.invoice_no} updated to ${status}.`);
        await loadFinance();
      }
    } finally {
      setActionLoading('');
    }
  }

  async function updateFlag(row: FraudFlagRow, status: string) {
    const note = window.prompt(`Resolution note for ${status}`, row.resolution_note || '') || '';

    setActionLoading(`${row.id}-${status}`);
    setError('');
    setMessage('');

    try {
      const { error: rpcError } = await supabase.rpc('be_finance_update_fraud_flag' as any, {
        p_flag_id: row.id,
        p_status: status,
        p_resolution_note: note,
      });

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setMessage(`${row.flag_no} updated to ${status}.`);
        await loadFinance();
      }
    } finally {
      setActionLoading('');
    }
  }

  function exportCsv() {
    const rows: string[][] = [];
    rows.push(['Section', 'Reference', 'Merchant / Employee', 'Amount', 'Status / Account', 'Date / Note']);

    safeSnapshot.cod.forEach((row) =>
      rows.push(['COD', row.tracking_no, row.merchant_name, String(row.amount), row.status, row.notes || ''])
    );

    safeSnapshot.settlements.forEach((row) =>
      rows.push([
        'Settlement',
        row.request_no,
        row.merchant_name,
        String(row.amount),
        row.status,
        row.head_office_note || row.note || '',
      ])
    );

    safeSnapshot.invoices.forEach((row) =>
      rows.push(['Invoice', row.invoice_no, row.merchant_name, String(row.amount), row.status, row.note || ''])
    );

    safeSnapshot.fraud_flags.forEach((row) =>
      rows.push(['Fraud Flag', row.flag_no, row.merchant_name, String(row.amount), row.status, row.reason || ''])
    );

    reports.ledger.forEach((row) =>
      rows.push(['Ledger', row.reference, row.description, String(row.cash_in - row.cash_out), row.account, row.date])
    );

    reports.employee_wallets.forEach((row) =>
      rows.push([
        'Employee Wallet',
        row.employee_id,
        row.employee_name,
        String(row.wallet_balance),
        row.role,
        `${row.delivered_ways} delivered ways`,
      ])
    );

    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = `britium-finance-export-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="text-3xl font-black text-slate-950">Finance Command Center</h1>
          <p className="mt-1 text-slate-500">
            COD reconciliation, merchant settlements, invoice approval, periodic reports and employee wallet commission.
          </p>

          {safeSnapshot.generated_at && (
            <p className="mt-1 text-xs text-slate-400">Last loaded: {formatDate(safeSnapshot.generated_at)}</p>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={loading}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>

          <Button onClick={() => loadFinance()} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Refresh
          </Button>
        </div>
      </div>

      {(error || message) && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
            error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {error || message}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard title="COD Total" value={formatMMK(safeSnapshot.summary.cod_total)} icon={WalletCards} tone="blue" />
        <StatCard
          title="Settlement Due"
          value={formatMMK(safeSnapshot.summary.settlement_due)}
          icon={CheckCircle2}
          tone="amber"
        />
        <StatCard title="Invoice Total" value={formatMMK(safeSnapshot.summary.invoice_total)} icon={FileText} tone="green" />
        <StatCard
          title="Open Fraud Flags"
          value={safeSnapshot.summary.open_fraud_flags}
          icon={ShieldAlert}
          tone="red"
        />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative w-full max-w-xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void loadFinance(search);
            }}
            placeholder="Search tracking, merchant, invoice, rider..."
            className="pl-10"
          />
        </div>

        <Button variant="outline" onClick={() => loadFinance(search)} disabled={loading}>
          Search
        </Button>

        <Button variant="outline" onClick={createInvoice} disabled={!!actionLoading}>
          <Plus className="mr-2 h-4 w-4" />
          New Invoice
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Report Start Date</label>
            <Input type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Report End Date</label>
            <Input type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} />
          </div>

          <Button onClick={loadPeriodReports} disabled={reportLoading}>
            {reportLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Generate Reports
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              activeTab === tab.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {tab.label}
            <span className="ml-2 text-xs text-slate-400">{filteredCounts[tab.id]}</span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {activeTab === 'cod' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Tracking</th>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Rider</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Collected At</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                      Loading finance data...
                    </td>
                  </tr>
                ) : safeSnapshot.cod.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No COD rows found.
                    </td>
                  </tr>
                ) : (
                  safeSnapshot.cod.map((row) => (
                    <tr key={row.id || row.tracking_no} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono font-bold">{row.tracking_no || '-'}</td>
                      <td className="px-4 py-3">{row.merchant_name || '-'}</td>
                      <td className="px-4 py-3">{row.rider_name || '-'}</td>
                      <td className="px-4 py-3 font-bold">{formatMMK(row.amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-3">{formatDate(row.collected_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateCodStatus(row, 'approved')}
                            disabled={!!actionLoading}
                          >
                            Approve
                          </Button>

                          <Button
                            size="sm"
                            onClick={() => updateCodStatus(row, 'reconciled')}
                            disabled={!!actionLoading}
                          >
                            Reconcile
                          </Button>

                          <Button size="sm" variant="destructive" onClick={() => flagCod(row)} disabled={!!actionLoading}>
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
        )}

        {activeTab === 'settlements' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                      Loading settlements...
                    </td>
                  </tr>
                ) : safeSnapshot.settlements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No settlements found.
                    </td>
                  </tr>
                ) : (
                  safeSnapshot.settlements.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono font-bold">{row.request_no}</td>
                      <td className="px-4 py-3">{row.merchant_name || '-'}</td>
                      <td className="px-4 py-3">{row.period_label || '-'}</td>
                      <td className="px-4 py-3 font-bold">{formatMMK(row.amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-3">{formatDate(row.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateSettlement(row, 'review')}
                            disabled={!!actionLoading}
                          >
                            Review
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateSettlement(row, 'approved')}
                            disabled={!!actionLoading}
                          >
                            Approve
                          </Button>

                          <Button size="sm" onClick={() => updateSettlement(row, 'paid')} disabled={!!actionLoading}>
                            Paid
                          </Button>

                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => updateSettlement(row, 'rejected')}
                            disabled={!!actionLoading}
                          >
                            Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                      Loading invoices...
                    </td>
                  </tr>
                ) : safeSnapshot.invoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      No invoices found.
                    </td>
                  </tr>
                ) : (
                  safeSnapshot.invoices.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono font-bold">{row.invoice_no}</td>
                      <td className="px-4 py-3">{row.merchant_name || '-'}</td>
                      <td className="px-4 py-3">{row.period_label || '-'}</td>
                      <td className="px-4 py-3 font-bold">{formatMMK(row.amount)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateInvoice(row, 'approved')}
                            disabled={!!actionLoading}
                          >
                            Approve
                          </Button>

                          <Button size="sm" onClick={() => updateInvoice(row, 'paid')} disabled={!!actionLoading}>
                            Paid
                          </Button>

                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => updateInvoice(row, 'void')}
                            disabled={!!actionLoading}
                          >
                            Void
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'flags' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3">Flag</th>
                  <th className="px-4 py-3">Tracking</th>
                  <th className="px-4 py-3">Merchant</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                      Loading fraud flags...
                    </td>
                  </tr>
                ) : safeSnapshot.fraud_flags.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                      No fraud/mismatch flags found.
                    </td>
                  </tr>
                ) : (
                  safeSnapshot.fraud_flags.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 font-mono font-bold">{row.flag_no}</td>
                      <td className="px-4 py-3">{row.tracking_no || '-'}</td>
                      <td className="px-4 py-3">{row.merchant_name || '-'}</td>
                      <td className="px-4 py-3 font-bold">{formatMMK(row.amount)}</td>
                      <td className="px-4 py-3">{row.reason || '-'}</td>
                      <td className="px-4 py-3">{row.severity || '-'}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateFlag(row, 'review')}
                            disabled={!!actionLoading}
                          >
                            Review
                          </Button>

                          <Button size="sm" onClick={() => updateFlag(row, 'resolved')} disabled={!!actionLoading}>
                            Resolve
                          </Button>

                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => updateFlag(row, 'closed')}
                            disabled={!!actionLoading}
                          >
                            Close
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-6 p-4">
            <div className="grid gap-4 md:grid-cols-4">
              <StatCard title="Cash In" value={formatMMK(reports.cash_balance.cash_in)} icon={WalletCards} tone="green" />
              <StatCard title="Cash Out" value={formatMMK(reports.cash_balance.cash_out)} icon={FileText} tone="red" />
              <StatCard
                title="Cash Balance"
                value={formatMMK(reports.cash_balance.closing_balance)}
                icon={CheckCircle2}
                tone="blue"
              />
              <StatCard
                title="Net Profit / Loss"
                value={formatMMK(reports.profit_loss.net_profit)}
                icon={ShieldAlert}
                tone={reports.profit_loss.net_profit >= 0 ? 'green' : 'red'}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="mb-4 text-lg font-black text-slate-900">Profit & Loss</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span>Delivery Revenue</span>
                    <b>{formatMMK(reports.profit_loss.delivery_revenue)}</b>
                  </div>
                  <div className="flex justify-between">
                    <span>Other Income</span>
                    <b>{formatMMK(reports.profit_loss.other_income)}</b>
                  </div>
                  <div className="flex justify-between text-red-600">
                    <span>Commission Expense</span>
                    <b>{formatMMK(reports.profit_loss.commission_expense)}</b>
                  </div>
                  <div className="flex justify-between text-red-600">
                    <span>Operating Expense</span>
                    <b>{formatMMK(reports.profit_loss.operating_expense)}</b>
                  </div>
                  <div className="flex justify-between border-t pt-3 text-base font-black">
                    <span>Net Profit / Loss</span>
                    <span>{formatMMK(reports.profit_loss.net_profit)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="mb-4 text-lg font-black text-slate-900">Cash Balance</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span>Opening Balance</span>
                    <b>{formatMMK(reports.cash_balance.opening_balance)}</b>
                  </div>
                  <div className="flex justify-between text-emerald-600">
                    <span>Cash In</span>
                    <b>{formatMMK(reports.cash_balance.cash_in)}</b>
                  </div>
                  <div className="flex justify-between text-red-600">
                    <span>Cash Out</span>
                    <b>{formatMMK(reports.cash_balance.cash_out)}</b>
                  </div>
                  <div className="flex justify-between border-t pt-3 text-base font-black">
                    <span>Closing Balance</span>
                    <span>{formatMMK(reports.cash_balance.closing_balance)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[1000px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Cash In</th>
                    <th className="px-4 py-3 text-right">Cash Out</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                  </tr>
                </thead>

                <tbody>
                  {reportLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                        Generating ledger...
                      </td>
                    </tr>
                  ) : reports.ledger.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        No ledger rows found for this period.
                      </td>
                    </tr>
                  ) : (
                    reports.ledger.map((row) => (
                      <tr key={row.id} className="border-t border-slate-100">
                        <td className="px-4 py-3">{formatDate(row.date)}</td>
                        <td className="px-4 py-3 font-mono font-bold">{row.reference}</td>
                        <td className="px-4 py-3">{row.account}</td>
                        <td className="px-4 py-3">{row.description}</td>
                        <td className="px-4 py-3 text-right text-emerald-600">{formatMMK(row.cash_in)}</td>
                        <td className="px-4 py-3 text-right text-red-600">{formatMMK(row.cash_out)}</td>
                        <td className="px-4 py-3 text-right font-bold">{formatMMK(row.balance)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'wallets' && (
          <div className="space-y-6 p-4">
            <div className="grid gap-4 md:grid-cols-4">
              <StatCard
                title="Employees With Wallets"
                value={reports.employee_wallets.length}
                icon={WalletCards}
                tone="blue"
              />
              <StatCard
                title="Total Commission"
                value={formatMMK(reports.employee_wallets.reduce((sum, row) => sum + row.commission_amount, 0))}
                icon={CheckCircle2}
                tone="green"
              />
              <StatCard
                title="Delivered Ways"
                value={reports.employee_wallets.reduce((sum, row) => sum + row.delivered_ways, 0)}
                icon={FileText}
                tone="amber"
              />
              <StatCard
                title="Wallet Payable"
                value={formatMMK(reports.employee_wallets.reduce((sum, row) => sum + row.wallet_balance, 0))}
                icon={ShieldAlert}
                tone="red"
              />
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[950px] text-sm">
                <thead className="bg-slate-50 text-left">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Assigned Ways</th>
                    <th className="px-4 py-3 text-right">Delivered Ways</th>
                    <th className="px-4 py-3 text-right">Rate / Way</th>
                    <th className="px-4 py-3 text-right">Commission</th>
                    <th className="px-4 py-3 text-right">Wallet Balance</th>
                  </tr>
                </thead>

                <tbody>
                  {reportLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin" />
                        Calculating employee wallets...
                      </td>
                    </tr>
                  ) : reports.employee_wallets.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        No employee wallet records found for this period.
                      </td>
                    </tr>
                  ) : (
                    reports.employee_wallets.map((row) => (
                      <tr key={`${row.role}-${row.employee_id}`} className="border-t border-slate-100">
                        <td className="px-4 py-3">
                          <div className="font-bold">{row.employee_name}</div>
                          <div className="text-xs text-slate-400">{row.employee_id}</div>
                        </td>
                        <td className="px-4 py-3 capitalize">{row.role}</td>
                        <td className="px-4 py-3 text-right">{row.assigned_ways}</td>
                        <td className="px-4 py-3 text-right">{row.delivered_ways}</td>
                        <td className="px-4 py-3 text-right">{formatMMK(row.commission_rate)}</td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-600">
                          {formatMMK(row.commission_amount)}
                        </td>
                        <td className="px-4 py-3 text-right font-black">{formatMMK(row.wallet_balance)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4" />
          <div>
            <p className="font-bold">Finance control rule</p>
            <p>
              Branch users can view finance data only. COD approvals, settlements, invoice approval, wallet payout and
              fraud resolution should remain Head Office controlled through role permissions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}