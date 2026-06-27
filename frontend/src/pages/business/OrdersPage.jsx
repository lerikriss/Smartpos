import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { orderAPI, paymentAPI } from '../../services/api';
import { formatDistanceToNow, format } from 'date-fns';

const STATUS_COLORS = {
  pending: 'badge-pending', confirmed: 'badge-info', preparing: 'badge-preparing',
  ready: 'badge-ready', served: 'badge-served', completed: 'badge-completed', cancelled: 'badge-cancelled'
};
const STATUS_FLOW = ['pending','confirmed','preparing','ready','served','completed'];

export default function OrdersPage() {
  const { businessId } = useParams();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: '', date: '', type: '' });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const LIMIT = 20;

  useEffect(() => { loadOrders(); }, [businessId, filter, page]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const params = { page, limit: LIMIT, ...filter };
      Object.keys(params).forEach(k => !params[k] && delete params[k]);
      const data = await orderAPI.getAll(businessId, params);
      setOrders(data.orders || []);
      setTotal(data.total || 0);
    } catch { toast.error('Failed to load orders'); }
    finally { setLoading(false); }
  };

  const handleStatusUpdate = async (orderId, status) => {
    try {
      await orderAPI.updateStatus(orderId, { status });
      setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status } : o));
      if (selected?._id === orderId) setSelected(prev => ({ ...prev, status }));
      toast.success(`Order marked as ${status}`);
    } catch (err) { toast.error(err.message); }
  };

  const handleCancel = async (orderId) => {
    const reason = prompt('Reason for cancellation (optional):');
    try {
      await orderAPI.cancel(orderId, { reason });
      setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status: 'cancelled' } : o));
      toast.success('Order cancelled');
    } catch (err) { toast.error(err.message); }
  };

  const openDetail = (order) => { setSelected(order); setShowDetail(true); };
  const fmt = (n) => `₦${(n || 0).toLocaleString()}`;
  const totalPages = Math.ceil(total / LIMIT);

  return (
    <AppLayout title="Orders">
      <div style={styles.page}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Order Management</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{total} total orders</p>
          </div>
        </div>

        {/* Filters */}
        <div style={styles.filterBar}>
          <div style={styles.statusTabs}>
            {['', 'pending', 'preparing', 'ready', 'completed', 'cancelled'].map(s => (
              <button key={s} style={{ ...styles.filterTab, ...(filter.status === s ? styles.filterTabActive : {}) }}
                onClick={() => { setFilter(f => ({ ...f, status: s })); setPage(1); }}>
                {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                {s === 'pending' && orders.filter(o => o.status === 'pending').length > 0 &&
                  <span style={styles.filterCount}>{orders.filter(o => o.status === 'pending').length}</span>}
              </button>
            ))}
          </div>
          <div style={styles.filterRight}>
            <input type="date" style={styles.dateInput} value={filter.date}
              onChange={e => { setFilter(f => ({ ...f, date: e.target.value })); setPage(1); }} />
            <select style={styles.selectInput} value={filter.type}
              onChange={e => { setFilter(f => ({ ...f, type: e.target.value })); setPage(1); }}>
              <option value="">All Types</option>
              <option value="dine-in">Dine In</option>
              <option value="takeaway">Takeaway</option>
              <option value="delivery">Delivery</option>
            </select>
            {(filter.status || filter.date || filter.type) && (
              <button className="btn btn-ghost btn-sm" onClick={() => { setFilter({ status: '', date: '', type: '' }); setPage(1); }}>
                ✕ Clear
              </button>
            )}
          </div>
        </div>

        {/* Orders table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: '40px', display: 'flex', justifyContent: 'center' }}>
              <div className="spinner spinner-lg" />
            </div>
          ) : orders.length === 0 ? (
            <div style={styles.empty}>
              <div style={{ fontSize: '48px' }}>📋</div>
              <h3>No orders found</h3>
              <p style={{ color: 'var(--text-muted)' }}>Orders will appear here once placed</p>
            </div>
          ) : (
            <table style={tStyles.table}>
              <thead>
                <tr style={tStyles.head}>
                  <th style={tStyles.th}>Order #</th>
                  <th style={tStyles.th}>Table / Type</th>
                  <th style={tStyles.th}>Items</th>
                  <th style={tStyles.th}>Total</th>
                  <th style={tStyles.th}>Payment</th>
                  <th style={tStyles.th}>Status</th>
                  <th style={tStyles.th}>Time</th>
                  <th style={tStyles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <tr key={order._id} style={tStyles.row}>
                    <td style={tStyles.td}>
                      <span style={tStyles.orderNum} onClick={() => openDetail(order)}>{order.orderNumber}</span>
                    </td>
                    <td style={tStyles.td}>
                      <div style={{ fontSize: '0.875rem', fontWeight: '500' }}>
                        {order.tableNumber ? `Table ${order.tableNumber}` : '🥡 Takeaway'}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>{order.type}</div>
                    </td>
                    <td style={tStyles.td}>
                      <div style={{ fontSize: '0.85rem' }}>{order.items?.length} item{order.items?.length !== 1 ? 's' : ''}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {order.items?.slice(0, 2).map(i => i.name).join(', ')}{order.items?.length > 2 ? '...' : ''}
                      </div>
                    </td>
                    <td style={tStyles.td}>
                      <span style={{ fontWeight: '600', color: 'var(--success)' }}>{fmt(order.total)}</span>
                    </td>
                    <td style={tStyles.td}>
                      <span className={`badge ${order.paymentStatus === 'paid' ? 'badge-success' : order.paymentStatus === 'partial' ? 'badge-warning' : 'badge-muted'}`}>
                        {order.paymentStatus || 'unpaid'}
                      </span>
                    </td>
                    <td style={tStyles.td}>
                      <span className={`badge ${STATUS_COLORS[order.status] || 'badge-muted'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td style={tStyles.td}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {formatDistanceToNow(new Date(order.createdAt), { addSuffix: true })}
                      </div>
                    </td>
                    <td style={tStyles.td}>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openDetail(order)}>View</button>
                        {order.paymentStatus !== 'paid' && !['cancelled'].includes(order.status) && (
                          <button className="btn btn-success btn-sm" onClick={() => { setSelected(order); setShowPayModal(true); }}>Pay</button>
                        )}
                        {!['completed', 'cancelled', 'served'].includes(order.status) && (
                          <button className="btn btn-danger btn-sm" onClick={() => handleCancel(order._id)}>Cancel</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={styles.pagination}>
            <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span style={styles.pageInfo}>Page {page} of {totalPages} ({total} orders)</span>
            <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
          </div>
        )}
      </div>

      {/* Order detail drawer */}
      {showDetail && selected && (
        <OrderDetailDrawer order={selected} onClose={() => setShowDetail(false)}
          onStatusUpdate={handleStatusUpdate} onCancel={handleCancel}
          onPay={() => { setShowPayModal(true); }} fmt={fmt} />
      )}

      {/* Payment modal */}
      {showPayModal && selected && (
        <QuickPayModal order={selected} businessId={businessId} fmt={fmt}
          onClose={() => setShowPayModal(false)}
          onPaid={() => { loadOrders(); setShowPayModal(false); }} />
      )}
    </AppLayout>
  );
}

