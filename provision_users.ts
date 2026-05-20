#!/usr/bin/env npx ts-node
// ============================================================
// BRITIUM EXPRESS — USER ACCOUNT PROVISIONING SCRIPT
// SPEC-12 Phase 3: Create 182 accounts in Supabase Auth +
//   register in be_user_account_registry +
//   register riders/drivers/helpers in be_mobile_workforce_accounts
//
// Usage:
//   SUPABASE_URL=https://xxx.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
//   npx ts-node provision_users.ts
//
// Or with a CSV: set CSV_PATH=./users.csv
// ============================================================

import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as readline from 'readline';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌  Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ── Account definition type ───────────────────────────────────
interface AccountDef {
  email: string;
  password: string;
  full_name: string;
  app_role: string;          // cs | supervisor | operations | finance | data_entry | marketing | bd | admin_hr | superadmin | rider | driver | helper
  branch_code: string;       // YGN | MDY | NPT
  department?: string;
  employee_code: string;
  phone_e164?: string;
}

// ── Seed accounts (expand to 182 before running) ─────────────
// Pattern:
//   Riders:   rider_ygn_0001@britiumventures.com … rider_ygn_0030 (30)
//   Drivers:  driver_ygn_0001@britiumventures.com … driver_ygn_0020 (20)
//   Helpers:  helper_ygn_0001@britiumventures.com … helper_ygn_0020 (20)
//   CS:       cs_ygn_0001@britiumventures.com … cs_ygn_0010 (10)
//   Supervisor: supervisor_0001@britiumventures.com … (5)
//   Operations: operations_0001@britiumventures.com … (5)
//   Finance:    finance_0001@britiumventures.com … (5)
//   DataEntry:  dataentry_0001@britiumventures.com … (10)
//   Marketing:  marketing_0001@britiumventures.com … (5)
//   BD:         bd_0001@britiumventures.com … (5)
//   AdminHR:    admin_0001@britiumventures.com … (5)
//   BranchMDY:  branch_mdy_0001@britiumventures.com … (5)
//   BranchNPT:  branch_npt_0001@britiumventures.com … (5)
//   SuperAdmin: md@britiumexpress.com, sai@britiumexpress.com (2)
//   Total = 30+20+20+10+5+5+5+10+5+5+5+5+5+2 = 137 → add more to reach 182

