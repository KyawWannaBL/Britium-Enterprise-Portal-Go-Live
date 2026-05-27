// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// ── Icons (inline SVG to avoid lucide version issues) ──────────────────────
const Icon = ({ d, size = 18 }: any) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const icons: Record<string, string> = {
  dashboard:    'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  operations:   'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  supervisor:   'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0',
  dispatch:     'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  warehouse:    'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  customer:     'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  finance:      'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  analytics:    'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  admin:        'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  branch:       'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  rider:        'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  marketing:    'M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z',
  bell:         'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  logout:       'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  menu:         'M4 6h16M4 12h16M4 18h16',
  x:            'M6 18L18 6M6 6l12 12',
  chevron_right:'M9 5l7 7-7 7',
};

function asArray(value: any) {
  return Array.isArray(value) ? value : [];
}

// ── Nav groups ─────────────────────────────────────────────────────────────
const NAV_GROUPS = [
  {
    label: 'OPERATIONS', icon: 'operations',
    items: [
      { label: 'Dashboard',           path: '/dashboard',          icon: 'dashboard' },
      { label: 'Operations',          path: '/operations',         icon: 'operations' },
      { label: 'Supervisor',          path: '/supervisor',         icon: 'supervisor' },
      { label: 'Op. Manager',         path: '/operation-management', icon: 'operations' },
      { label: 'Dispatch',            path: '/dispatch',           icon: 'dispatch' },
      { label: 'Delivery Dispatch',   path: '/delivery-dispatch',  icon: 'dispatch' },
      { label: 'Delivery Workflow',   path: '/delivery-workflow',  icon: 'operations' },
      { label: 'Delivery Exceptions', path: '/delivery-exceptions',icon: 'operations' },
    ],
  },
  {
    label: 'CUSTOMER SERVICE', icon: 'customer',
    items: [
      { label: 'CS Portal',      path: '/customer-service',      icon: 'customer' },
      { label: 'CS Go-Live',     path: '/cs-go-live',            icon: 'customer' },
      { label: 'Merchant',       path: '/merchant',              icon: 'customer' },
      { label: 'Account Mgmt',   path: '/account-management',    icon: 'customer' },
    ],
  },
  {
    label: 'DATA ENTRY', icon: 'operations',
    items: [
      { label: 'Data Entry',      path: '/data-entry',           icon: 'operations' },
      { label: 'DE Dashboard',    path: '/data-entry-dashboard', icon: 'analytics' },
      { label: 'Batch Template',  path: '/batch-template',       icon: 'operations' },
    ],
  },
  {
    label: 'WAREHOUSE & FLEET', icon: 'warehouse',
    items: [
      { label: 'Warehouse',       path: '/warehouse',            icon: 'warehouse' },
      { label: 'Way Management',  path: '/way-management',       icon: 'dispatch' },
      { label: 'Wayplan Go-Live', path: '/wayplan-golive',       icon: 'dispatch' },
      { label: 'Hub (High Density)',path:'/delivery-hub',        icon: 'warehouse' },
    ],
  },
  {
    label: 'FINANCE', icon: 'finance',
    items: [
      { label: 'Finance',         path: '/finance',              icon: 'finance' },
      { label: 'COD Settlement',  path: '/cod-settlement',       icon: 'finance' },
      { label: 'COD Center',      path: '/cod-center',           icon: 'finance' },
      { label: 'Finance Reports', path: '/finance-reports',      icon: 'finance' },
      { label: 'Invoice Studio',  path: '/invoice-studio',       icon: 'finance' },
    ],
  },
  {
    label: 'FIELD TEAM', icon: 'rider',
    items: [
      { label: 'Rider Dashboard', path: '/rider/dashboard',      icon: 'rider' },
      { label: 'Driver',          path: '/driver',               icon: 'rider' },
      { label: 'Driver Dashboard',path: '/driver/dashboard',     icon: 'rider' },
      { label: 'Field Team',      path: '/field-team',           icon: 'rider' },
    ],
  },
  {
    label: 'GROWTH', icon: 'marketing',
    items: [
      { label: 'Marketing',         path: '/marketing',          icon: 'marketing' },
      { label: 'Marketing Portal',  path: '/marketing-portal',   icon: 'marketing' },
      { label: 'BD Manager',        path: '/bd-manager',         icon: 'marketing' },
    ],
  },
  {
    label: 'ADMINISTRATION', icon: 'admin',
    items: [
      { label: 'Admin / HR',      path: '/admin-hr',             icon: 'admin' },
      { label: 'Master Data',     path: '/master-data',          icon: 'admin' },
      { label: 'Branch Office',   path: '/branch-office',        icon: 'branch' },
      { label: 'Analytics',       path: '/analytics',            icon: 'analytics' },
      { label: 'Tariff Master',   path: '/tariff-master',        icon: 'finance' },
      { label: 'Tariff Go-Live',  path: '/tariff-golive',        icon: 'finance' },
    ],
  },
];

