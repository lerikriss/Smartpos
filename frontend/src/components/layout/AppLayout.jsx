import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import useAuthStore from '../../context/authStore';
import useBusinessStore from '../../context/businessStore';
import useNotificationStore from '../../context/notificationStore';
import toast from 'react-hot-toast';

const OWNER_NAV = [
  { icon: '🏠', label: 'Dashboard', path: '/dashboard' },
];

const BUSINESS_NAV = (id) => [
  { icon: '📊', label: 'Overview', path: `/business/${id}` },
  { icon: '🛒', label: 'Orders', path: `/business/${id}/orders` },
  { icon: '🍽️', label: 'Products', path: `/business/${id}/products` },
  { icon: '🪑', label: 'Tables', path: `/business/${id}/tables`, feature: 'tables' },
  { icon: '📦', label: 'Inventory', path: `/store/${id}` },
  { icon: '🧾', label: 'Recipes', path: `/business/${id}/recipes`, feature: 'recipes' },
  { icon: '📈', label: 'Analytics', path: `/business/${id}/analytics` },
  { icon: '👥', label: 'Staff', path: `/business/${id}/staff` },
  { icon: '⚙️', label: 'Settings', path: `/business/${id}/settings` },
];

const OPERATIONAL_NAV = (id) => [
  { icon: '🛒', label: 'POS Terminal', path: `/pos/${id}` },
  { icon: '🍳', label: 'Kitchen', path: `/kitchen/${id}` },
];

