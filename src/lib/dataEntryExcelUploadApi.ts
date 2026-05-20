// @ts-nocheck
import * as XLSX from 'xlsx';
import { supabase } from '@/integrations/supabase/client';

export type DataEntryUploadRow = Record<string, string | number | boolean | null | undefined>;

export type UploadExcelRowsParams = {
  fileName: string;
  rows: DataEntryUploadRow[];
  sourcePortal?: 'data_entry' | 'merchant_portal' | 'customer_portal';
  accountType?: 'internal' | 'merchant' | 'customer';
  accountId?: string | null;
};

export type UploadDataEntryExcelFileParams = {
  file: File;
  uploadType: 'pickup' | 'delivery';
  uploadedByRole?: 'data_entry' | 'merchant_portal' | 'customer_portal';
  uploadedByUserId?: string | null;
  accountType?: 'internal' | 'merchant' | 'customer';
  accountId?: string | null;
};

function clean(value: unknown): string | number | boolean | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;

  const text = String(value).trim();
  return text === '' ? null : text;
}

function numberValue(value: unknown): number {
  if (value === undefined || value === null || value === '') return 0;

  const numeric = Number(String(value).replace(/,/g, '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(numeric) ? numeric : 0;
}

function readFirstNonEmpty(raw: Record<string, any>, keys: string[]) {
  for (const key of keys) {
    const value = clean(raw[key]);
    if (value !== null && value !== '') return value;
  }

  return null;
}

export function normalizeExcelRow(raw: Record<string, any>, index = 0): DataEntryUploadRow {
  const itemValue = numberValue(
    readFirstNonEmpty(raw, [
      'Item Value',
      'Item Price',
      'ပစ္စည်းတန်ဖိုး',
      'item_value',
      'item_price',
    ])
  );

  const deliveryFee = numberValue(
    readFirstNonEmpty(raw, [
      'Delivery Fee',
      'Delivery Fee OS',
      'ပို့ဆောင်ခ',
      'delivery_fee',
      'delivery_fee_os',
    ])
  );

  const codAmount = numberValue(
    readFirstNonEmpty(raw, [
      'COD Amount',
      'COD',
      'Collect Amount',
      'ငွေကောက်ရန်',
      'cod_amount',
      'actual_collect',
    ])
  );

  const prepaidAmount = numberValue(
    readFirstNonEmpty(raw, [
      'Prepaid Amount',
      'Prepaid',
      'prepaid_amount',
    ])
  );

  return {
    source_row_no: readFirstNonEmpty(raw, ['Source Row No', 'Row No', 'No', 'စဉ်']) ?? index + 1,
    upload_action: readFirstNonEmpty(raw, ['Upload Action']) ?? 'new',
    requester_type: readFirstNonEmpty(raw, ['Requester Type']) ?? 'merchant',

    merchant_id: readFirstNonEmpty(raw, ['Merchant ID', 'Account ID', 'merchant_id']),
    merchant_name: readFirstNonEmpty(raw, [
      'Merchant / Sender Name',
      'Merchant Name',
      'Merchant',
      'Account Name',
      'Merchant /Sender',
      'merchant_name',
      'sender_name',
    ]),

    sender_name: readFirstNonEmpty(raw, [
      'Sender Name',
      'Merchant / Sender Name',
      'Merchant Name',
      'sender_name',
    ]),
    sender_phone: readFirstNonEmpty(raw, [
      'Sender Phone',
      'Contact Phone',
      'Phone',
      'sender_phone',
      'contact_phone',
    ]),

    pickup_address: readFirstNonEmpty(raw, [
      'Pickup Address',
      'Pickup Full Address',
      'pickup_address',
      'full_pickup_address',
    ]),
    pickup_township: readFirstNonEmpty(raw, [
      'Pickup Township',
      'Pickup Town',
      'pickup_township',
    ]),
    pickup_city: readFirstNonEmpty(raw, [
      'Pickup City',
      'City',
      'pickup_city',
      'destination',
    ]),
    pickup_time: readFirstNonEmpty(raw, [
      'Pickup Time',
      'Ready Time',
      'pickup_time',
      'ready_time',
    ]),

    recipient_name: readFirstNonEmpty(raw, [
      'Recipient Name',
      'Receiver Name',
      'Customer Name',
      'လက်ခံသူအမည် (Reciever Name)',
      'recipient_name',
      'customer_name',
    ]),
    recipient_phone: readFirstNonEmpty(raw, [
      'Recipient Phone',
      'Receiver Phone',
      'Customer Phone',
      'ဆက်သွယ်ရန်ဖုန်း',
      'recipient_phone',
      'customer_phone',
    ]),
    delivery_township: readFirstNonEmpty(raw, [
      'Delivery Township',
      'Township',
      'မြို့နယ်',
      'delivery_township',
      'township',
    ]),
    delivery_city: readFirstNonEmpty(raw, [
      'Delivery City',
      'City',
      'Destination',
      'delivery_city',
      'destination',
    ]),
    delivery_address: readFirstNonEmpty(raw, [
      'Delivery Address',
      'Address',
      'ပို့ဆောင်ရမည့်လိပ်စာ',
      'delivery_address',
    ]),

    item_value: itemValue,
    item_price: itemValue,
    delivery_fee: deliveryFee,
    weight_kg: numberValue(
      readFirstNonEmpty(raw, [
        'Weight KG',
        'Weight',
        'ပစ္စည်းအလေးချိန်(ကီလို)',
        'weight_kg',
      ])
    ),
    extra_weight_fee: numberValue(
      readFirstNonEmpty(raw, [
        'Extra Weight Fee',
        'ကီလိုအပိုကြေး',
        'extra_weight_fee',
      ])
    ),
    prepaid_amount: prepaidAmount,
    cod_amount: codAmount || Math.max(0, itemValue + deliveryFee - prepaidAmount),

    destination: readFirstNonEmpty(raw, ['Destination', 'Delivery City', 'delivery_city']),
    payment_method: readFirstNonEmpty(raw, ['Payment Method', 'payment_method']) ?? 'cod',
    service_type: readFirstNonEmpty(raw, ['Service Type', 'service_type']) ?? 'standard',
    priority: readFirstNonEmpty(raw, ['Priority', 'priority']) ?? 'normal',

    pickup_by_1: readFirstNonEmpty(raw, ['Pickup By 1', 'pickup_by_1']),
    pickup_by_2: readFirstNonEmpty(raw, ['Pickup By 2', 'pickup_by_2']),
    remarks: readFirstNonEmpty(raw, ['Remarks', 'Special Instructions', 'Notes', 'remarks', 'notes']),
  };
}

export async function parseExcelFile(file: File): Promise<DataEntryUploadRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  const preferredSheet =
    workbook.SheetNames.find((name) =>
      ['data_entry_upload_template', 'delivery', 'pickup', 'archived_uploaded_sample_removed_for_production'].includes(
        name.trim().toLowerCase()
      )
    ) || workbook.SheetNames[0];

  const sheet = workbook.Sheets[preferredSheet];

  if (!sheet) {
    throw new Error('No worksheet found in uploaded file.');
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
    defval: '',
    raw: false,
  });

  return rawRows
    .map((row, index) => normalizeExcelRow(row, index))
    .filter((row) => {
      return Boolean(
        row.merchant_name ||
          row.sender_name ||
          row.recipient_name ||
          row.recipient_phone ||
          row.delivery_address ||
          row.pickup_address
      );
    });
}

