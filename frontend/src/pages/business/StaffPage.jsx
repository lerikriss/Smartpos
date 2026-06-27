import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { businessAPI } from '../../services/api';
import { formatDistanceToNow } from 'date-fns';

const ROLES = ['manager', 'cashier', 'kitchen_staff', 'store_staff', 'waiter'];
const ROLE_CFG = {
  owner:         { icon: '👑', color: '#F59E0B', label: 'Owner' },
  manager:       { icon: '🎯', color: '#3B82F6', label: 'Manager' },
  cashier:       { icon: '💳', color: '#22C55E', label: 'Cashier' },
  kitchen_staff: { icon: '🍳', color: '#FF6B35', label: 'Kitchen Staff' },
  store_staff:   { icon: '📦', color: '#8B5CF6', label: 'Store Staff' },
  waiter:        { icon: '🛎️', color: '#06B6D4', label: 'Waiter' },
};

export default function StaffPage() {
  const { businessId } = useParams();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => { loadStaff(); }, [businessId]);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const data = await businessAPI.getStaff(businessId);
      setStaff(data.staff || []);
    } catch { toast.error('Failed to load staff'); }
    finally { setLoading(false); }
  };

  const roleCounts = ROLES.reduce((acc, r) => {
    acc[r] = staff.filter(s => s.role === r || s.user?.role === r).length;
    return acc;
  }, {});

  return (
    <AppLayout title="Staff">
      <div style={styles.page}>
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Staff Management</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '2px' }}>{staff.length} staff members</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add Staff</button>
        </div>

        {/* Role summary */}
        <div style={styles.roleGrid}>
          {Object.entries(ROLE_CFG).filter(([r]) => r !== 'owner').map(([role, cfg]) => (
            <div key={role} className="card" style={{ ...styles.roleCard, borderColor: cfg.color + '30' }}>
              <span style={{ fontSize: '24px' }}>{cfg.icon}</span>
              <div>
                <div style={{ fontSize: '1.3rem', fontWeight: '800', fontFamily: 'var(--font-display)', color: cfg.color }}>{roleCounts[role] || 0}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{cfg.label}{roleCounts[role] !== 1 ? 's' : ''}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Staff list */}
        {loading ? (
          <div style={styles.loadingGrid}>
            {Array(4).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: '80px', borderRadius: '12px' }} />)}
          </div>
        ) : staff.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: '48px' }}>👥</div>
            <h3>No staff members</h3>
            <p style={{ color: 'var(--text-muted)' }}>Add staff to manage your business</p>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add Staff</button>
          </div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={tStyles.table}>
              <thead>
                <tr style={tStyles.head}>
                  {['Staff Member', 'Role', 'Status', 'Last Login', 'Actions'].map(h => (
                    <th key={h} style={tStyles.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => {
                  const user = member.user || member;
                  const role = member.role || user.role;
                  const cfg = ROLE_CFG[role] || ROLE_CFG.cashier;
                  return (
                    <tr key={member._id || user._id} style={tStyles.row}>
                      <td style={tStyles.td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ ...tStyles.avatar, background: cfg.color + '20', color: cfg.color }}>
                            {user.name?.[0]?.toUpperCase() || '?'}
                          </div>
                          <div>
                            <div style={{ fontWeight: '500', fontSize: '0.9rem' }}>{user.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={tStyles.td}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.85rem', color: cfg.color, fontWeight: '500' }}>
                          {cfg.icon} {cfg.label}
                        </span>
                      </td>
                      <td style={tStyles.td}>
                        <span className={`badge ${user.isActive !== false ? 'badge-success' : 'badge-danger'}`}>
                          {user.isActive !== false ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={tStyles.td}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {user.lastLogin ? formatDistanceToNow(new Date(user.lastLogin), { addSuffix: true }) : 'Never'}
                        </span>
                      </td>
                      <td style={tStyles.td}>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button className="btn btn-ghost btn-sm">Edit</button>
                          <button className="btn btn-danger btn-sm">Remove</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Permissions reference */}
        <div className="card">
          <h3 style={{ marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '1rem' }}>Role Permissions</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={tStyles.table}>
              <thead>
                <tr style={tStyles.head}>
                  <th style={tStyles.th}>Permission</th>
                  {Object.entries(ROLE_CFG).map(([role, cfg]) => (
                    <th key={role} style={{ ...tStyles.th, textAlign: 'center', color: cfg.color }}>{cfg.icon} {cfg.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Place Orders', perms: { owner: true, manager: true, cashier: true, kitchen_staff: false, store_staff: false, waiter: true } },
                  { label: 'View Analytics', perms: { owner: true, manager: true, cashier: false, kitchen_staff: false, store_staff: false, waiter: false } },
                  { label: 'Manage Inventory', perms: { owner: true, manager: true, cashier: false, kitchen_staff: true, store_staff: true, waiter: false } },
                  { label: 'Process Payments', perms: { owner: true, manager: true, cashier: true, kitchen_staff: false, store_staff: false, waiter: false } },
                  { label: 'Manage Staff', perms: { owner: true, manager: true, cashier: false, kitchen_staff: false, store_staff: false, waiter: false } },
                  { label: 'Manage Menu', perms: { owner: true, manager: true, cashier: false, kitchen_staff: false, store_staff: false, waiter: false } },
                  { label: 'View Kitchen', perms: { owner: true, manager: true, cashier: false, kitchen_staff: true, store_staff: false, waiter: false } },
                ].map(({ label, perms }) => (
                  <tr key={label} style={tStyles.row}>
                    <td style={tStyles.td}><span style={{ fontSize: '0.875rem' }}>{label}</span></td>
                    {Object.keys(ROLE_CFG).map(role => (
                      <td key={role} style={{ ...tStyles.td, textAlign: 'center' }}>
                        {perms[role] ? <span style={{ color: 'var(--success)', fontSize: '16px' }}>✓</span> : <span style={{ color: 'var(--text-muted)', fontSize: '16px' }}>–</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showModal && (
        <AddStaffModal businessId={businessId} onClose={() => setShowModal(false)} onAdded={loadStaff} />
      )}
    </AppLayout>
  );
}

function AddStaffModal({ businessId, onClose, onAdded }) {
  const [form, setForm] = useState({ email: '', role: 'cashier', name: '' });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await businessAPI.addStaff(businessId, form);
      toast.success('Staff member added');
      onAdded(); onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  return (
    <div style={mStyles.overlay} onClick={onClose}>
      <div style={mStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={mStyles.header}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>Add Staff Member</h3>
          <button style={mStyles.close} onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group">
            <label className="form-label">Email Address *</label>
            <input className="form-input" type="email" required value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="staff@example.com" />
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              If no account exists, one will be created automatically.
            </p>
          </div>
          <div className="form-group">
            <label className="form-label">Role *</label>
            <select className="form-input form-select" value={form.role}
              onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              {ROLES.map(r => (
                <option key={r} value={r}>
                  {ROLE_CFG[r]?.icon} {ROLE_CFG[r]?.label || r}
                </option>
              ))}
            </select>
          </div>
          {/* Role preview */}
          <div style={{ background: 'var(--bg-elevated)', borderRadius: '10px', padding: '12px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {ROLE_CFG[form.role]?.icon} {ROLE_CFG[form.role]?.label} Permissions:
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {form.role === 'manager' && 'Full access except owner settings. Can manage staff, inventory, menu.'}
              {form.role === 'cashier' && 'Can place orders, process payments, view own orders.'}
              {form.role === 'kitchen_staff' && 'Can view and update kitchen orders, manage kitchen inventory.'}
              {form.role === 'store_staff' && 'Can manage store inventory, process transfers to kitchen.'}
              {form.role === 'waiter' && 'Can place orders, call for assistance, view assigned tables.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <span className="spinner" /> : 'Add Staff Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '18px' },
  header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.3rem' },
  roleGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' },
  roleCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', borderWidth: '1px', borderStyle: 'solid' },
  loadingGrid: { display: 'flex', flexDirection: 'column', gap: '8px' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '60px 20px', textAlign: 'center' },
};
const tStyles = {
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  head: { borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' },
  th: { padding: '11px 14px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' },
  row: { borderBottom: '1px solid var(--border)' },
  td: { padding: '12px 14px', verticalAlign: 'middle' },
  avatar: { width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '15px', flexShrink: 0 }
};
const mStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '460px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }
};
