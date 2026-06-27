import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import AppLayout from '../../components/layout/AppLayout';
import useBusinessStore from '../../context/businessStore';
import { analyticsAPI, orderAPI } from '../../services/api';
import { format } from 'date-fns';

const PIE_COLORS = ['#FF6B35', '#3B82F6', '#22C55E', '#F59E0B', '#8B5CF6', '#EC4899'];

export default function BusinessDashboard() {
  const { businessId } = useParams();
  const navigate = useNavigate();
  const { activeBusiness, fetchBusinesses, setActiveBusiness, businesses } = useBusinessStore();
  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [paymentData, setPaymentData] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [period, setPeriod] = useState('today');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initBusiness();
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [businessId, period]);

  const initBusiness = async () => {
    if (!activeBusiness || activeBusiness._id !== businessId) {
      await fetchBusinesses();
      const biz = businesses.find(b => b._id === businessId);
      if (biz) setActiveBusiness(biz);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [sumData, chart, cats, pmts, orders] = await Promise.all([
        analyticsAPI.getBusinessSummary(businessId, { period }),
        analyticsAPI.getSalesChart(businessId, { period: period === 'today' ? '7days' : period === 'week' ? '7days' : '30days' }),
        analyticsAPI.getCategorySales(businessId, { period: period === 'today' ? '7days' : '30days' }),
        analyticsAPI.getPaymentMethods(businessId, { period }),
        orderAPI.getAll(businessId, { limit: 8, page: 1 })
      ]);
      setSummary(sumData);
      setChartData(chart.salesData || []);
      setCategoryData(cats.categorySales || []);
      setPaymentData(pmts.breakdown || []);
      setRecentOrders(orders.orders || []);
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  };

  const fmt = (n) => `₦${(n || 0).toLocaleString()}`;
  const biz = activeBusiness;

  if (loading) return (
    <AppLayout title="Business Dashboard">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh' }}>
        <div className="spinner spinner-lg" />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout title={biz?.name || 'Business Dashboard'}>
      <div style={styles.page}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>{biz?.name}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
              <span className="badge badge-success">Active</span>
              <span className="badge badge-muted" style={{ textTransform: 'capitalize' }}>{biz?.type}</span>
            </div>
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

        {/* Quick actions */}
        <div style={styles.quickActions}>
          {[
            { icon: '🛒', label: 'POS Terminal', onClick: () => window.open(`/pos/${businessId}`, '_blank'), color: 'var(--brand-orange)' },
            { icon: '🍳', label: 'Kitchen Screen', onClick: () => window.open(`/kitchen/${businessId}`, '_blank'), color: 'var(--info)' },
            { icon: '📦', label: 'Inventory', onClick: () => navigate(`/store/${businessId}`), color: 'var(--success)' },
            { icon: '📈', label: 'Full Analytics', onClick: () => navigate(`/business/${businessId}/analytics`), color: 'var(--warning)' },
          ].map(a => (
            <button key={a.label} style={{ ...styles.quickBtn, borderColor: a.color + '40' }} onClick={a.onClick}>
              <span style={{ fontSize: '20px' }}>{a.icon}</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{a.label}</span>
            </button>
          ))}
        </div>

        {/* Stats */}
        {summary && (
          <div style={styles.statsGrid}>
            <StatCard icon="💰" label="Revenue" value={fmt(summary.summary?.totalRevenue)} sub={`${summary.summary?.totalTransactions} transactions`} color="#FF6B35" />
            <StatCard icon="🛒" label="Total Orders" value={summary.summary?.totalOrders} sub={`${summary.summary?.completedOrders} completed`} color="#3B82F6" />
            <StatCard icon="⏳" label="Pending" value={summary.summary?.pendingOrders} sub="awaiting processing" color="#F59E0B" />
            <StatCard icon="❌" label="Cancelled" value={summary.summary?.cancelledOrders} sub="this period" color="#EF4444" />
          </div>
        )}

        {/* Charts row */}
        <div style={styles.chartsRow}>
          {/* Sales chart */}
          <div className="card" style={{ flex: 2 }}>
            <h3 style={styles.cardTitle}>Revenue Trend</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData}>
                <XAxis dataKey="_id" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => [fmt(v), 'Revenue']} contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)' }} />
                <Line type="monotone" dataKey="revenue" stroke="var(--brand-orange)" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: 'var(--brand-orange)' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Payment methods */}
          <div className="card" style={{ flex: 1 }}>
            <h3 style={styles.cardTitle}>Payment Methods</h3>
            {paymentData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={paymentData} cx="50%" cy="50%" outerRadius={65} dataKey="total" nameKey="_id">
                      {paymentData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px' }}>
                  {paymentData.map((p, i) => (
                    <div key={p._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span style={{ textTransform: 'capitalize', color: 'var(--text-secondary)' }}>{p._id}</span>
                      </div>
                      <span style={{ fontWeight: '600' }}>{fmt(p.total)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No payment data
              </div>
            )}
          </div>
        </div>

        {/* Category sales + Recent orders */}
        <div style={styles.bottomRow}>
          {/* Category bar chart */}
          <div className="card" style={{ flex: 1 }}>
            <h3 style={styles.cardTitle}>Sales by Category</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={categoryData.slice(0, 6)}>
                <XAxis dataKey="_id" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => [fmt(v), 'Revenue']} contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px' }} />
                <Bar dataKey="totalRevenue" fill="var(--brand-orange)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Recent orders */}
          <div className="card" style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={styles.cardTitle}>Recent Orders</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/business/${businessId}/orders`)}>View all →</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentOrders.slice(0, 6).map(order => (
                <div key={order._id} style={styles.orderRow}>
                  <div>
                    <div style={styles.orderNum}>{order.orderNumber}</div>
                    <div style={styles.orderMeta}>Table {order.tableNumber || 'Takeaway'} • {order.items?.length} items</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className={`badge badge-${order.status}`}>{order.status}</span>
                    <span style={styles.orderTotal}>{fmt(order.total)}</span>
                  </div>
                </div>
              ))}
              {recentOrders.length === 0 && (
                <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px', fontSize: '0.85rem' }}>
                  No orders yet
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top products */}
        {summary?.topProducts?.length > 0 && (
          <div className="card">
            <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>🏆 Top Selling Products</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
              {summary.topProducts.slice(0, 6).map((p, i) => (
                <div key={p._id} style={styles.topProduct}>
                  <div style={styles.topProductRank}>{i + 1}</div>
                  <div style={styles.topProductName}>{p.name}</div>
                  <div style={styles.topProductStat}>{p.totalQty} sold</div>
                  <div style={{ color: 'var(--success)', fontSize: '0.85rem', fontWeight: '600' }}>{fmt(p.totalRevenue)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function StatCard({ icon, label, value, sub, color }) {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
      <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: color + '1A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', flexShrink: 0 }}>{icon}</div>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: '700', fontFamily: 'var(--font-display)', color }}>{value ?? '–'}</div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{label}</div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '1px' }}>{sub}</div>
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1300px' },
  header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.6rem' },
  periodTabs: { display: 'flex', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px', gap: '2px' },
  periodTab: { padding: '6px 16px', borderRadius: '7px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'var(--font-body)' },
  periodTabActive: { background: 'var(--brand-orange)', color: '#fff' },
  quickActions: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  quickBtn: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '14px 20px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', cursor: 'pointer', minWidth: '100px', transition: 'all 150ms', fontFamily: 'var(--font-body)' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' },
  chartsRow: { display: 'flex', gap: '16px', flexWrap: 'wrap' },
  cardTitle: { fontSize: '0.95rem', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '12px', fontFamily: 'var(--font-display)' },
  bottomRow: { display: 'flex', gap: '16px', flexWrap: 'wrap' },
  orderRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' },
  orderNum: { fontSize: '0.85rem', fontWeight: '600', fontFamily: 'var(--font-mono)' },
  orderMeta: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' },
  orderTotal: { fontSize: '0.85rem', fontWeight: '600', color: 'var(--success)' },
  topProduct: { background: 'var(--bg-elevated)', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px', position: 'relative' },
  topProductRank: { position: 'absolute', top: '8px', right: '10px', fontSize: '1.2rem', opacity: 0.3, fontWeight: '800' },
  topProductName: { fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)', lineHeight: 1.3 },
  topProductStat: { fontSize: '0.75rem', color: 'var(--text-muted)' }
};