// ── Notification Bell ──────────────────────────────────────────────────────
function NotificationBell({ role, branch }: { role: string; branch?: string }) {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCount = useCallback(async () => {
    try {
      const { data } = await (supabase as any).rpc('be_get_notifications', {
        p_role: role, p_branch: branch || null, p_limit: 5
      });
      const arr = asArray(data);
      setNotes(arr);
      setCount(arr.filter((n: any) => !n.is_read).length);
    } catch { /* ignore — backend may not be migrated yet */ }
  }, [role, branch]);

  useEffect(() => {
    fetchCount();
    const t = setInterval(fetchCount, 60000);
    return () => clearInterval(t);
  }, [fetchCount]);

  async function markRead(ids: string[]) {
    const safeIds = asArray(ids);
    try {
      await (supabase as any).rpc('be_mark_notifications_read', { p_ids: safeIds });
      setNotes(prev => asArray(prev).map(n => safeIds.includes(n.id) ? { ...n, is_read: true } : n));
      setCount(prev => Math.max(0, prev - safeIds.length));
    } catch { /* ignore */ }
  }

  const safeNotes = asArray(notes);

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => { setOpen(o => !o); if (!open) fetchCount(); }}
        style={{
          position: 'relative', background: 'transparent', border: 'none',
          cursor: 'pointer', color: '#94a3b8', padding: '6px',
          borderRadius: '8px', display: 'flex', alignItems: 'center',
        }}
        title="Notifications"
      >
        <Icon d={icons.bell} size={20} />
        {count > 0 && (
          <span style={{
            position: 'absolute', top: 0, right: 0,
            background: '#f59e0b', color: '#0f172a',
            borderRadius: '50%', width: 16, height: 16,
            fontSize: 10, fontWeight: 800,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{count > 9 ? '9+' : count}</span>
        )}
      </button>
      {open && (
        <div style={{
          position: 'absolute', right: 0, top: '110%',
          background: '#1e293b', border: '1px solid #334155',
          borderRadius: 12, minWidth: 320, maxWidth: 380,
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          zIndex: 9999,
        }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #334155', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: 13 }}>NOTIFICATIONS</span>
            {safeNotes.some(n => !n.is_read) && (
              <button onClick={() => markRead(safeNotes.filter(n => !n.is_read).map(n => n.id))}
                style={{ background: 'transparent', border: 'none', color: '#f59e0b', fontSize: 11, cursor: 'pointer', fontWeight: 700 }}>
                Mark all read
              </button>
            )}
          </div>
          <div style={{ maxHeight: 320, overflowY: 'auto' }}>
            {safeNotes.length === 0 ? (
              <div style={{ padding: '24px 16px', color: '#64748b', fontSize: 13, textAlign: 'center' }}>
                No notifications
              </div>
            ) : safeNotes.map(n => (
              <div key={n.id} onClick={() => !n.is_read && markRead([n.id])}
                style={{
                  padding: '12px 16px', borderBottom: '1px solid #1e293b',
                  background: n.is_read ? 'transparent' : 'rgba(245,158,11,0.05)',
                  cursor: n.is_read ? 'default' : 'pointer',
                  transition: 'background 0.2s',
                }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  {!n.is_read && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#f59e0b', marginTop: 5, flexShrink: 0 }} />}
                  <div style={{ marginLeft: n.is_read ? 14 : 0 }}>
                    <p style={{ margin: 0, color: '#f1f5f9', fontSize: 13, fontWeight: n.is_read ? 400 : 600 }}>{n.title}</p>
                    {n.body && <p style={{ margin: '2px 0 0', color: '#94a3b8', fontSize: 12 }}>{n.body}</p>}
                    <p style={{ margin: '4px 0 0', color: '#475569', fontSize: 11 }}>
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {open && <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 9998 }} />}
    </div>
  );
}

// ── Sidebar item ───────────────────────────────────────────────────────────
function NavItem({ item, collapsed }: { item: any; collapsed: boolean }) {
  const location = useLocation();
  const active = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
  return (
    <Link to={item.path} style={{ textDecoration: 'none' }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: collapsed ? '10px 0' : '9px 14px',
        margin: '2px 8px', borderRadius: 8,
        justifyContent: collapsed ? 'center' : 'flex-start',
        background: active ? 'rgba(245,158,11,0.15)' : 'transparent',
        borderLeft: active ? '3px solid #f59e0b' : '3px solid transparent',
        color: active ? '#fbbf24' : '#94a3b8',
        fontSize: 12.5, fontWeight: active ? 700 : 400,
        letterSpacing: '0.02em',
        transition: 'all 0.15s',
      }}
        onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
        onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}
      >
        <Icon d={icons[item.icon] || icons.operations} size={15} />
        {!collapsed && <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>}
      </div>
    </Link>
  );
}

// ── Nav group ──────────────────────────────────────────────────────────────
function NavGroup({ group, collapsed }: { group: any; collapsed: boolean }) {
  const location = useLocation();
  const items = asArray(group?.items);
  const isGroupActive = items.some((i: any) => location.pathname.startsWith(i.path));
  const [open, setOpen] = useState(isGroupActive);

  return (
    <div>
      <button onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', gap: 8, width: '100%',
          padding: collapsed ? '10px 0' : '8px 22px',
          justifyContent: collapsed ? 'center' : 'space-between',
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: isGroupActive ? '#f59e0b' : '#475569',
          fontSize: 10, fontWeight: 800, letterSpacing: '0.12em',
          marginTop: 4,
        }}>
        {!collapsed && <span>{group.label}</span>}
        {collapsed && <Icon d={icons[group.icon] || icons.operations} size={16} />}
        {!collapsed && <Icon d={icons.chevron_right} size={12}
          style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />}
      </button>
      {(open || collapsed) && !collapsed && (
        <div>
          {items.map((item: any) => <NavItem key={item.path} item={item} collapsed={collapsed} />)}
        </div>
      )}
      {collapsed && (
        <div>
          {items.map((item: any) => <NavItem key={item.path} item={item} collapsed={collapsed} />)}
        </div>
      )}
    </div>
  );
}

// ── Main AppLayout ─────────────────────────────────────────────────────────
export default function AppLayout({ children }: { children?: React.ReactNode }) {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = profile?.app_role || user?.user_metadata?.role || 'operations';
  const branch = profile?.branch_code || 'YGN';
  const fullName = String(profile?.full_name || user?.email || 'User');
  const initials = fullName.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  const sidebarW = collapsed ? 64 : 240;

  const sidebarStyle: React.CSSProperties = {
    width: sidebarW, flexShrink: 0,
    background: '#0f172a',
    borderRight: '1px solid #1e293b',
    display: 'flex', flexDirection: 'column',
    height: '100vh', position: 'sticky', top: 0,
    transition: 'width 0.2s ease', overflow: 'hidden',
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0f172a', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div onClick={() => setMobileOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 40 }} />
      )}

      {/* Sidebar */}
      <aside style={sidebarStyle}>
        {/* Logo */}
        <div style={{
          padding: collapsed ? '20px 8px' : '20px 20px',
          borderBottom: '1px solid #1e293b',
          display: 'flex', alignItems: 'center', gap: 10,
          justifyContent: collapsed ? 'center' : 'space-between',
        }}>
          {!collapsed && (
            <Link to="/dashboard" style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column' }}>
              <span style={{ color: '#f59e0b', fontWeight: 900, fontSize: 15, letterSpacing: '0.12em' }}>BRITIUM</span>
              <span style={{ color: '#475569', fontSize: 9, letterSpacing: '0.2em', fontWeight: 600 }}>EXPRESS ENTERPRISE</span>
            </Link>
          )}
          <button onClick={() => setCollapsed(c => !c)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#475569', padding: 4, borderRadius: 6 }}>
            <Icon d={icons.menu} size={18} />
          </button>
        </div>

        {/* User badge */}
        {!collapsed && (
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #1e293b' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#0f172a', fontSize: 11, fontWeight: 900,
              }}>{initials}</div>
              <div style={{ overflow: 'hidden' }}>
                <p style={{ margin: 0, color: '#f1f5f9', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fullName}</p>
                <p style={{ margin: 0, color: '#f59e0b', fontSize: 10, fontWeight: 600, letterSpacing: '0.08em' }}>
                  {role.toUpperCase()} · {branch}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Nav scroll area */}
        <nav style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', paddingBottom: 16 }}>
          {asArray(NAV_GROUPS).map(group => (
            <NavGroup key={group.label} group={group} collapsed={collapsed} />
          ))}
        </nav>

        {/* Footer actions */}
        <div style={{ borderTop: '1px solid #1e293b', padding: collapsed ? '12px 8px' : '12px 16px', display: 'flex', alignItems: 'center', gap: 8, justifyContent: collapsed ? 'center' : 'flex-end' }}>
          <NotificationBell role={role} branch={branch} />
          <button onClick={handleSignOut} title="Sign out"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#475569', padding: 6, borderRadius: 8, display: 'flex', alignItems: 'center' }}>
            <Icon d={icons.logout} size={18} />
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        {children ?? <Outlet />}
      </main>
    </div>
  );
}

export { AppLayout };
