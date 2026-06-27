import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { productAPI, orderAPI, tableAPI, waiterCallAPI } from '../../services/api';
import useCartStore from '../../context/cartStore';
import useAuthStore from '../../context/authStore';
import { getSocket } from '../../services/socket';

// Animation overlay components
const SteamEffect = () => (
  <div style={fxStyles.steamWrap}>
    {[1,2,3].map(i => <div key={i} style={{...fxStyles.steam, animationDelay: `${i*0.3}s`}} />)}
  </div>
);
const DewEffect = () => <div style={fxStyles.dew} />;
const BubbleEffect = () => (
  <div style={fxStyles.bubbleWrap}>
    {[1,2,3,4].map(i => <div key={i} style={{...fxStyles.bubble, left:`${i*22}%`, animationDelay:`${i*0.4}s`, width:`${6+i*2}px`, height:`${6+i*2}px`}} />)}
  </div>
);
const SparkleEffect = () => (
  <div style={fxStyles.sparkleWrap}>
    {[1,2,3,4,5].map(i => <div key={i} style={{...fxStyles.sparkle, top:`${Math.random()*80}%`, left:`${i*18}%`, animationDelay:`${i*0.2}s`}}>✦</div>)}
  </div>
);

export default function POSPage() {
  const { businessId } = useParams();
  const { user } = useAuthStore();
  const cart = useCartStore();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [tables, setTables] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCart, setShowCart] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);

  useEffect(() => {
    loadData();
    cart.clearCart();
    // Socket for real-time table updates
    const socket = getSocket();
    if (socket) {
      socket.emit('join_pos', { businessId });
      socket.on('table_update', ({ tableId, status }) => {
        setTables(prev => prev.map(t => t._id === tableId ? { ...t, status } : t));
      });
    }
    return () => socket?.off('table_update');
  }, [businessId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prodData, tableData] = await Promise.all([
        productAPI.getAll(businessId, { available: true }),
        tableAPI.getAll(businessId).catch(() => ({ tables: [] }))
      ]);
      setProducts(prodData.products || []);
      setCategories(['All', ...(prodData.categories || [])]);
      setTables(tableData.tables || []);
    } catch (err) {
      toast.error('Failed to load products');
    } finally { setLoading(false); }
  };

  const filteredProducts = products.filter(p => {
    const matchCat = activeCategory === 'All' || p.category === activeCategory;
    const matchSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleAddToCart = (product) => {
    cart.addItem(product);
    // Mini animation
    toast.success(`${product.name} added!`, {
      duration: 1200,
      style: { background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border)', fontSize: '0.85rem' }
    });
  };

  const handlePlaceOrder = async (paymentMethod) => {
    if (cart.items.length === 0) return toast.error('Cart is empty');
    setSubmitting(true);
    try {
      const payload = cart.buildOrderPayload(businessId, user._id);
      const result = await orderAPI.create(payload);
      setLastOrder(result.order);
      cart.clearCart();
      setShowPayModal(false);
      toast.success(`Order #${result.order.orderNumber} placed!`);
      // Reload tables
      const tableData = await tableAPI.getAll(businessId);
      setTables(tableData.tables || []);
    } catch (err) {
      toast.error(err.message || 'Failed to place order');
    } finally { setSubmitting(false); }
  };

  const handleWaiterCall = async () => {
    if (!cart.selectedTable) return toast.error('Select a table first');
    try {
      await waiterCallAPI.create({
        businessId,
        tableId: cart.selectedTable._id,
        tableNumber: cart.selectedTable.number,
        message: 'Customer needs assistance'
      });
      toast.success('Waiter called! 🛎️');
    } catch { toast.error('Failed to call waiter'); }
  };

  const itemCount = cart.getItemCount();
  const total = cart.getTotal();
  const fmt = (n) => `₦${n.toLocaleString()}`;

  return (
    <div style={styles.posLayout}>
      {/* Left: Product grid */}
      <div style={styles.productPanel}>
        {/* Header */}
        <div style={styles.posHeader}>
          <div style={styles.posLogo}>⚡ <span style={{ fontFamily: 'var(--font-display)', fontWeight: '800' }}>SmartPOS</span></div>
          <div style={styles.searchBar}>
            <span style={styles.searchIcon}>🔍</span>
            <input style={styles.searchInput} placeholder="Search products or scan barcode..." value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)} />
            {searchQuery && <button style={styles.clearBtn} onClick={() => setSearchQuery('')}>✕</button>}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button style={styles.tableBtn} onClick={() => setShowTableModal(true)}>
              🪑 {cart.selectedTable ? `Table ${cart.selectedTable.number}` : 'Select Table'}
            </button>
          </div>
        </div>

        {/* Category tabs */}
        <div style={styles.catBar}>
          {categories.map(cat => (
            <button key={cat} style={{ ...styles.catTab, ...(activeCategory === cat ? styles.catTabActive : {}) }}
              onClick={() => setActiveCategory(cat)}>
              {cat}
            </button>
          ))}
        </div>

        {/* Product grid */}
        {loading ? (
          <div style={styles.productGrid}>
            {Array(8).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: '180px', borderRadius: '14px' }} />)}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: '48px' }}>🍽️</div>
            <p>No products found</p>
          </div>
        ) : (
          <div style={styles.productGrid}>
            {filteredProducts.map(product => (
              <ProductCard key={product._id} product={product} onAdd={handleAddToCart} />
            ))}
          </div>
        )}
      </div>

      {/* Right: Cart */}
      <div style={styles.cartPanel}>
        <div style={styles.cartHeader}>
          <h2 style={styles.cartTitle}>🛒 Current Order</h2>
          {cart.selectedTable && (
            <span className="badge badge-info">Table {cart.selectedTable.number}</span>
          )}
        </div>

        {/* Cart items */}
        <div style={styles.cartItems}>
          {cart.items.length === 0 ? (
            <div style={styles.emptyCart}>
              <div style={{ fontSize: '40px' }}>🛒</div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No items added yet</p>
            </div>
          ) : (
            cart.items.map(item => (
              <CartItem key={item.id} item={item}
                onIncrease={() => cart.updateQuantity(item.id, item.quantity + 1)}
                onDecrease={() => cart.updateQuantity(item.id, item.quantity - 1)}
                onRemove={() => cart.removeItem(item.id)} />
            ))
          )}
        </div>

        {/* Order notes */}
        <textarea style={styles.notesInput} placeholder="Order notes (e.g. no pepper, extra sauce)..."
          value={cart.orderNotes} onChange={e => cart.setOrderNotes(e.target.value)} rows={2} />

        {/* Totals */}
        <div style={styles.totals}>
          <div style={styles.totalRow}>
            <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
            <span>{fmt(cart.getSubtotal())}</span>
          </div>
          {cart.discount > 0 && (
            <div style={{ ...styles.totalRow, color: 'var(--success)' }}>
              <span>Discount</span>
              <span>-{fmt(cart.discount)}</span>
            </div>
          )}
          <div className="divider" />
          <div style={{ ...styles.totalRow, fontSize: '1.1rem', fontWeight: '700' }}>
            <span>Total</span>
            <span style={{ color: 'var(--brand-orange)' }}>{fmt(total)}</span>
          </div>
        </div>

        {/* Actions */}
        <div style={styles.cartActions}>
          <button className="btn btn-secondary btn-sm" onClick={handleWaiterCall} title="Call Waiter">🛎️</button>
          <button className="btn btn-danger btn-sm" onClick={cart.clearCart} disabled={cart.items.length === 0}>Clear</button>
          <button className="btn btn-primary btn-lg" style={{ flex: 1 }}
            onClick={() => setShowPayModal(true)} disabled={cart.items.length === 0}>
            Place Order → {itemCount > 0 && `(${itemCount})`}
          </button>
        </div>

        {/* Last order info */}
        {lastOrder && (
          <div style={styles.lastOrder}>
            ✅ Last: <strong style={{ fontFamily: 'var(--font-mono)' }}>{lastOrder.orderNumber}</strong>
          </div>
        )}
      </div>

      {/* Table selection modal */}
      {showTableModal && (
        <TableModal tables={tables} selected={cart.selectedTable}
          onSelect={(t) => { cart.setTable(t); setShowTableModal(false); }}
          onClose={() => setShowTableModal(false)} />
      )}

      {/* Payment modal */}
      {showPayModal && (
        <PaymentModal total={total} fmt={fmt} submitting={submitting}
          onPay={handlePlaceOrder} onClose={() => setShowPayModal(false)} />
      )}
    </div>
  );
}