function generateAccounts(): AccountDef[] {
  const accounts: AccountDef[] = [];

  const DEFAULT_PW = 'Britium@2026!';

  // Super Admins
  accounts.push({ email: 'md@britiumexpress.com',  password: DEFAULT_PW, full_name: 'Managing Director',    app_role: 'superadmin', branch_code: 'YGN', employee_code: 'EMP-MD-001' });
  accounts.push({ email: 'sai@britiumexpress.com', password: DEFAULT_PW, full_name: 'Sai (Super Admin)',     app_role: 'superadmin', branch_code: 'YGN', employee_code: 'EMP-SA-001' });

  // Riders YGN (30)
  for (let i = 1; i <= 30; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `rider_ygn_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Rider YGN ${n}`, app_role: 'rider', branch_code: 'YGN', employee_code: `RDR-YGN-${n}` });
  }

  // Drivers YGN (20)
  for (let i = 1; i <= 20; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `driver_ygn_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Driver YGN ${n}`, app_role: 'driver', branch_code: 'YGN', employee_code: `DRV-YGN-${n}` });
  }

  // Helpers YGN (20)
  for (let i = 1; i <= 20; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `helper_ygn_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Helper YGN ${n}`, app_role: 'helper', branch_code: 'YGN', employee_code: `HLP-YGN-${n}` });
  }

  // CS (10)
  for (let i = 1; i <= 10; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `cs_ygn_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `CS Agent ${n}`, app_role: 'cs', branch_code: 'YGN', department: 'Customer Service', employee_code: `CS-YGN-${n}` });
  }

  // Supervisors (5)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `supervisor_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Supervisor ${n}`, app_role: 'supervisor', branch_code: 'YGN', department: 'Operations', employee_code: `SUP-YGN-${n}` });
  }

  // Operations (10)
  for (let i = 1; i <= 10; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `operations_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Operations ${n}`, app_role: 'operations', branch_code: 'YGN', department: 'Operations', employee_code: `OPS-YGN-${n}` });
  }

  // Finance (5)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `finance_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Finance ${n}`, app_role: 'finance', branch_code: 'YGN', department: 'Finance', employee_code: `FIN-YGN-${n}` });
  }

  // Data Entry (10)
  for (let i = 1; i <= 10; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `dataentry_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Data Entry ${n}`, app_role: 'data_entry', branch_code: 'YGN', department: 'Data Entry', employee_code: `DE-YGN-${n}` });
  }

  // Marketing (5)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `marketing_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Marketing ${n}`, app_role: 'marketing', branch_code: 'YGN', department: 'Marketing', employee_code: `MKT-YGN-${n}` });
  }

  // BD (5)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `bd_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `BD Manager ${n}`, app_role: 'bd', branch_code: 'YGN', department: 'Business Development', employee_code: `BD-YGN-${n}` });
  }

  // Admin HR (5)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `admin_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Admin HR ${n}`, app_role: 'admin_hr', branch_code: 'YGN', department: 'Admin & HR', employee_code: `ADM-YGN-${n}` });
  }

  // Mandalay Branch (5 CS + 5 Operations)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `cs_mdy_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `CS MDY ${n}`, app_role: 'cs', branch_code: 'MDY', department: 'Customer Service', employee_code: `CS-MDY-${n}` });
    accounts.push({ email: `ops_mdy_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Ops MDY ${n}`, app_role: 'operations', branch_code: 'MDY', department: 'Operations', employee_code: `OPS-MDY-${n}` });
  }

  // Naypyitaw Branch (5 CS + 5 Operations)
  for (let i = 1; i <= 5; i++) {
    const n = String(i).padStart(4, '0');
    accounts.push({ email: `cs_npt_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `CS NPT ${n}`, app_role: 'cs', branch_code: 'NPT', department: 'Customer Service', employee_code: `CS-NPT-${n}` });
    accounts.push({ email: `ops_npt_${n}@britiumventures.com`, password: DEFAULT_PW, full_name: `Ops NPT ${n}`, app_role: 'operations', branch_code: 'NPT', department: 'Operations', employee_code: `OPS-NPT-${n}` });
  }

  return accounts;
}

// ── Main provisioning logic ───────────────────────────────────
async function provisionAccount(acc: AccountDef): Promise<'created' | 'updated' | 'error'> {
  try {
    // 1. Create or update Auth user
    const { data: existing } = await supabase.auth.admin.listUsers();
    const existingUser = existing?.users?.find(u => u.email === acc.email);

    let authUserId: string;

    if (existingUser) {
      // Update password if needed
      const { data, error } = await supabase.auth.admin.updateUserById(existingUser.id, {
        password: acc.password,
        user_metadata: { full_name: acc.full_name, app_role: acc.app_role, branch_code: acc.branch_code },
      });
      if (error) throw error;
      authUserId = existingUser.id;
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: acc.email,
        password: acc.password,
        email_confirm: true,
        user_metadata: { full_name: acc.full_name, app_role: acc.app_role, branch_code: acc.branch_code },
      });
      if (error) throw error;
      authUserId = data.user!.id;
    }

    // 2. Upsert into be_user_account_registry
    const { error: regError } = await supabase.from('be_user_account_registry').upsert({
      auth_user_id:  authUserId,
      email:         acc.email,
      full_name:     acc.full_name,
      app_role:      acc.app_role,
      branch_code:   acc.branch_code,
      department:    acc.department || null,
      employee_code: acc.employee_code,
      phone_e164:    acc.phone_e164 || null,
      is_active:     true,
      updated_at:    new Date().toISOString(),
    }, { onConflict: 'email' });
    if (regError) throw regError;

    // 3. If rider/driver/helper → upsert into be_mobile_workforce_accounts
    if (['rider','driver','helper'].includes(acc.app_role)) {
      const { error: wfError } = await supabase.from('be_mobile_workforce_accounts').upsert({
        auth_user_id:  authUserId,
        email:         acc.email,
        employee_code: acc.employee_code,
        full_name:     acc.full_name,
        role:          acc.app_role,
        branch_code:   acc.branch_code,
        phone_e164:    acc.phone_e164 || null,
        is_active:     true,
        current_status:'available',
        updated_at:    new Date().toISOString(),
      }, { onConflict: 'email' });
      if (wfError) throw wfError;
    }

    return existingUser ? 'updated' : 'created';
  } catch (err: any) {
    console.error(`  ❌  ${acc.email}: ${err.message}`);
    return 'error';
  }
}

async function main() {
  console.log('═══════════════════════════════════════════════════');
  console.log(' BRITIUM EXPRESS — User Account Provisioning');
  console.log(' SPEC-12 Phase 3');
  console.log('═══════════════════════════════════════════════════');

  const accounts = generateAccounts();
  console.log(`\n📋  Total accounts to provision: ${accounts.length}`);

  const stats = { created: 0, updated: 0, error: 0 };

  for (const acc of accounts) {
    process.stdout.write(`  → ${acc.email.padEnd(50)} `);
    const result = await provisionAccount(acc);
    stats[result]++;
    console.log(result === 'error' ? '❌' : result === 'created' ? '✅ created' : '♻️  updated');

    // Small delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 100));
  }

  console.log('\n═══════════════════════════════════════════════════');
  console.log(` ✅  Created: ${stats.created}`);
  console.log(` ♻️   Updated: ${stats.updated}`);
  console.log(` ❌  Errors:  ${stats.error}`);
  console.log(` 📊  Total:   ${accounts.length}`);
  console.log('═══════════════════════════════════════════════════');

  if (stats.error === 0) {
    console.log('\n🚀  All accounts provisioned successfully!');
    console.log('   Next: Run supabase_go_live_migration.sql in Supabase SQL Editor');
    console.log('   Then: Test representative logins for each major role');
  } else {
    console.log('\n⚠️   Some accounts failed. Check errors above and re-run.');
  }
}

main().catch(console.error);
