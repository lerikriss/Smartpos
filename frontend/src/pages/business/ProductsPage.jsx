import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { productAPI } from '../../services/api';

const UNITS = ['piece','kg','g','litre','ml','pack','dozen','bottle','plate','cup'];
const ANIMATIONS = ['none','steam','dew','sparkle','bubble'];

export default function ProductsPage() {
  const { businessId } = useParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [view, setView] = useState('grid'); // grid | table

  useEffect(() => { loadProducts(); }, [businessId]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await productAPI.getAll(businessId);
      setProducts(data.products || []);
      setCategories(['All', ...(data.categories || [])]);
    } catch { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await productAPI.delete(id);
      setProducts(prev => prev.filter(p => p._id !== id));
      toast.success(`${name} deleted`);
    } catch (err) { toast.error(err.message); }
  };

  const handleToggleAvailable = async (product) => {
    try {
      const updated = await productAPI.update(product._id, { isAvailable: !product.isAvailable });
      setProducts(prev => prev.map(p => p._id === product._id ? updated.product : p));
      toast.success(`${product.name} ${!product.isAvailable ? 'enabled' : 'disabled'}`);
    } catch { toast.error('Failed to update product'); }
  };

  const filtered = products.filter(p => {
    const matchCat = activeCategory === 'All' || p.category === activeCategory;
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const openAdd = () => { setEditProduct(null); setShowModal(true); };
  const openEdit = (p) => { setEditProduct(p); setShowModal(true); };

  return (
    <AppLayout title="Products">
      <div style={styles.page}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Product Catalog</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '2px' }}>{products.length} products across {categories.length - 1} categories</p>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Product</button>
        </div>

        {/* Filters */}
        <div style={styles.filtersRow}>
          <div style={styles.catTabs}>
            {categories.map(cat => (
              <button key={cat} style={{ ...styles.catTab, ...(activeCategory === cat ? styles.catTabActive : {}) }}
                onClick={() => setActiveCategory(cat)}>{cat}</button>
            ))}
          </div>
          <div style={styles.rightFilters}>
            <input style={styles.searchInput} placeholder="🔍 Search..." value={search} onChange={e => setSearch(e.target.value)} />
            <div style={styles.viewToggle}>
              <button style={{ ...styles.viewBtn, ...(view === 'grid' ? styles.viewBtnActive : {}) }} onClick={() => setView('grid')}>⊞</button>
              <button style={{ ...styles.viewBtn, ...(view === 'table' ? styles.viewBtnActive : {}) }} onClick={() => setView('table')}>☰</button>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div style={styles.statsRow}>
          {[
            { label: 'Total Products', value: products.length, color: 'var(--info)' },
            { label: 'Available', value: products.filter(p => p.isAvailable).length, color: 'var(--success)' },
            { label: 'Unavailable', value: products.filter(p => !p.isAvailable).length, color: 'var(--danger)' },
            { label: 'Featured', value: products.filter(p => p.isFeatured).length, color: 'var(--warning)' },
          ].map(s => (
            <div key={s.label} className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.4rem', fontWeight: '800', color: s.color, fontFamily: 'var(--font-display)' }}>{s.value}</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{s.label}</span>
            </div>
          ))}
        </div>

        {loading ? (
          <div style={styles.loadingGrid}>
            {Array(6).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: view === 'grid' ? '220px' : '56px', borderRadius: '12px' }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: '48px' }}>📦</div>
            <h3>No products found</h3>
            <p style={{ color: 'var(--text-muted)' }}>Add your first product to get started</p>
            <button className="btn btn-primary" onClick={openAdd}>+ Add Product</button>
          </div>
        ) : view === 'grid' ? (
          <div style={styles.productGrid}>
            {filtered.map(product => (
              <div key={product._id} style={{ ...styles.productCard, opacity: product.isAvailable ? 1 : 0.6 }}>
                <div style={styles.productImageWrap}>
                  {product.image ? (
                    <img src={product.image} alt={product.name} style={styles.productImage} />
                  ) : (
                    <div style={styles.productPlaceholder}>
                      {product.category === 'Drinks' ? '🥤' : product.category === 'Snacks' ? '🍿' : '🍽️'}
                    </div>
                  )}
                  <div style={styles.productBadges}>
                    {!product.isAvailable && <span className="badge badge-danger">Unavailable</span>}
                    {product.isFeatured && <span className="badge badge-warning">★ Featured</span>}
                    {product.animation?.enabled && <span className="badge badge-info">{product.animation.type}</span>}
                  </div>
                </div>
                <div style={styles.productBody}>
                  <div style={styles.productName}>{product.name}</div>
                  <div style={styles.productMeta}>
                    <span className="badge badge-muted">{product.category}</span>
                    {product.sku && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{product.sku}</span>}
                  </div>
                  {product.description && <p style={styles.productDesc}>{product.description}</p>}
                  <div style={styles.productFooter}>
                    <div>
                      <div style={styles.productPrice}>₦{product.price.toLocaleString()}</div>
                      {product.costPrice > 0 && (
                        <div style={styles.productCost}>Cost: ₦{product.costPrice.toLocaleString()}</div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleToggleAvailable(product)} title={product.isAvailable ? 'Disable' : 'Enable'}>
                        {product.isAvailable ? '✓' : '✗'}
                      </button>
                      <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(product)} title="Edit">✏️</button>
                      <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleDelete(product._id, product.name)} title="Delete">🗑️</button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={tStyles.table}>
              <thead>
                <tr style={tStyles.head}>
                  {['Product', 'Category', 'Price', 'Cost', 'Stock', 'Status', 'Actions'].map(h => (
                    <th key={h} style={tStyles.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => (
                  <tr key={p._id} style={tStyles.row}>
                    <td style={tStyles.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={tStyles.thumb}>
                          {p.image ? <img src={p.image} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }} /> : '🍽️'}
                        </div>
                        <div>
                          <div style={{ fontWeight: '500', fontSize: '0.9rem' }}>{p.name}</div>
                          {p.sku && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{p.sku}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={tStyles.td}><span className="badge badge-muted">{p.category}</span></td>
                    <td style={tStyles.td}><span style={{ fontWeight: '600', color: 'var(--brand-orange)' }}>₦{p.price.toLocaleString()}</span></td>
                    <td style={tStyles.td}>{p.costPrice > 0 ? `₦${p.costPrice.toLocaleString()}` : '–'}</td>
                    <td style={tStyles.td}>{p.stock} {p.unit}</td>
                    <td style={tStyles.td}>
                      <span className={`badge ${p.isAvailable ? 'badge-success' : 'badge-danger'}`}>
                        {p.isAvailable ? 'Available' : 'Unavailable'}
                      </span>
                    </td>
                    <td style={tStyles.td}>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleToggleAvailable(p)}>{p.isAvailable ? 'Disable' : 'Enable'}</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p._id, p.name)}>Del</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <ProductModal businessId={businessId} product={editProduct}
          onClose={() => { setShowModal(false); setEditProduct(null); }}
          onSaved={loadProducts} />
      )}
    </AppLayout>
  );
}

function ProductModal({ businessId, product, onClose, onSaved }) {
  const isEdit = !!product;
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    category: product?.category || '',
    price: product?.price || '',
    costPrice: product?.costPrice || '',
    sku: product?.sku || '',
    barcode: product?.barcode || '',
    unit: product?.unit || 'piece',
    stock: product?.stock || 0,
    preparationTime: product?.preparationTime || 0,
    isAvailable: product?.isAvailable ?? true,
    isFeatured: product?.isFeatured ?? false,
    image: product?.image || '',
    animation: { type: product?.animation?.type || 'none', enabled: product?.animation?.enabled ?? false },
    businessId
  });
  const [saving, setSaving] = useState(false);
  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEdit) {
        await productAPI.update(product._id, form);
        toast.success('Product updated');
      } else {
        await productAPI.create(form);
        toast.success('Product created');
      }
      onSaved();
      onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  return (
    <div style={mStyles.overlay} onClick={onClose}>
      <div style={mStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={mStyles.header}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>{isEdit ? 'Edit Product' : 'Add New Product'}</h3>
          <button style={mStyles.close} onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Product Name *</label>
              <input className="form-input" required value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Jollof Rice & Chicken" />
            </div>
            <div className="form-group">
              <label className="form-label">Category *</label>
              <input className="form-input" required value={form.category} onChange={e => set('category', e.target.value)} placeholder="e.g. Main Course" list="cats" />
              <datalist id="cats">
                {['Main Course','Soup','Swallow','Drinks','Snacks','Protein','Dessert','Appetizer'].map(c => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div className="form-group">
              <label className="form-label">Unit</label>
              <select className="form-input form-select" value={form.unit} onChange={e => set('unit', e.target.value)}>
                {UNITS.map(u => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Selling Price (₦) *</label>
              <input className="form-input" type="number" required min="0" value={form.price} onChange={e => set('price', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Cost Price (₦)</label>
              <input className="form-input" type="number" min="0" value={form.costPrice} onChange={e => set('costPrice', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">SKU</label>
              <input className="form-input" value={form.sku} onChange={e => set('sku', e.target.value)} placeholder="e.g. JRC-001" style={{ fontFamily: 'var(--font-mono)' }} />
            </div>
            <div className="form-group">
              <label className="form-label">Barcode</label>
              <input className="form-input" value={form.barcode} onChange={e => set('barcode', e.target.value)} placeholder="Scan or enter barcode" style={{ fontFamily: 'var(--font-mono)' }} />
            </div>
            <div className="form-group">
              <label className="form-label">Initial Stock</label>
              <input className="form-input" type="number" min="0" value={form.stock} onChange={e => set('stock', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Prep Time (minutes)</label>
              <input className="form-input" type="number" min="0" value={form.preparationTime} onChange={e => set('preparationTime', e.target.value)} />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Description</label>
              <textarea className="form-input" rows={2} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Short description..." style={{ resize: 'vertical' }} />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Image URL</label>
              <input className="form-input" value={form.image} onChange={e => set('image', e.target.value)} placeholder="https://..." />
            </div>
            {/* Animation */}
            <div className="form-group">
              <label className="form-label">Visual Animation</label>
              <select className="form-input form-select" value={form.animation.type}
                onChange={e => set('animation', { ...form.animation, type: e.target.value, enabled: e.target.value !== 'none' })}>
                {ANIMATIONS.map(a => <option key={a} value={a}>{a === 'none' ? 'None' : `${a.charAt(0).toUpperCase() + a.slice(1)} Effect`}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Flags</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <label style={mStyles.check}>
                  <input type="checkbox" checked={form.isAvailable} onChange={e => set('isAvailable', e.target.checked)} />
                  <span>Available for ordering</span>
                </label>
                <label style={mStyles.check}>
                  <input type="checkbox" checked={form.isFeatured} onChange={e => set('isFeatured', e.target.checked)} />
                  <span>Featured product</span>
                </label>
              </div>
            </div>
          </div>

          {/* Margin preview */}
          {form.price > 0 && form.costPrice > 0 && (
            <div style={mStyles.marginPreview}>
              <span>💡 Margin: ₦{(form.price - form.costPrice).toLocaleString()} ({(((form.price - form.costPrice) / form.price) * 100).toFixed(1)}%)</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <span className="spinner" /> : isEdit ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '16px' },
  header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.3rem' },
  filtersRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' },
  catTabs: { display: 'flex', gap: '6px', flexWrap: 'wrap' },
  catTab: { padding: '6px 14px', borderRadius: '20px', border: 'none', background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--font-body)' },
  catTabActive: { background: 'var(--brand-orange)', color: '#fff', borderColor: 'var(--brand-orange)' },
  rightFilters: { display: 'flex', gap: '8px', alignItems: 'center' },
  searchInput: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 12px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.85rem', outline: 'none' },
  viewToggle: { display: 'flex', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' },
  viewBtn: { padding: '7px 12px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '16px', fontFamily: 'var(--font-body)' },
  viewBtnActive: { background: 'var(--brand-orange)', color: '#fff' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' },
  loadingGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px' },
  productGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '14px' },
  productCard: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '14px', overflow: 'hidden', transition: 'all 150ms' },
  productImageWrap: { position: 'relative', height: '140px', background: 'var(--bg-elevated)' },
  productImage: { width: '100%', height: '100%', objectFit: 'cover' },
  productPlaceholder: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '40px' },
  productBadges: { position: 'absolute', top: '8px', left: '8px', display: 'flex', flexDirection: 'column', gap: '4px' },
  productBody: { padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' },
  productName: { fontSize: '0.9rem', fontWeight: '600', lineHeight: 1.3 },
  productMeta: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
  productDesc: { fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' },
  productFooter: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' },
  productPrice: { fontSize: '1rem', fontWeight: '700', color: 'var(--brand-orange)', fontFamily: 'var(--font-display)' },
  productCost: { fontSize: '0.7rem', color: 'var(--text-muted)' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '60px 20px', textAlign: 'center' }
};
const tStyles = {
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  head: { borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' },
  th: { padding: '11px 14px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' },
  row: { borderBottom: '1px solid var(--border)' },
  td: { padding: '10px 14px', verticalAlign: 'middle' },
  thumb: { width: '36px', height: '36px', borderRadius: '6px', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', overflow: 'hidden', flexShrink: 0 }
};
const mStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '620px', maxHeight: '90vh', overflow: 'auto' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' },
  check: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-secondary)' },
  marginPreview: { background: 'var(--success-bg)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: '8px', padding: '8px 12px', fontSize: '0.82rem', color: 'var(--success)' }
};