function ProductCard({ product, onAdd }) {
  const [pressed, setPressed] = useState(false);
  const anim = product.animation;

  const handleClick = () => {
    setPressed(true);
    onAdd(product);
    setTimeout(() => setPressed(false), 300);
  };

  return (
    <div style={{ ...styles.productCard, transform: pressed ? 'scale(0.95)' : 'scale(1)' }} onClick={handleClick}>
      <div style={styles.productImageWrap}>
        {product.image ? (
          <img src={product.image} alt={product.name} style={styles.productImage} />
        ) : (
          <div style={styles.productImagePlaceholder}>
            {product.category === 'Drinks' ? '🥤' : product.category === 'Snacks' ? '🍿' : '🍽️'}
          </div>
        )}
        {/* Animation effects */}
        {anim?.enabled && anim.type === 'steam' && <SteamEffect />}
        {anim?.enabled && anim.type === 'dew' && <DewEffect />}
        {anim?.enabled && anim.type === 'bubble' && <BubbleEffect />}
        {anim?.enabled && anim.type === 'sparkle' && <SparkleEffect />}
        <div style={styles.productAddBtn}>+</div>
      </div>
      <div style={styles.productInfo}>
        <div style={styles.productName}>{product.name}</div>
        <div style={styles.productMeta}>
          <span style={styles.productCategory}>{product.category}</span>
          {product.preparationTime > 0 && <span style={styles.prepTime}>⏱ {product.preparationTime}m</span>}
        </div>
        <div style={styles.productPrice}>₦{product.price.toLocaleString()}</div>
      </div>
    </div>
  );
}

