import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import useAuthStore from '../../context/authStore';
import useBusinessStore from '../../context/businessStore';
import { analyticsAPI } from '../../services/api';

const BUSINESS_TYPE_ICONS = { restaurant: '🍽️', retail: '🏪', supermarket: '🏬', service: '🔧', bar: '🍸' };

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { businesses, fetchBusinesses, setActiveBusiness, createBusiness, isLoading } = useBusinessStore();
  const [summary, setSummary] = useState(null);
  const [period, setPeriod] = useState('today');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBiz, setNewBiz] = useState({ name: '', type: 'restaurant', currency: 'NGN' });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchBusinesses();
    loadSummary();
  }, [period]);

  const loadSummary = async () => {
    try {
      const data = await analyticsAPI.getOwnerSummary({ period });
      setSummary(data);
    } catch {}
  };

  const handleCreateBusiness = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const result = await createBusiness(newBiz);
      toast.success(`${result.business.name} created!`);
      setShowCreateModal(false);
      setNewBiz({ name: '', type: 'restaurant', currency: 'NGN' });
      loadSummary();
    } catch (err) {
      toast.error(err.message);
    } finally { setCreating(false); }
  };

  const goToBusiness = (business) => {
    setActiveBusiness(business);
    navigate(`/business/${business._id}`);
  };

  const fmt = (n) => `₦${(n || 0).toLocaleString()}`;

  return (
    <AppLayout title="Owner Dashboard">
      <div style={styles.page}>
        {/* Greeting */}
        <div style={styles.greeting}>
          <div>
            <h1 style={styles.greetTitle}>Good {getTimeOfDay()}, {user?.name?.split(' ')[0]} 👋</h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>
              Here's your business overview for {period === 'today' ? 'today' : period}
            </p>
          </div>
          <div style={styles.periodTabs}>
            {['today', 'week', 'month'].map(p => (
              <button key={p} style={{ ...styles.periodTab, ...(period === p ? styles.periodTabActive : {}) }}
                onClick={() => setPeriod(p)}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Global stats */}
        {summary && (
          <div style={styles.statsGrid}>
            <StatCard icon="💰" label="Total Revenue" value={fmt(summary.totalRevenue)} color="var(--brand-orange)" />
            <StatCard icon="🛒" label="Total Orders" value={summary.totalOrders?.toLocaleString()} color="var(--info)" />
            <StatCard icon="🏢" label="Businesses" value={summary.totalBusinesses} color="var(--success)" />
            <StatCard icon="💳" label="Transactions" value={summary.businessStats?.reduce((s, b) => s + b.transactions, 0)?.toLocaleString()} color="var(--warning)" />
          </div>
        )}

        {/* Business cards */}
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Your Businesses</h2>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreateModal(true)}>
            + Add Business
          </button>
        </div>

        {isLoading ? (
          <div style={styles.loadingGrid}>
            {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: '180px', borderRadius: '16px' }} />)}
          </div>
        ) : businesses.length === 0 ? (
          <EmptyState onAdd={() => setShowCreateModal(true)} />
        ) : (
          <div style={styles.bizGrid}>
            {businesses.map(business => {
              const bStats = summary?.businessStats?.find(b => b.business._id === business._id);
              return (
                <div key={business._id} style={styles.bizCard} onClick={() => goToBusiness(business)}
                  className="card-hover">
                  <div style={styles.bizCardTop}>
                    <div style={styles.bizTypeIcon}>{BUSINESS_TYPE_ICONS[business.type] || '🏢'}</div>
                    <span className={`badge ${business.isActive ? 'badge-success' : 'badge-muted'}`}>
                      {business.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <h3 style={styles.bizCardName}>{business.name}</h3>
                  <p style={styles.bizCardType}>{business.type} • {business.currency}</p>
                  <div className="divider" />
                  <div style={styles.bizCardStats}>
                    <div>
                      <div style={styles.bizStatValue}>{fmt(bStats?.revenue)}</div>
                      <div style={styles.bizStatLabel}>Revenue</div>
                    </div>
                    <div>
                      <div style={styles.bizStatValue}>{bStats?.orders || 0}</div>
                      <div style={styles.bizStatLabel}>Orders</div>
                    </div>
                  </div>
                  <div style={styles.bizCardActions}>
                    <button className="btn btn-secondary btn-sm" onClick={e => { e.stopPropagation(); window.open(`/pos/${business._id}`, '_blank'); }}>
                      🛒 POS
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={e => { e.stopPropagation(); window.open(`/kitchen/${business._id}`, '_blank'); }}>
                      🍳 Kitchen
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Add business card */}
            <div style={styles.addBizCard} onClick={() => setShowCreateModal(true)}>
              <div style={styles.addIcon}>+</div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Add New Business</p>
            </div>
          </div>
        )}

        {/* Per-business revenue table */}
        {summary?.businessStats?.length > 0 && (
          <div className="card" style={{ marginTop: '24px' }}>
            <h3 style={{ marginBottom: '16px' }}>Business Performance</h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.tableHead}>
                    <th style={styles.th}>Business</th>
                    <th style={styles.th}>Type</th>
                    <th style={styles.th}>Orders</th>
                    <th style={styles.th}>Transactions</th>
                    <th style={styles.th}>Revenue</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.businessStats.map(({ business: b, revenue, orders, transactions }) => (
                    <tr key={b._id} style={styles.tableRow}>
                      <td style={styles.td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{BUSINESS_TYPE_ICONS[b.type] || '🏢'}</span>
                          <span style={{ fontWeight: '500' }}>{b.name}</span>
                        </div>
                      </td>
                      <td style={styles.td}><span className="badge badge-muted">{b.type}</span></td>
                      <td style={styles.td}>{orders}</td>
                      <td style={styles.td}>{transactions}</td>
                      <td style={styles.td}><span style={{ color: 'var(--success)', fontWeight: '600' }}>{fmt(revenue)}</span></td>
                      <td style={styles.td}>
                        <button className="btn btn-ghost btn-sm" onClick={() => goToBusiness(businesses.find(x => x._id === b._id) || b)}>
                          View →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create Business Modal */}
      {showCreateModal && (
        <Modal title="Create New Business" onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleCreateBusiness} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Business Name</label>
              <input className="form-input" placeholder="e.g. Sam's Kitchen" value={newBiz.name}
                onChange={e => setNewBiz({ ...newBiz, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Business Type</label>
              <select className="form-input form-select" value={newBiz.type}
                onChange={e => setNewBiz({ ...newBiz, type: e.target.value })}>
                <option value="restaurant">🍽️ Restaurant</option>
                <option value="retail">🏪 Retail Shop</option>
                <option value="supermarket">🏬 Supermarket</option>
                <option value="service">🔧 Service Business</option>
                <option value="bar">🍸 Bar / Lounge</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Currency</label>
              <select className="form-input form-select" value={newBiz.currency}
                onChange={e => setNewBiz({ ...newBiz, currency: e.target.value })}>
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GHS">GHS (₵)</option>
                <option value="KES">KES (KSh)</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? <span className="spinner" /> : 'Create Business'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </AppLayout>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className="card" style={styles.statCard}>
      <div style={{ ...styles.statIcon, background: color + '1A' }}>{icon}</div>
      <div>
        <div style={{ ...styles.statValue, color }}>{value || '0'}</div>
        <div style={styles.statLabel}>{label}</div>
      </div>
    </div>
  );
}

function EmptyState({ onAdd }) {
  return (
    <div style={styles.empty}>
      <div style={{ fontSize: '48px' }}>🏢</div>
      <h3>No businesses yet</h3>
      <p style={{ color: 'var(--text-muted)', margin: '8px 0 20px' }}>Create your first business to get started</p>
      <button className="btn btn-primary" onClick={onAdd}>+ Create Business</button>
    </div>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={e => e.stopPropagation()} className="animate-bounceIn">
        <div style={styles.modalHeader}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>{title}</h3>
          <button style={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1200px' },
  greeting: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' },
  greetTitle: { fontSize: '1.5rem', fontFamily: 'var(--font-display)' },
  periodTabs: { display: 'flex', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px', gap: '2px' },
  periodTab: { padding: '6px 16px', borderRadius: '7px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'var(--font-body)' },
  periodTabActive: { background: 'var(--brand-orange)', color: '#fff' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' },
  statCard: { display: 'flex', alignItems: 'center', gap: '16px' },
  statIcon: { width: '48px', height: '48px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', flexShrink: 0 },
  statValue: { fontSize: '1.4rem', fontWeight: '700', fontFamily: 'var(--font-display)' },
  statLabel: { color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '2px' },
  sectionHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: '1.1rem' },
  loadingGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' },
  bizGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' },
  bizCard: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '20px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '10px' },
  bizCardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  bizTypeIcon: { fontSize: '28px' },
  bizCardName: { fontSize: '1.1rem', fontFamily: 'var(--font-display)' },
  bizCardType: { color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'capitalize' },
  bizCardStats: { display: 'flex', gap: '24px' },
  bizStatValue: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-primary)' },
  bizStatLabel: { fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' },
  bizCardActions: { display: 'flex', gap: '8px', marginTop: '4px' },
  addBizCard: { border: '2px dashed var(--border)', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', cursor: 'pointer', minHeight: '180px', transition: 'all 150ms' },
  addIcon: { width: '48px', height: '48px', borderRadius: '50%', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', color: 'var(--text-muted)' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', gap: '8px', textAlign: 'center' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  tableHead: { borderBottom: '1px solid var(--border)' },
  th: { padding: '10px 12px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' },
  tableRow: { borderBottom: '1px solid var(--border)', transition: 'background 150ms' },
  td: { padding: '12px', color: 'var(--text-primary)' },
  overlay: { position: 'fixed', inset: 0, background: 'var(--bg-overlay)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '480px' },
  modalHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  closeBtn: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }
};