export default function AppLayout({ children, title }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { businessId } = useParams();
  const { user, logout } = useAuthStore();
  const { activeBusiness, businesses, setActiveBusiness } = useBusinessStore();
  const { unreadCount } = useNotificationStore();
  const [collapsed, setCollapsed] = useState(false);
  const [showBizSwitcher, setShowBizSwitcher] = useState(false);

  const activeId = businessId || activeBusiness?._id;
  const features = activeBusiness?.features || {};

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/login');
  };

  const navItems = activeId
    ? BUSINESS_NAV(activeId).filter(item => !item.feature || features[item.feature])
    : OWNER_NAV;

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <div style={styles.layout}>
      {/* Sidebar */}
      <aside style={{ ...styles.sidebar, width: collapsed ? '72px' : '240px' }}>
        {/* Logo */}
        <div style={styles.sidebarTop}>
          <div style={styles.logoArea} onClick={() => navigate('/dashboard')}>
            <span style={styles.logoIcon}>⚡</span>
            {!collapsed && <span style={styles.logoText}>SmartPOS</span>}
          </div>
          <button style={styles.collapseBtn} onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? '→' : '←'}
          </button>
        </div>

        {/* Business Switcher */}
        {!collapsed && activeId && (
          <div style={styles.bizSwitcher} onClick={() => setShowBizSwitcher(!showBizSwitcher)}>
            <div style={styles.bizInfo}>
              <div style={styles.bizDot} />
              <div>
                <div style={styles.bizName}>{activeBusiness?.name || 'Select Business'}</div>
                <div style={styles.bizType}>{activeBusiness?.type}</div>
              </div>
            </div>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>▼</span>
          </div>
        )}

        {/* Business dropdown */}
        {showBizSwitcher && !collapsed && (
          <div style={styles.bizDropdown}>
            {businesses.map(b => (
              <div key={b._id} style={styles.bizOption} onClick={() => {
                setActiveBusiness(b);
                navigate(`/business/${b._id}`);
                setShowBizSwitcher(false);
              }}>
                <span>{b.type === 'restaurant' ? '🍽️' : b.type === 'retail' ? '🏪' : '🏬'}</span>
                <span>{b.name}</span>
              </div>
            ))}
            <div style={styles.bizOption} onClick={() => { navigate('/dashboard'); setShowBizSwitcher(false); }}>
              <span>➕</span><span>Add Business</span>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav style={styles.nav}>
          {navItems.map(item => (
            <Link key={item.path} to={item.path} style={{ textDecoration: 'none' }}>
              <div style={{ ...styles.navItem, ...(isActive(item.path) ? styles.navItemActive : {}) }}>
                <span style={styles.navIcon}>{item.icon}</span>
                {!collapsed && <span style={styles.navLabel}>{item.label}</span>}
              </div>
            </Link>
          ))}

          {/* Operational links */}
          {activeId && (
            <>
              <div style={styles.navDivider} />
              {OPERATIONAL_NAV(activeId).map(item => (
                <Link key={item.path} to={item.path} style={{ textDecoration: 'none' }} target="_blank">
                  <div style={{ ...styles.navItem, ...styles.navItemOperational }}>
                    <span style={styles.navIcon}>{item.icon}</span>
                    {!collapsed && <span style={styles.navLabel}>{item.label} ↗</span>}
                  </div>
                </Link>
              ))}
            </>
          )}
        </nav>

        {/* Bottom */}
        <div style={styles.sidebarBottom}>
          <div style={styles.userCard}>
            <div style={styles.avatar}>{user?.name?.[0]?.toUpperCase()}</div>
            {!collapsed && (
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={styles.userName}>{user?.name}</div>
                <div style={styles.userRole}>{user?.role?.replace('_', ' ')}</div>
              </div>
            )}
            {!collapsed && (
              <button style={styles.logoutBtn} onClick={handleLogout} title="Logout">⏏</button>
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main style={styles.main}>
        {/* Top bar */}
        <header style={styles.topBar}>
          <h2 style={styles.pageTitle}>{title}</h2>
          <div style={styles.topBarRight}>
            {/* Notifications bell */}
            <button style={styles.iconBtn} onClick={() => navigate(activeId ? `/business/${activeId}` : '/dashboard')}>
              🔔
              {unreadCount > 0 && <span style={styles.badge}>{unreadCount}</span>}
            </button>
            {/* Quick action */}
            {activeId && (
              <button className="btn btn-primary btn-sm" onClick={() => window.open(`/pos/${activeId}`, '_blank')}>
                + New Order
              </button>
            )}
          </div>
        </header>

        {/* Page content */}
        <div style={styles.content}>
          {children}
        </div>
      </main>
    </div>
  );
}

const styles = {
  layout: { display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' },
  sidebar: {
    background: 'var(--bg-secondary)', borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', transition: 'width 300ms ease',
    position: 'sticky', top: 0, height: '100vh', overflow: 'hidden', flexShrink: 0, zIndex: 100
  },
  sidebarTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', borderBottom: '1px solid var(--border)' },
  logoArea: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' },
  logoIcon: { fontSize: '22px' },
  logoText: { fontFamily: 'var(--font-display)', fontWeight: '800', fontSize: '1.1rem', color: 'var(--text-primary)' },
  collapseBtn: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '14px', padding: '4px' },
  bizSwitcher: { margin: '8px', padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' },
  bizInfo: { display: 'flex', alignItems: 'center', gap: '8px' },
  bizDot: { width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)', flexShrink: 0 },
  bizName: { fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-primary)' },
  bizType: { fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'capitalize' },
  bizDropdown: { margin: '0 8px 8px', background: 'var(--bg-elevated)', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border)' },
  bizOption: { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-secondary)', transition: 'background 150ms' },
  nav: { flex: 1, padding: '8px', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' },
  navItem: { display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', borderRadius: '8px', cursor: 'pointer', transition: 'all 150ms', color: 'var(--text-secondary)' },
  navItemActive: { background: 'rgba(255,107,53,0.12)', color: 'var(--brand-orange)' },
  navItemOperational: { opacity: 0.8 },
  navIcon: { fontSize: '16px', flexShrink: 0 },
  navLabel: { fontSize: '0.85rem', fontWeight: '500', whiteSpace: 'nowrap' },
  navDivider: { height: '1px', background: 'var(--border)', margin: '8px 0' },
  sidebarBottom: { borderTop: '1px solid var(--border)', padding: '12px' },
  userCard: { display: 'flex', alignItems: 'center', gap: '8px' },
  avatar: { width: '32px', height: '32px', borderRadius: '50%', background: 'var(--brand-orange)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '14px', flexShrink: 0 },
  userName: { fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  userRole: { fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'capitalize' },
  logoutBtn: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '16px', padding: '4px', flexShrink: 0 },
  main: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  topBar: { background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50 },
  pageTitle: { fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-primary)' },
  topBarRight: { display: 'flex', alignItems: 'center', gap: '12px' },
  iconBtn: { background: 'none', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 10px', cursor: 'pointer', fontSize: '16px', position: 'relative', color: 'var(--text-primary)' },
  badge: { position: 'absolute', top: '-4px', right: '-4px', background: 'var(--danger)', color: '#fff', borderRadius: '10px', fontSize: '10px', fontWeight: '700', padding: '1px 5px', minWidth: '16px', textAlign: 'center' },
  content: { flex: 1, overflow: 'auto', padding: '24px' }
};
