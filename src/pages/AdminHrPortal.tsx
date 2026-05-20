// @ts-nocheck
import { useEffect, useMemo, useState } from 'react'
import { Pencil, RefreshCw, Save } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'

interface EmployeeRow {
  id: string
  profile_id?: string | null
  employee_code?: string | null
  full_name?: string | null
  name?: string | null
  department?: string | null
  title?: string | null
  role?: string | null
  type?: string | null
  phone?: string | null
  email?: string | null
  branch_name?: string | null
  zone?: string | null
  employment_status?: string | null
  status?: string | null
}

interface AccessRow {
  id: string
  full_name?: string | null
  email?: string | null
  role?: string | null
  is_active?: boolean | null
  status?: string | null
}

const emptyEmployee: EmployeeRow = {
  id: '',
  employee_code: '',
  full_name: '',
  department: '',
  title: '',
  role: '',
  phone: '',
  email: '',
  branch_name: '',
  employment_status: 'active',
}

function employeeName(row: EmployeeRow) {
  return row.full_name || row.name || '-'
}

export default function AdminHrPortal() {
  const [tab, setTab] = useState('employees')
  const [employees, setEmployees] = useState<EmployeeRow[]>([])
  const [users, setUsers] = useState<AccessRow[]>([])
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<EmployeeRow | null>(null)
  const [message, setMessage] = useState('')

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()
    if (!term) return employees
    return employees.filter((row) => [employeeName(row), row.email, row.phone, row.department, row.title, row.branch_name, row.role, row.zone].filter(Boolean).some((v) => String(v).toLowerCase().includes(term)))
  }, [employees, search])

  useEffect(() => {
    void loadData()
  }, [])

  async function loadData() {
    setMessage('')
    try {
      const [staffRes, userRes] = await Promise.all([
        supabase.from('staff_master').select('*').order('full_name', { ascending: true }),
        supabase.from('profiles').select('id,full_name,email,role,is_active,status').order('full_name', { ascending: true }).limit(300),
      ])

      if (staffRes.error) {
        const fallback = await supabase.from('staff_master').select('*').order('name', { ascending: true })
        if (fallback.error) throw fallback.error
        setEmployees((fallback.data ?? []) as EmployeeRow[])
      } else {
        setEmployees((staffRes.data ?? []) as EmployeeRow[])
      }

      if (!userRes.error) setUsers((userRes.data ?? []) as AccessRow[])
    } catch (error) {
      console.error(error)
      setMessage('Unable to load Admin & HR data.')
    }
  }

  async function saveEmployee() {
    if (!editing) return
    try {
      const payload = {
        full_name: editing.full_name || editing.name || null,
        name: editing.full_name || editing.name || null,
        department: editing.department || null,
        title: editing.title || null,
        role: editing.role || editing.type || null,
        type: editing.role || editing.type || null,
        phone: editing.phone || null,
        email: editing.email || null,
        branch_name: editing.branch_name || null,
        employment_status: editing.employment_status || editing.status || 'active',
        status: editing.employment_status || editing.status || 'active',
      }

      if (editing.id) {
        const { error } = await supabase.from('staff_master').update(payload as any).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('staff_master').insert({ ...payload, employee_code: editing.employee_code || null } as any)
        if (error) throw error
      }

      if (editing.profile_id) {
        await supabase.from('profiles').update({
          full_name: editing.full_name || editing.name || null,
          phone: editing.phone || null,
          role: editing.role || editing.type || null,
        } as any).eq('id', editing.profile_id)
      }

      setMessage('Employee saved successfully.')
      setEditing(null)
      await loadData()
    } catch (error) {
      console.error(error)
      setMessage('Employee save failed.')
    }
  }

  const activeEmployees = employees.filter((e) => (e.employment_status || e.status || 'active').toLowerCase() === 'active').length
  const activeUsers = users.filter((u) => u.is_active !== false && (u.status || 'active') !== 'suspended').length

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Admin &amp; HR Portal</h1>
          <p className="text-muted-foreground">Employee management, leave approvals, access control and HR reporting.</p>
        </div>
        <Button variant="outline" onClick={loadData}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
      </div>

      {message && <Alert><AlertDescription>{message}</AlertDescription></Alert>}

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="rounded-2xl border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Employees</p><p className="text-3xl font-bold">{employees.length}</p></Card>
        <Card className="rounded-2xl border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Active Employees</p><p className="text-3xl font-bold">{activeEmployees}</p></Card>
        <Card className="rounded-2xl border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Access Users</p><p className="text-3xl font-bold">{users.length}</p></Card>
        <Card className="rounded-2xl border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Active Users</p><p className="text-3xl font-bold">{activeUsers}</p></Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="employees">Employees</TabsTrigger><TabsTrigger value="access">Admin/Access</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger></TabsList>

        <TabsContent value="overview">
          <Card className="rounded-2xl border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">HR go-live readiness</h2>
            <p className="mt-2 text-sm text-muted-foreground">Employee records are now editable. Keep role, branch, phone, email, rider/driver/helper title and employment status updated so assignment and delivery workflow screens have accurate data.</p>
          </Card>
        </TabsContent>

        <TabsContent value="employees">
          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
              <Input className="max-w-md" placeholder="Search employee..." value={search} onChange={(e) => setSearch(e.target.value)} />
              <Button onClick={() => setEditing({ ...emptyEmployee })}>Add Employee</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="bg-slate-50"><tr><th className="p-3 text-left">Name</th><th className="p-3 text-left">Department</th><th className="p-3 text-left">Title</th><th className="p-3 text-left">Role</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Branch/Zone</th><th className="p-3 text-left">Phone</th><th className="p-3 text-left">Email</th><th className="p-3 text-right">Action</th></tr></thead>
                <tbody>{filtered.length === 0 ? <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">No employees found.</td></tr> : filtered.map((row) => <tr key={row.id} className="border-t"><td className="p-3 font-medium">{employeeName(row)}</td><td className="p-3">{row.department || 'N/A'}</td><td className="p-3">{row.title || row.type || 'N/A'}</td><td className="p-3">{row.role || row.type || 'N/A'}</td><td className="p-3"><Badge variant={(row.employment_status || row.status || 'active') === 'active' ? 'default' : 'secondary'}>{row.employment_status || row.status || 'active'}</Badge></td><td className="p-3">{row.branch_name || row.zone || 'N/A'}</td><td className="p-3">{row.phone || 'N/A'}</td><td className="p-3">{row.email || 'N/A'}</td><td className="p-3 text-right"><Button variant="outline" size="sm" onClick={() => setEditing({ ...row, full_name: employeeName(row), role: row.role || row.type, employment_status: row.employment_status || row.status || 'active' })}><Pencil className="mr-2 h-4 w-4" />Edit</Button></td></tr>)}</tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="access">
          <Card className="rounded-2xl border-slate-200 bg-white shadow-sm">
            <div className="border-b p-4"><h2 className="font-semibold">Admin / Access</h2><p className="text-sm text-muted-foreground">User account creation should remain controlled by Super Admin or an authorized role. This screen reads access users and keeps role visibility in one place.</p></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[750px] text-sm"><thead className="bg-slate-50"><tr><th className="p-3 text-left">User</th><th className="p-3 text-left">Email</th><th className="p-3 text-left">Role</th><th className="p-3 text-left">Status</th></tr></thead><tbody>{users.length === 0 ? <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No users found.</td></tr> : users.map((u) => <tr key={u.id} className="border-t"><td className="p-3">{u.full_name || '-'}</td><td className="p-3">{u.email || '-'}</td><td className="p-3">{u.role || '-'}</td><td className="p-3"><Badge variant={u.is_active === false ? 'secondary' : 'default'}>{u.is_active === false ? 'Inactive' : (u.status || 'Active')}</Badge></td></tr>)}</tbody></table></div>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card className="rounded-2xl border-slate-200 bg-white p-5 shadow-sm">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border p-4"><p className="text-sm text-slate-500">Without phone</p><p className="mt-2 text-2xl font-bold">{employees.filter((e) => !e.phone).length}</p></div>
              <div className="rounded-xl border p-4"><p className="text-sm text-slate-500">Without email</p><p className="mt-2 text-2xl font-bold">{employees.filter((e) => !e.email).length}</p></div>
              <div className="rounded-xl border p-4"><p className="text-sm text-slate-500">Without branch/zone</p><p className="mt-2 text-2xl font-bold">{employees.filter((e) => !e.branch_name && !e.zone).length}</p></div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editing?.id ? 'Edit Employee' : 'Add Employee'}</DialogTitle></DialogHeader>
          {editing && <div className="grid gap-4 md:grid-cols-2">
            <Input placeholder="Employee code" value={editing.employee_code || ''} onChange={(e) => setEditing({ ...editing, employee_code: e.target.value })} />
            <Input placeholder="Full name" value={editing.full_name || editing.name || ''} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} />
            <Input placeholder="Department" value={editing.department || ''} onChange={(e) => setEditing({ ...editing, department: e.target.value })} />
            <Input placeholder="Title" value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            <Input placeholder="Role" value={editing.role || editing.type || ''} onChange={(e) => setEditing({ ...editing, role: e.target.value })} />
            <Input placeholder="Branch / Zone" value={editing.branch_name || editing.zone || ''} onChange={(e) => setEditing({ ...editing, branch_name: e.target.value })} />
            <Input placeholder="Phone" value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
            <Input placeholder="Email" value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
            <select className="h-10 rounded-md border px-3 md:col-span-2" value={editing.employment_status || editing.status || 'active'} onChange={(e) => setEditing({ ...editing, employment_status: e.target.value })}>
              <option value="active">active</option><option value="inactive">inactive</option><option value="suspended">suspended</option><option value="terminated">terminated</option>
            </select>
          </div>}
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={saveEmployee}><Save className="mr-2 h-4 w-4" />Save changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