export async function uploadExcelRowsToBackend(params: UploadExcelRowsParams) {
  const { data, error } = await (supabase as any).rpc('be_upload_excel_rows', {
    p_file_name: params.fileName,
    p_rows: params.rows,
    p_source_portal: params.sourcePortal || 'data_entry',
    p_account_type: params.accountType || 'internal',
    p_account_id: params.accountId || null,
  });

  if (error) {
    console.error('be_upload_excel_rows failed:', error);
    throw error;
  }

  return data as any;
}

export async function uploadDataEntryExcelFile(params: UploadDataEntryExcelFileParams) {
  const rows = await parseExcelFile(params.file);

  if (rows.length === 0) {
    throw new Error('No valid upload rows found in the selected Excel file.');
  }

  const sourcePortal =
    params.uploadedByRole === 'merchant_portal'
      ? 'merchant_portal'
      : params.uploadedByRole === 'customer_portal'
        ? 'customer_portal'
        : 'data_entry';

  const result = await uploadExcelRowsToBackend({
    fileName: params.file.name,
    rows,
    sourcePortal,
    accountType: params.accountType || 'internal',
    accountId: params.accountId || params.uploadedByUserId || null,
  });

  const results = Array.isArray(result?.results) ? result.results : Array.isArray(result) ? result : [];

  return {
    ...result,
    parsed_count: rows.length,
    created_count:
      Number(result?.synced_rows ?? result?.created_count ?? results.filter((row: any) => row?.ok !== false).length) || 0,
    failed_count:
      Number(result?.rejected_rows ?? result?.failed_count ?? results.filter((row: any) => row?.ok === false).length) || 0,
    results,
  };
}