// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export type PickupRequest = {
  pickup_id: string; merchant_name?: string; sender_name?: string; pickup_address?: string;
  township?: string; parcel_count?: number; cod_amount?: number; branch_code?: string;
  status?: string; created_at?: string;
};
export type WayplanRow = {
  wayplan_id: string; status?: string; stop_count?: number; pickup_count?: number;
  rider_id?: string; created_at?: string;
};
export type WorkforcePerson = {
  id: string; full_name?: string; workforce_code?: string; branch_code?: string;
  role?: string; type?: string;
};
export type SupervisorSnapshot = {
  pickups: PickupRequest[]; workforce: WorkforcePerson[]; assignments: any[];
  wayplans: WayplanRow[]; cargoEvents: any[]; source: string; warnings: string[];
  metrics: { pendingWayplan: number; activeRows: number; exceptions: number; fleetReady: number };
};

async function rpc(name: string, args: any = {}) {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw error;
  return data;
}

export async function fetchSupervisorWorkflowSnapshot(): Promise<SupervisorSnapshot> {
  try {
    const data = await rpc('be_supervisor_workflow_snapshot', {});
    return {
      pickups: data?.pickups || [],
      workforce: data?.workforce || [],
      assignments: data?.assignments || [],
      wayplans: data?.wayplans || [],
      cargoEvents: data?.cargo_events || data?.cargoEvents || [],
      source: data?.source || 'be_supervisor_workflow_snapshot',
      warnings: data?.warnings || [],
      metrics: {
        pendingWayplan: Number(data?.metrics?.pending_wayplan || data?.metrics?.pendingWayplan || 0),
        activeRows: Number(data?.metrics?.active_rows || data?.metrics?.activeRows || 0),
        exceptions: Number(data?.metrics?.exceptions || 0),
        fleetReady: Number(data?.metrics?.fleet_ready || data?.metrics?.fleetReady || 0),
      },
    };
  } catch (err: any) {
    return { pickups:[], workforce:[], assignments:[], wayplans:[], cargoEvents:[], source:'fallback', warnings:[err?.message||String(err)], metrics:{pendingWayplan:0,activeRows:0,exceptions:0,fleetReady:0} };
  }
}

export async function assignSupervisorJob(params: { pickupId:string; jobType:string; riderId?:string; driverId?:string; helperId?:string; vehicleCode?:string; notes?:string }) {
  return rpc('be_supervisor_assign_job', { p_pickup_id: params.pickupId, p_job_type: params.jobType, p_rider_id: params.riderId||null, p_driver_id: params.driverId||null, p_helper_id: params.helperId||null, p_vehicle_code: params.vehicleCode||null, p_notes: params.notes||null });
}

export async function generateSupervisorWayplan(params: { pickupIds: string[]; notes?: string }) {
  return rpc('be_supervisor_generate_wayplan', { p_pickup_ids: params.pickupIds, p_notes: params.notes||null });
}

export async function dispatchSupervisorWayplan(params: { wayplanId:string; riderId?:string; driverId?:string; helperId?:string; vehicleCode?:string; notes?:string }) {
  return rpc('be_supervisor_dispatch_wayplan', { p_wayplan_id: params.wayplanId, p_rider_id: params.riderId||null, p_driver_id: params.driverId||null, p_helper_id: params.helperId||null, p_vehicle_code: params.vehicleCode||null, p_notes: params.notes||null });
}

export function filterWorkforce(workforce: WorkforcePerson[], role: string): WorkforcePerson[] {
  return workforce.filter(p => {
    const r = (p.role || p.type || '').toLowerCase();
    return r.includes(role.toLowerCase());
  });
}

export function displayPerson(workforce: WorkforcePerson[], id?: string): string {
  if (!id) return '-';
  const p = workforce.find(w => w.id === id);
  return p ? (p.full_name || p.workforce_code || id) : id;
}