function OrderDetailDrawer({ order, onClose, onStatusUpdate, onCancel, onPay, fmt }) {
  const nextStatus = STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1];
  return (
    <div style={drawerStyles.overlay} onClick={onClose}>
      <div style={drawerStyles.drawer} onClick={e => e.stopPropagation()}>
        <div style={drawerStyles.header}>
          <div>
            <h3 style={{ fontFamily: 'var(--font-mono)', fontWeight: '700' }}>{order.orderNumber}</h3>
            <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
              <span className={`badge ${STATUS_COLORS[order.status]}`}>{order.status}</span>
              <span className="badge badge-muted" style={{ textTransform: 'capitalize' }}>{order.type}</span>
            </div>
          </div>
          <button style={drawerStyles.close} onClick={onClose}>✕</button>
        </div>

        {/* Info grid */}
        <div style={drawerStyles.infoGrid}>
          <InfoRow label="Table" value={order.tableNumber ? `Table ${order.tableNumber}` : 'Takeaway'} />
          <InfoRow label="Time" value={format(new Date(order.createdAt), 'dd MMM yyyy, HH:mm')} />
          <InfoRow label="Payment" value={order.paymentStatus || 'unpaid'} />
          {order.paymentMethod && <InfoRow label="Method" value={order.paymentMethod} />}
          {order.createdBy?.name && <InfoRow label="Staff" value={order.createdBy.name} />}
          {order.notes && <InfoRow label="Notes" value={order.notes} fullWidth />}
        </div>

        <div className="divider" />

        {/* Items */}
        <div style={drawerStyles.itemsTitle}>Order Items</div>
        <div style={drawerStyles.itemsList}>
          {order.items?.map((item, i) => (
            <div key={i} style={drawerStyles.item}>
              <div style={drawerStyles.itemQty}>{item.quantity}×</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: '500', fontSize: '0.9rem' }}>{item.name}</div>
                {item.notes && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>📝 {item.notes}</div>}
              </div>
              <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>
                {fmt(item.price * item.quantity)}
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div style={drawerStyles.totals}>
          <div style={drawerStyles.totalRow}><span style={{ color: 'var(--text-muted)' }}>Subtotal</span><span>{fmt(order.subtotal)}</span></div>
          {order.taxAmount > 0 && <div style={drawerStyles.totalRow}><span style={{ color: 'var(--text-muted)' }}>Tax</span><span>{fmt(order.taxAmount)}</span></div>}
          {order.discountAmount > 0 && <div style={{ ...drawerStyles.totalRow, color: 'var(--success)' }}><span>Discount</span><span>-{fmt(order.discountAmount)}</span></div>}
          <div className="divider" />
          <div style={{ ...drawerStyles.totalRow, fontWeight: '700', fontSize: '1.05rem' }}>
            <span>Total</span><span style={{ color: 'var(--brand-orange)' }}>{fmt(order.total)}</span>
          </div>
        </div>

        {/* Actions */}
        <div style={drawerStyles.actions}>
          {order.paymentStatus !== 'paid' && !['cancelled'].includes(order.status) && (
            <button className="btn btn-success btn-full" onClick={onPay}>💳 Process Payment</button>
          )}
          {nextStatus && !['cancelled'].includes(order.status) && (
            <button className="btn btn-primary btn-full" onClick={() => onStatusUpdate(order._id, nextStatus)}>
              → Mark as {nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}
            </button>
          )}
          {!['completed', 'cancelled', 'served'].includes(order.status) && (
            <button className="btn btn-danger btn-full" onClick={() => { onCancel(order._id); onClose(); }}>
              Cancel Order
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value, fullWidth }) {
  return (
    <div style={{ ...(fullWidth ? { gridColumn: 'span 2' } : {}), display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
      <span style={{ fontSize: '0.875rem', fontWeight: '500', textTransform: 'capitalize' }}>{value}</span>
    </div>
  );
}

function QuickPayModal({ order, businessId, fmt, onClose, onPaid }) {
  const [method, setMethod] = useState('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [saving, setSaving] = useState(false);
  const change = method === 'cash' && cashReceived ? Number(cashReceived) - order.total : 0;

  const handlePay = async () => {
    setSaving(true);
    try {
      await paymentAPI.create({
        orderId: order._id, businessId,
        amount: order.total, method,
        cashReceived: method === 'cash' ? Number(cashReceived) || order.total : undefined
      });
      toast.success('Payment processed!');
      onPaid();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const METHODS = [
    { id: 'cash', icon: '💵', label: 'Cash' }, { id: 'card', icon: '💳', label: 'Card' },
    { id: 'qr', icon: '📱', label: 'QR' }, { id: 'transfer', icon: '🏦', label: 'Transfer' }, { id: 'pos', icon: '🖥️', label: 'POS' }
  ];

  return (
    <div style={mStyles.overlay} onClick={onClose}>
      <div style={mStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>Process Payment</h3>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', color: 'var(--text-muted)' }} onClick={onClose}>✕</button>
        </div>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{order.orderNumber}</div>
          <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--brand-orange)', fontFamily: 'var(--font-display)' }}>{fmt(order.total)}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', marginBottom: '14px' }}>
          {METHODS.map(m => (
            <button key={m.id} style={{ ...mStyles.methodBtn, ...(method === m.id ? mStyles.methodActive : {}) }} onClick={() => setMethod(m.id)}>
              <span style={{ fontSize: '18px' }}>{m.icon}</span>
              <span style={{ fontSize: '0.7rem' }}>{m.label}</span>
            </button>
          ))}
        </div>
        {method === 'cash' && (
          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Cash Received</label>
            <input className="form-input" type="number" placeholder={`≥ ${fmt(order.total)}`} value={cashReceived} onChange={e => setCashReceived(e.target.value)} />
            {change > 0 && <div style={{ color: 'var(--success)', fontSize: '0.85rem', marginTop: '4px', fontWeight: '600' }}>Change due: {fmt(change)}</div>}
          </div>
        )}
        <button className="btn btn-primary btn-lg btn-full" onClick={handlePay} disabled={saving || (method === 'cash' && cashReceived && Number(cashReceived) < order.total)}>
          {saving ? <span className="spinner" /> : `✓ Confirm Payment`}
        </button>
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '16px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.3rem' },
  filterBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' },
  statusTabs: { display: 'flex', gap: '4px', flexWrap: 'wrap' },
  filterTab: { padding: '6px 14px', borderRadius: '20px', border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--font-body)', display: 'flex', alignItems: 'center', gap: '5px' },
  filterTabActive: { background: 'var(--brand-orange)', color: '#fff', borderColor: 'var(--brand-orange)' },
  filterCount: { background: 'rgba(255,255,255,0.25)', borderRadius: '10px', padding: '0 6px', fontSize: '0.72rem', fontWeight: '700' },
  filterRight: { display: 'flex', gap: '8px', alignItems: 'center' },
  dateInput: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 10px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.85rem', outline: 'none' },
  selectInput: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 10px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.85rem', outline: 'none' },
  empty: { padding: '60px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', textAlign: 'center' },
  pagination: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' },
  pageInfo: { color: 'var(--text-muted)', fontSize: '0.85rem' }
};
const tStyles = {
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  head: { borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' },
  th: { padding: '11px 14px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' },
  row: { borderBottom: '1px solid var(--border)', transition: 'background 120ms' },
  td: { padding: '11px 14px', verticalAlign: 'middle' },
  orderNum: { fontFamily: 'var(--font-mono)', fontWeight: '700', fontSize: '0.85rem', color: 'var(--brand-orange)', cursor: 'pointer' }
};
const drawerStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', justifyContent: 'flex-end', backdropFilter: 'blur(2px)' },
  drawer: { width: '420px', height: '100%', background: 'var(--bg-card)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'auto', padding: '24px', gap: '16px', animation: 'slideIn 0.25s ease' },
  header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '20px' },
  infoGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' },
  itemsTitle: { fontWeight: '600', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  itemsList: { display: 'flex', flexDirection: 'column', gap: '8px' },
  item: { display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '8px 0', borderBottom: '1px solid var(--border)' },
  itemQty: { background: 'var(--brand-orange)', color: '#fff', borderRadius: '6px', padding: '2px 8px', fontSize: '0.8rem', fontWeight: '700', flexShrink: 0 },
  totals: { display: 'flex', flexDirection: 'column', gap: '6px' },
  totalRow: { display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' },
  actions: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--border)' }
};
const mStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '380px' },
  methodBtn: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', padding: '10px 6px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '10px', cursor: 'pointer', fontFamily: 'var(--font-body)' },
  methodActive: { background: 'rgba(255,107,53,0.12)', borderColor: 'var(--brand-orange)', color: 'var(--brand-orange)' }
};
