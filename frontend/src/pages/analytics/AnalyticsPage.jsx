import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, Legend } from 'recharts';
import AppLayout from '../../components/layout/AppLayout';
import { analyticsAPI } from '../../services/api';

const COLORS = ['#FF6B35','#3B82F6','#22C55E','#F59E0B','#8B5CF6','#EC4899','#06B6D4','#84CC16'];

export default function AnalyticsPage() {
  const { businessId } = useParams();
  const [period, setPeriod] = useState('7days');
  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [catData, setCatData] = useState([]);
  const [pmtData, setPmtData] = useState([]);
  const [invData, setInvData] = useState(null);
  const [hourlyData, setHourlyData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadAll(); }, [businessId, period]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sum, chart, cats, pmts, inv, hourly] = await Promise.all([
        analyticsAPI.getBusinessSummary(businessId, { period: period === '7days' ? 'week' : period === '30days' ? 'month' : 'today' }),
        analyticsAPI.getSalesChart(businessId, { period }),
        analyticsAPI.getCategorySales(businessId, { period }),
        analyticsAPI.getPaymentMethods(businessId, { period: period === '7days' ? 'week' : 'month' }),
        analyticsAPI.getInventory(businessId),
        analyticsAPI.getHourly(businessId, { period })
      ]);
      setSummary(sum); setChartData(chart.salesData || []); setCatData(cats.categorySales || []);
      setPmtData(pmts.breakdown || []); setInvData(inv); setHourlyData(hourly.hourlyData || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fmt = (n) => `₦${(n || 0).toLocaleString()}`;

  const customTooltipStyle = {
    background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px',
    padding: '8px 12px', fontSize: '0.8rem', color: 'var(--text-primary)'
  };

  return (
    <AppLayout title="Analytics">
      <div style={styles.page}>
        {/* Period selector */}
        <div style={styles.header}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem' }}>Performance Report</h2>
          <div style={styles.periodTabs}>
            {[{ key: '7days', label: '7 Days' }, { key: '30days', label: '30 Days' }, { key: '12months', label: '12 Months' }].map(p => (
              <button key={p.key} style={{ ...styles.periodTab, ...(period === p.key ? styles.periodTabActive : {}) }}
                onClick={() => setPeriod(p.key)}>{p.label}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            {Array(8).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: '100px', borderRadius: '12px' }} />)}
          </div>
        ) : (
          <>
            {/* KPI cards */}
            <div style={styles.kpiGrid}>
              {[
                { icon: '💰', label: 'Total Revenue', value: fmt(summary?.summary?.totalRevenue), color: '#FF6B35', change: '+12%' },
                { icon: '🛒', label: 'Total Orders', value: summary?.summary?.totalOrders, color: '#3B82F6', change: '+8%' },
                { icon: '✅', label: 'Completed', value: summary?.summary?.completedOrders, color: '#22C55E', change: '+5%' },
                { icon: '💳', label: 'Transactions', value: summary?.summary?.totalTransactions, color: '#8B5CF6', change: '+15%' },
              ].map(k => (
                <div key={k.label} className="card" style={styles.kpiCard}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ ...styles.kpiIcon, background: k.color + '20' }}>{k.icon}</div>
                    <span style={{ color: 'var(--success)', fontSize: '0.75rem', fontWeight: '600' }}>{k.change}</span>
                  </div>
                  <div style={{ ...styles.kpiValue, color: k.color }}>{k.value ?? '–'}</div>
                  <div style={styles.kpiLabel}>{k.label}</div>
                </div>
              ))}
            </div>

            {/* Revenue area chart */}
            <div className="card">
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>Revenue Over Time</h3>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{period.replace('days', ' days').replace('months', ' months')}</span>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF6B35" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#FF6B35" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="_id" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v) => [fmt(v), 'Revenue']} contentStyle={customTooltipStyle} />
                  <Area type="monotone" dataKey="revenue" stroke="#FF6B35" strokeWidth={2.5} fill="url(#revGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Two charts side by side */}
            <div style={styles.twoCol}>
              {/* Category bar chart */}
              <div className="card" style={{ flex: 1 }}>
                <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>Revenue by Category</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={catData.slice(0, 8)} layout="vertical">
                    <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                    <YAxis type="category" dataKey="_id" width={90} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(v) => [fmt(v), 'Revenue']} contentStyle={customTooltipStyle} />
                    <Bar dataKey="totalRevenue" radius={[0, 4, 4, 0]}>
                      {catData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Payment methods pie */}
              <div className="card" style={{ flex: 1 }}>
                <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>Payment Methods</h3>
                {pmtData.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height={160}>
                      <PieChart>
                        <Pie data={pmtData} cx="50%" cy="50%" outerRadius={70} innerRadius={35} dataKey="total" nameKey="_id">
                          {pmtData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v) => fmt(v)} contentStyle={customTooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div style={styles.pieLegend}>
                      {pmtData.map((p, i) => (
                        <div key={p._id} style={styles.legendItem}>
                          <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: COLORS[i % COLORS.length], flexShrink: 0 }} />
                          <span style={{ textTransform: 'capitalize', flex: 1 }}>{p._id}</span>
                          <span style={{ fontWeight: '600' }}>{fmt(p.total)}</span>
                          <span style={{ color: 'var(--text-muted)' }}>({p.count})</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div style={styles.noData}>No payment data for this period</div>
                )}
              </div>
            </div>

            {/* Orders over time */}
            <div className="card">
              <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>Orders vs Revenue</h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData}>
                  <XAxis dataKey="_id" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="left" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `₦${(v/1000).toFixed(0)}k`} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={customTooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }} />
                  <Line yAxisId="left" type="monotone" dataKey="revenue" name="Revenue (₦)" stroke="#FF6B35" strokeWidth={2} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="transactions" name="Transactions" stroke="#3B82F6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Inventory summary */}
            {invData && (
              <div style={styles.twoCol}>
                <div className="card" style={{ flex: 1 }}>
                  <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>Inventory Overview</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      { label: 'Total Items', value: invData.totalItems, icon: '📦', color: 'var(--info)' },
                      { label: 'Low Stock Items', value: invData.lowStockCount, icon: '⚠️', color: 'var(--warning)' },
                      { label: 'Inventory Value', value: fmt(invData.totalInventoryValue), icon: '💰', color: 'var(--success)' },
                      { label: 'Total Waste (units)', value: invData.totalWasteQuantity?.toFixed(2), icon: '🗑️', color: 'var(--danger)' },
                    ].map(item => (
                      <div key={item.label} style={styles.invRow}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{item.icon}</span>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{item.label}</span>
                        </div>
                        <span style={{ fontWeight: '700', color: item.color }}>{item.value ?? '0'}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Category inventory */}
                <div className="card" style={{ flex: 1 }}>
                  <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>Stock by Category</h3>
                  {invData.categoryBreakdown?.length > 0 ? (
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart data={invData.categoryBreakdown}>
                        <XAxis dataKey="category" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={customTooltipStyle} />
                        <Bar dataKey="quantity" radius={[4,4,0,0]}>
                          {invData.categoryBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <div style={styles.noData}>No inventory data</div>}
                </div>
              </div>
            )}

            {/* Top products */}
            {summary?.topProducts?.length > 0 && (
              <div className="card">
                <h3 style={{ ...styles.cardTitle, marginBottom: '16px' }}>🏆 Top Products</h3>
                <div style={{ overflowX: 'auto' }}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.tableHead}>
                        <th style={styles.th}>#</th>
                        <th style={styles.th}>Product</th>
                        <th style={styles.th}>Qty Sold</th>
                        <th style={styles.th}>Revenue</th>
                        <th style={styles.th}>Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.topProducts.map((p, i) => {
                        const totalRev = summary.summary?.totalRevenue || 1;
                        const pct = ((p.totalRevenue / totalRev) * 100).toFixed(1);
                        return (
                          <tr key={p._id} style={styles.tableRow}>
                            <td style={styles.td}><span style={{ ...styles.rankBadge, background: i < 3 ? COLORS[i] : 'var(--bg-elevated)', color: i < 3 ? '#fff' : 'var(--text-muted)' }}>{i + 1}</span></td>
                            <td style={styles.td}><span style={{ fontWeight: '500' }}>{p.name}</span></td>
                            <td style={styles.td}>{p.totalQty}</td>
                            <td style={styles.td}><span style={{ color: 'var(--success)', fontWeight: '600' }}>{fmt(p.totalRevenue)}</span></td>
                            <td style={styles.td}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ flex: 1, height: '6px', background: 'var(--bg-elevated)', borderRadius: '3px', overflow: 'hidden' }}>
                                  <div style={{ height: '100%', width: `${pct}%`, background: COLORS[i % COLORS.length], borderRadius: '3px' }} />
                                </div>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', minWidth: '36px' }}>{pct}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1300px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' },
  periodTabs: { display: 'flex', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px', gap: '2px' },
  periodTab: { padding: '6px 16px', borderRadius: '7px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'var(--font-body)' },
  periodTabActive: { background: 'var(--brand-orange)', color: '#fff' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' },
  kpiCard: { padding: '16px' },
  kpiIcon: { width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' },
  kpiValue: { fontSize: '1.5rem', fontWeight: '800', fontFamily: 'var(--font-display)', marginTop: '4px' },
  kpiLabel: { fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' },
  cardHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' },
  cardTitle: { fontSize: '0.95rem', fontWeight: '600', fontFamily: 'var(--font-display)' },
  twoCol: { display: 'flex', gap: '16px', flexWrap: 'wrap' },
  pieLegend: { display: 'flex', flexDirection: 'column', gap: '5px', marginTop: '10px' },
  legendItem: { display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', color: 'var(--text-secondary)' },
  noData: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px', color: 'var(--text-muted)', fontSize: '0.85rem' },
  invRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  tableHead: { borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' },
  th: { padding: '10px 14px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' },
  tableRow: { borderBottom: '1px solid var(--border)' },
  td: { padding: '11px 14px', color: 'var(--text-primary)' },
  rankBadge: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', borderRadius: '50%', fontSize: '0.75rem', fontWeight: '700' }
};
