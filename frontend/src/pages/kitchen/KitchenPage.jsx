import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { orderAPI, waiterCallAPI } from '../../services/api';
import { getSocket, initSocket } from '../../services/socket';
import useAuthStore from '../../context/authStore';
import { formatDistanceToNow } from 'date-fns';

const STATUS_ORDER = ['pending', 'confirmed', 'preparing', 'ready'];
const STATUS_CONFIG = {
  pending:   { label: 'New Order',  color: '#F59E0B', bg: 'rgba(245,158,11,0.1)',  next: 'preparing', nextLabel: '▶ Start Preparing', icon: '🆕' },
  confirmed: { label: 'Confirmed',  color: '#3B82F6', bg: 'rgba(59,130,246,0.1)',  next: 'preparing', nextLabel: '▶ Start Preparing', icon: '✅' },
  preparing: { label: 'Preparing',  color: '#3B82F6', bg: 'rgba(59,130,246,0.1)',  next: 'ready',     nextLabel: '✓ Mark Ready',       icon: '🍳' },
  ready:     { label: 'Ready',      color: '#22C55E', bg: 'rgba(34,197,94,0.1)',   next: 'served',    nextLabel: '📤 Mark Served',      icon: '✅' },
};

export default function KitchenPage() {
  const { businessId } = useParams();
  const { user } = useAuthStore();
  const [orders, setOrders] = useState([]);
  const [waiterCalls, setWaiterCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('active'); // active | ready | all
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const alertRef = useRef(null);

  useEffect(() => {
    loadOrders();
    loadWaiterCalls();

    const socket = initSocket();
    socket.emit('join_business', { businessId, userId: user?._id, role: 'kitchen_staff' });

    socket.on('new_order', ({ order }) => {
      playAlert();
      setOrders(prev => {
        const exists = prev.find(o => o._id === order._id);
        return exists ? prev : [order, ...prev];
      });
      setLastUpdate(new Date());
      toast('🍳 New order received!', { duration: 5000, style: { background: 'var(--brand-orange)', color: '#fff' } });
    });

    socket.on('order_cancelled', ({ orderId }) => {
      setOrders(prev => prev.filter(o => o._id !== orderId));
    });

    socket.on('waiter_call', ({ call }) => {
      playAlert();
      setWaiterCalls(prev => [call, ...prev.filter(c => c._id !== call._id)]);
      toast(`🛎️ Waiter needed: Table ${call.tableNumber}`, { duration: 8000 });
    });

    socket.on('waiter_call_resolved', ({ callId }) => {
      setWaiterCalls(prev => prev.filter(c => c._id !== callId));
    });

    // Poll every 30s as fallback
    const interval = setInterval(loadOrders, 30000);

    return () => {
      socket.off('new_order');
      socket.off('order_cancelled');
      socket.off('waiter_call');
      socket.off('waiter_call_resolved');
      clearInterval(interval);
    };
  }, [businessId]);

  const loadOrders = async () => {
    try {
      const data = await orderAPI.getKitchenOrders(businessId);
      setOrders(data.orders || []);
      setLastUpdate(new Date());
    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  };

  const loadWaiterCalls = async () => {
    try {
      const data = await waiterCallAPI.getAll(businessId, { status: 'pending' });
      setWaiterCalls(data.calls || []);
    } catch {}
  };

  const playAlert = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880; gain.gain.value = 0.3;
      osc.start(); osc.stop(ctx.currentTime + 0.3);
    } catch {}
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      await orderAPI.updateStatus(orderId, { status });
      setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status } : o)
        .filter(o => !['completed', 'served', 'cancelled'].includes(o.status)));
      toast.success(`Order marked as ${status}`);
    } catch (err) {
      toast.error('Failed to update order');
    }
  };

  const resolveWaiterCall = async (callId) => {
    try {
      await waiterCallAPI.resolve(callId);
      setWaiterCalls(prev => prev.filter(c => c._id !== callId));
      toast.success('Waiter call resolved');
    } catch {}
  };

  const filteredOrders = orders.filter(o => {
    if (filter === 'active') return ['pending', 'confirmed', 'preparing'].includes(o.status);
    if (filter === 'ready') return o.status === 'ready';
    return true;
  });

  const getElapsed = (date) => {
    const mins = Math.floor((Date.now() - new Date(date)) / 60000);
    return mins;
  };

  const getUrgency = (createdAt) => {
    const mins = getElapsed(createdAt);
    if (mins > 20) return 'danger';
    if (mins > 10) return 'warning';
    return 'normal';
  };

  return (
    <div style={styles.kitchen}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={{ fontSize: '24px' }}>🍳</span>
          <div>
            <h1 style={styles.title}>Kitchen Display</h1>
            <div style={styles.subtitle}>Updated {formatDistanceToNow(lastUpdate)} ago</div>
          </div>
        </div>

        {/* Waiter calls notification */}
        {waiterCalls.length > 0 && (
          <div style={styles.waiterAlert}>
            <span style={{ fontSize: '20px' }}>🛎️</span>
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>{waiterCalls.length} Waiter Call{waiterCalls.length > 1 ? 's' : ''}</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                {waiterCalls.map(c => `Table ${c.tableNumber}`).join(', ')}
              </div>
            </div>
            <button style={styles.resolveAllBtn} onClick={() => waiterCalls.forEach(c => resolveWaiterCall(c._id))}>
              ✓ Resolve All
            </button>
          </div>
        )}

        <div style={styles.headerRight}>
          <div style={styles.statChip}>
            <span style={{ color: 'var(--warning)' }}>⏳</span>
            <span>{orders.filter(o => ['pending', 'confirmed'].includes(o.status)).length} New</span>
          </div>
          <div style={styles.statChip}>
            <span style={{ color: 'var(--info)' }}>🍳</span>
            <span>{orders.filter(o => o.status === 'preparing').length} Preparing</span>
          </div>
          <div style={styles.statChip}>
            <span style={{ color: 'var(--success)' }}>✅</span>
            <span>{orders.filter(o => o.status === 'ready').length} Ready</span>
          </div>
          <button style={styles.refreshBtn} onClick={loadOrders}>🔄 Refresh</button>
        </div>
      </div>

      {/* Filter tabs */}
      <div style={styles.filterBar}>
        {[
          { key: 'active', label: '⏳ Active', count: orders.filter(o => ['pending','confirmed','preparing'].includes(o.status)).length },
          { key: 'ready', label: '✅ Ready', count: orders.filter(o => o.status === 'ready').length },
          { key: 'all', label: '📋 All', count: orders.length },
        ].map(f => (
          <button key={f.key} style={{ ...styles.filterTab, ...(filter === f.key ? styles.filterTabActive : {}) }}
            onClick={() => setFilter(f.key)}>
            {f.label}
            {f.count > 0 && <span style={{ ...styles.filterBadge, ...(filter === f.key ? styles.filterBadgeActive : {}) }}>{f.count}</span>}
          </button>
        ))}
      </div>

      {/* Waiter calls row */}
      {waiterCalls.length > 0 && (
        <div style={styles.waiterRow}>
          {waiterCalls.map(call => (
            <div key={call._id} style={styles.waiterCard}>
              <span style={{ fontSize: '20px' }}>🛎️</span>
              <div>
                <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>Table {call.tableNumber}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{call.message}</div>
              </div>
              <button style={styles.waiterResolveBtn} onClick={() => resolveWaiterCall(call._id)}>✓</button>
            </div>
          ))}
        </div>
      )}

      {/* Orders board */}
      {loading ? (
        <div style={styles.loadingWrap}>
          <div className="spinner spinner-lg" />
          <p style={{ color: 'var(--text-muted)', marginTop: '12px' }}>Loading orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div style={styles.emptyWrap}>
          <div style={{ fontSize: '64px' }}>😴</div>
          <h3>No {filter === 'active' ? 'active' : filter === 'ready' ? 'ready' : ''} orders</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Orders will appear here instantly</p>
        </div>
      ) : (
        <div style={styles.ordersBoard}>
          {filteredOrders.map(order => {
            const cfg = STATUS_CONFIG[order.status];
            const urgency = getUrgency(order.createdAt);
            const elapsed = getElapsed(order.createdAt);
            return (
              <div key={order._id} style={{
                ...styles.orderCard,
                borderColor: urgency === 'danger' ? 'var(--danger)' : urgency === 'warning' ? 'var(--warning)' : cfg?.color + '40',
                ...(urgency === 'danger' ? styles.urgentCard : {})
              }}>
                {/* Card header */}
                <div style={{ ...styles.orderCardHeader, background: cfg?.bg }}>
                  <div style={styles.orderInfo}>
                    <span style={{ ...styles.statusDot, background: cfg?.color }} />
                    <div>
                      <div style={styles.orderNum}>{order.orderNumber}</div>
                      <div style={styles.tableNum}>
                        {order.tableNumber ? `Table ${order.tableNumber}` : '🥡 Takeaway'}
                        {order.type && <span style={styles.orderType}> • {order.type}</span>}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ ...styles.elapsed, color: urgency === 'danger' ? 'var(--danger)' : urgency === 'warning' ? 'var(--warning)' : 'var(--text-muted)' }}>
                      ⏱ {elapsed}m
                    </div>
                    <div style={{ ...styles.statusBadge, color: cfg?.color }}>
                      {cfg?.icon} {cfg?.label}
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div style={styles.orderItems}>
                  {order.items?.map((item, idx) => (
                    <div key={idx} style={{ ...styles.orderItem, opacity: ['served', 'cancelled'].includes(item.status) ? 0.5 : 1 }}>
                      <div style={styles.itemQtyBadge}>{item.quantity}×</div>
                      <div style={{ flex: 1 }}>
                        <div style={styles.itemName}>{item.name}</div>
                        {item.notes && <div style={styles.itemNotes}>📝 {item.notes}</div>}
                      </div>
                      <div style={{ ...styles.itemStatus, color: item.status === 'ready' ? 'var(--success)' : 'var(--text-muted)' }}>
                        {item.status === 'ready' ? '✅' : item.status === 'preparing' ? '🍳' : '⏳'}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Notes */}
                {order.notes && (
                  <div style={styles.orderNotes}>📝 {order.notes}</div>
                )}

                {/* Actions */}
                <div style={styles.cardActions}>
                  {cfg?.next && (
                    <button style={{ ...styles.actionBtn, background: cfg?.color, color: '#fff' }}
                      onClick={() => updateOrderStatus(order._id, cfg.next)}>
                      {cfg.nextLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles = {
  kitchen: { minHeight: '100vh', background: '#0A0A0F', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column' },
  header: { padding: '14px 20px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' },
  headerLeft: { display: 'flex', alignItems: 'center', gap: '12px' },
  title: { fontSize: '1.2rem', fontFamily: 'var(--font-display)', fontWeight: '800' },
  subtitle: { fontSize: '0.75rem', color: 'var(--text-muted)' },
  headerRight: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
  statChip: { display: 'flex', alignItems: 'center', gap: '5px', background: 'var(--bg-elevated)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600' },
  refreshBtn: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '6px 12px', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--font-body)' },
  waiterAlert: { display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.4)', borderRadius: '10px', padding: '10px 14px', animation: 'pulse 2s infinite' },
  resolveAllBtn: { background: 'var(--warning)', color: '#000', border: 'none', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '600', fontFamily: 'var(--font-body)', whiteSpace: 'nowrap' },
  filterBar: { display: 'flex', gap: '8px', padding: '10px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)' },
  filterTab: { display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 16px', borderRadius: '8px', border: 'none', background: 'var(--bg-elevated)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500', fontFamily: 'var(--font-body)' },
  filterTabActive: { background: 'var(--brand-orange)', color: '#fff' },
  filterBadge: { background: 'rgba(255,255,255,0.2)', borderRadius: '10px', padding: '1px 7px', fontSize: '0.75rem', fontWeight: '700' },
  filterBadgeActive: { background: 'rgba(255,255,255,0.25)' },
  waiterRow: { display: 'flex', gap: '8px', padding: '10px 16px', flexWrap: 'wrap', background: 'rgba(245,158,11,0.05)', borderBottom: '1px solid rgba(245,158,11,0.2)' },
  waiterCard: { display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '10px', padding: '8px 12px' },
  waiterResolveBtn: { background: 'var(--success)', color: '#fff', border: 'none', borderRadius: '6px', width: '28px', height: '28px', cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body)' },
  ordersBoard: { flex: 1, padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '14px', alignContent: 'start', overflow: 'auto' },
  orderCard: { background: 'var(--bg-card)', border: '1px solid', borderRadius: '14px', overflow: 'hidden', display: 'flex', flexDirection: 'column', transition: 'all 300ms' },
  urgentCard: { animation: 'pulse 2s infinite' },
  orderCardHeader: { padding: '12px 14px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  orderInfo: { display: 'flex', alignItems: 'flex-start', gap: '8px' },
  statusDot: { width: '10px', height: '10px', borderRadius: '50%', marginTop: '4px', flexShrink: 0 },
  orderNum: { fontFamily: 'var(--font-mono)', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-primary)' },
  tableNum: { fontSize: '1rem', fontWeight: '700', fontFamily: 'var(--font-display)', marginTop: '2px' },
  orderType: { fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-body)', fontWeight: '400' },
  elapsed: { fontSize: '0.85rem', fontWeight: '700' },
  statusBadge: { fontSize: '0.75rem', fontWeight: '600', marginTop: '2px' },
  orderItems: { padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 },
  orderItem: { display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '6px 0', borderBottom: '1px solid var(--border)' },
  itemQtyBadge: { background: 'var(--brand-orange)', color: '#fff', borderRadius: '6px', padding: '1px 7px', fontSize: '0.8rem', fontWeight: '700', flexShrink: 0 },
  itemName: { fontSize: '0.9rem', fontWeight: '500', lineHeight: 1.3 },
  itemNotes: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' },
  itemStatus: { fontSize: '16px', flexShrink: 0 },
  orderNotes: { margin: '0 14px 10px', padding: '8px 10px', background: 'var(--bg-elevated)', borderRadius: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)', borderLeft: '3px solid var(--warning)' },
  cardActions: { padding: '10px 14px', borderTop: '1px solid var(--border)', display: 'flex', gap: '6px' },
  actionBtn: { flex: 1, border: 'none', borderRadius: '8px', padding: '9px', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '0.85rem', fontWeight: '600' },
  loadingWrap: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
  emptyWrap: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', color: 'var(--text-primary)' }
};