function CartItem({ item, onIncrease, onDecrease, onRemove }) {
  return (
    <div style={styles.cartItem}>
      <div style={styles.cartItemInfo}>
        <div style={styles.cartItemName}>{item.product.name}</div>
        {item.notes && <div style={styles.cartItemNotes}>📝 {item.notes}</div>}
        <div style={styles.cartItemPrice}>₦{item.product.price.toLocaleString()}</div>
      </div>
      <div style={styles.cartItemQty}>
        <button style={styles.qtyBtn} onClick={onDecrease}>−</button>
        <span style={styles.qtyNum}>{item.quantity}</span>
        <button style={styles.qtyBtn} onClick={onIncrease}>+</button>
      </div>
    </div>
  );
}

function TableModal({ tables, selected, onSelect, onClose }) {
  const sections = [...new Set(tables.map(t => t.section))];
  return (
    <div style={modalStyles.overlay} onClick={onClose}>
      <div style={modalStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <h3>Select Table</h3>
          <button style={modalStyles.close} onClick={onClose}>✕</button>
        </div>
        {sections.map(section => (
          <div key={section} style={{ marginBottom: '16px' }}>
            <div style={modalStyles.sectionLabel}>{section}</div>
            <div style={modalStyles.tableGrid}>
              {tables.filter(t => t.section === section).map(table => (
                <div key={table._id} style={{
                  ...modalStyles.tableCard,
                  ...(table.status === 'occupied' ? modalStyles.tableOccupied : {}),
                  ...(selected?._id === table._id ? modalStyles.tableSelected : {}),
                  cursor: table.status === 'occupied' ? 'not-allowed' : 'pointer'
                }}
                  onClick={() => table.status !== 'occupied' && onSelect(table)}>
                  <div style={{ fontWeight: '700', fontSize: '1rem' }}>T{table.number}</div>
                  <div style={{ fontSize: '0.7rem', marginTop: '2px', textTransform: 'capitalize' }}>
                    {table.status === 'occupied' ? '🔴 Busy' : table.status === 'reserved' ? '🟡 Reserved' : '🟢 Free'}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{table.capacity} seats</div>
                </div>
              ))}
            </div>
          </div>
        ))}
        <button className="btn btn-secondary btn-full" onClick={() => onSelect(null)}>
          Takeaway (No Table)
        </button>
      </div>
    </div>
  );
}

function PaymentModal({ total, fmt, submitting, onPay, onClose }) {
  const [method, setMethod] = useState('cash');
  const [cashReceived, setCashReceived] = useState('');
  const change = method === 'cash' && cashReceived ? Number(cashReceived) - total : 0;

  const METHODS = [
    { id: 'cash', icon: '💵', label: 'Cash' },
    { id: 'card', icon: '💳', label: 'Card' },
    { id: 'qr', icon: '📱', label: 'QR Code' },
    { id: 'transfer', icon: '🏦', label: 'Transfer' },
    { id: 'pos', icon: '🖥️', label: 'POS' },
  ];

  return (
    <div style={modalStyles.overlay} onClick={onClose}>
      <div style={{ ...modalStyles.modal, maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
        <div style={modalStyles.header}>
          <h3>Process Payment</h3>
          <button style={modalStyles.close} onClick={onClose}>✕</button>
        </div>

        <div style={{ marginBottom: '20px', textAlign: 'center' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Amount Due</div>
          <div style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--brand-orange)', fontFamily: 'var(--font-display)' }}>{fmt(total)}</div>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label className="form-label">Payment Method</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' }}>
            {METHODS.map(m => (
              <button key={m.id} style={{
                ...modalStyles.methodBtn,
                ...(method === m.id ? modalStyles.methodBtnActive : {})
              }} onClick={() => setMethod(m.id)}>
                <span style={{ fontSize: '20px' }}>{m.icon}</span>
                <span style={{ fontSize: '0.75rem' }}>{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {method === 'cash' && (
          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Cash Received</label>
            <input className="form-input" type="number" placeholder={`Minimum ₦${total}`}
              value={cashReceived} onChange={e => setCashReceived(e.target.value)} />
            {change > 0 && (
              <div style={{ color: 'var(--success)', fontSize: '0.85rem', marginTop: '4px', fontWeight: '600' }}>
                Change: {fmt(change)}
              </div>
            )}
          </div>
        )}

        {method === 'qr' && (
          <div style={{ textAlign: 'center', padding: '16px', background: 'var(--bg-elevated)', borderRadius: '10px', marginBottom: '12px' }}>
            <div style={{ fontSize: '60px', marginBottom: '8px' }}>📱</div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Show QR code to customer</p>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--brand-orange)', marginTop: '4px' }}>
              QR-{Date.now().toString(36).toUpperCase()}
            </div>
          </div>
        )}

        <button className="btn btn-primary btn-lg btn-full" onClick={() => onPay(method)} disabled={submitting || (method === 'cash' && cashReceived && Number(cashReceived) < total)}>
          {submitting ? <span className="spinner" /> : `✓ Confirm ${method.toUpperCase()} Payment`}
        </button>
      </div>
    </div>
  );
}

const styles = {
  posLayout: { display: 'flex', height: '100vh', background: 'var(--bg-primary)', overflow: 'hidden' },
  productPanel: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRight: '1px solid var(--border)' },
  posHeader: { padding: '12px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  posLogo: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '1rem', fontWeight: '700', color: 'var(--text-primary)', whiteSpace: 'nowrap' },
  searchBar: { flex: 1, display: 'flex', alignItems: 'center', background: 'var(--bg-elevated)', borderRadius: '10px', border: '1px solid var(--border)', padding: '0 12px', gap: '8px', minWidth: '200px' },
  searchIcon: { fontSize: '14px' },
  searchInput: { flex: 1, background: 'none', border: 'none', outline: 'none', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.875rem', padding: '10px 0' },
  clearBtn: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '14px' },
  tableBtn: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '10px', padding: '8px 14px', color: 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '0.85rem', whiteSpace: 'nowrap' },
  catBar: { display: 'flex', gap: '6px', padding: '10px 14px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', overflowX: 'auto', scrollbarWidth: 'none' },
  catTab: { padding: '6px 16px', borderRadius: '20px', border: 'none', background: 'var(--bg-elevated)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500', whiteSpace: 'nowrap', fontFamily: 'var(--font-body)' },
  catTabActive: { background: 'var(--brand-orange)', color: '#fff' },
  productGrid: { flex: 1, overflow: 'auto', padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px', alignContent: 'start' },
  productCard: { background: 'var(--bg-card)', borderRadius: '14px', border: '1px solid var(--border)', overflow: 'hidden', cursor: 'pointer', transition: 'all 150ms', userSelect: 'none' },
  productImageWrap: { position: 'relative', height: '120px', background: 'var(--bg-elevated)', overflow: 'hidden' },
  productImage: { width: '100%', height: '100%', objectFit: 'cover' },
  productImagePlaceholder: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '36px' },
  productAddBtn: { position: 'absolute', bottom: '8px', right: '8px', width: '28px', height: '28px', borderRadius: '50%', background: 'var(--brand-orange)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '18px' },
  productInfo: { padding: '10px' },
  productName: { fontSize: '0.85rem', fontWeight: '600', lineHeight: 1.3, marginBottom: '4px' },
  productMeta: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' },
  productCategory: { fontSize: '0.7rem', color: 'var(--text-muted)' },
  prepTime: { fontSize: '0.68rem', color: 'var(--text-muted)' },
  productPrice: { fontSize: '0.95rem', fontWeight: '700', color: 'var(--brand-orange)', fontFamily: 'var(--font-display)' },
  empty: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', color: 'var(--text-muted)' },
  cartPanel: { width: '340px', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column', padding: '16px', gap: '12px', flexShrink: 0 },
  cartHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  cartTitle: { fontSize: '1rem', fontFamily: 'var(--font-display)', fontWeight: '700' },
  cartItems: { flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' },
  emptyCart: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '32px 0' },
  cartItem: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px', background: 'var(--bg-elevated)', borderRadius: '10px', gap: '8px' },
  cartItemInfo: { flex: 1, minWidth: 0 },
  cartItemName: { fontSize: '0.85rem', fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  cartItemNotes: { fontSize: '0.7rem', color: 'var(--text-muted)' },
  cartItemPrice: { fontSize: '0.8rem', color: 'var(--brand-orange)', fontWeight: '600' },
  cartItemQty: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 },
  qtyBtn: { width: '26px', height: '26px', borderRadius: '50%', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body)' },
  qtyNum: { fontWeight: '700', minWidth: '20px', textAlign: 'center', fontSize: '0.9rem' },
  notesInput: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 10px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.8rem', resize: 'none', outline: 'none' },
  totals: { display: 'flex', flexDirection: 'column', gap: '6px' },
  totalRow: { display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: '500' },
  cartActions: { display: 'flex', gap: '8px', alignItems: 'center' },
  lastOrder: { background: 'var(--success-bg)', color: 'var(--success)', padding: '8px 12px', borderRadius: '8px', fontSize: '0.8rem', textAlign: 'center' }
};

const modalStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '24px', width: '100%', maxWidth: '560px', maxHeight: '80vh', overflow: 'auto' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' },
  sectionLabel: { fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' },
  tableGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '8px' },
  tableCard: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '10px', padding: '10px', textAlign: 'center', cursor: 'pointer', transition: 'all 150ms' },
  tableOccupied: { opacity: 0.5, background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.2)' },
  tableSelected: { background: 'rgba(255,107,53,0.12)', borderColor: 'var(--brand-orange)', color: 'var(--brand-orange)' },
  methodBtn: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '12px 8px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '10px', cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'all 150ms' },
  methodBtnActive: { background: 'rgba(255,107,53,0.12)', borderColor: 'var(--brand-orange)', color: 'var(--brand-orange)' }
};

const fxStyles = {
  steamWrap: { position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '6px', pointerEvents: 'none' },
  steam: { width: '4px', height: '16px', background: 'rgba(255,255,255,0.4)', borderRadius: '4px', animation: 'steam 2s ease infinite' },
  dew: { position: 'absolute', inset: 0, animation: 'dew 3s ease infinite', pointerEvents: 'none' },
  bubbleWrap: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '100%', overflow: 'hidden', pointerEvents: 'none' },
  bubble: { position: 'absolute', bottom: '-10px', borderRadius: '50%', background: 'rgba(255,255,255,0.25)', animation: 'bubble 3s ease infinite' },
  sparkleWrap: { position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' },
  sparkle: { position: 'absolute', fontSize: '10px', color: '#FFD700', animation: 'sparkle 2s ease infinite' }
};
