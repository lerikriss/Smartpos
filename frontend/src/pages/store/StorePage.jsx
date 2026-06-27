import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { inventoryAPI, transferAPI } from '../../services/api';

const TABS = ['Store Inventory', 'Kitchen Inventory', 'Transfers'];

export default function StorePage() {
  const { businessId } = useParams();
  const [activeTab, setActiveTab] = useState(0);
  const [storeItems, setStoreItems] = useState([]);
  const [kitchenItems, setKitchenItems] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(null); // 'addStore' | 'addKitchen' | 'restock' | 'transfer' | 'waste'
  const [selectedItem, setSelectedItem] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => { loadAll(); }, [businessId]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [store, kitchen, trans] = await Promise.all([
        inventoryAPI.getStore(businessId),
        inventoryAPI.getKitchen(businessId),
        transferAPI.getAll(businessId)
      ]);
      setStoreItems(store.items || []);
      setKitchenItems(kitchen.items || []);
      setTransfers(trans.transfers || []);
    } catch (err) { toast.error('Failed to load inventory'); }
    finally { setLoading(false); }
  };

  const filteredStore = storeItems.filter(i => !search || i.name.toLowerCase().includes(search.toLowerCase()));
  const filteredKitchen = kitchenItems.filter(i => !search || i.name.toLowerCase().includes(search.toLowerCase()));
  const lowStock = storeItems.filter(i => i.quantityInStock <= i.reorderLevel);

  return (
    <AppLayout title="Store & Inventory">
      <div style={styles.page}>
        {/* Alert: low stock */}
        {lowStock.length > 0 && (
          <div style={styles.alert}>
            <span>⚠️</span>
            <span><strong>{lowStock.length}</strong> item{lowStock.length > 1 ? 's are' : ' is'} low on stock: {lowStock.slice(0, 3).map(i => i.name).join(', ')}{lowStock.length > 3 ? '...' : ''}</span>
          </div>
        )}

        {/* Stats */}
        <div style={styles.statsRow}>
          <StatChip icon="📦" label="Store Items" value={storeItems.length} color="var(--info)" />
          <StatChip icon="🍳" label="Kitchen Items" value={kitchenItems.length} color="var(--success)" />
          <StatChip icon="⚠️" label="Low Stock" value={lowStock.length} color="var(--danger)" />
          <StatChip icon="🔄" label="Transfers" value={transfers.length} color="var(--warning)" />
        </div>

        {/* Tabs & actions */}
        <div style={styles.tabBar}>
          <div style={styles.tabs}>
            {TABS.map((tab, i) => (
              <button key={tab} style={{ ...styles.tab, ...(activeTab === i ? styles.tabActive : {}) }}
                onClick={() => setActiveTab(i)}>{tab}</button>
            ))}
          </div>
          <div style={styles.actions}>
            <input style={styles.searchInput} placeholder="🔍 Search items..." value={search}
              onChange={e => setSearch(e.target.value)} />
            {activeTab === 0 && <button className="btn btn-primary btn-sm" onClick={() => setShowModal('addStore')}>+ Add Item</button>}
            {activeTab === 1 && <button className="btn btn-primary btn-sm" onClick={() => setShowModal('addKitchen')}>+ Add Item</button>}
            {activeTab === 2 && <button className="btn btn-primary btn-sm" onClick={() => setShowModal('transfer')}>+ New Transfer</button>}
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
            <div className="spinner spinner-lg" />
          </div>
        ) : (
          <>
            {/* Store Inventory */}
            {activeTab === 0 && (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <table style={tStyles.table}>
                  <thead>
                    <tr style={tStyles.head}>
                      <th style={tStyles.th}>Item</th>
                      <th style={tStyles.th}>Category</th>
                      <th style={tStyles.th}>In Stock</th>
                      <th style={tStyles.th}>Reorder Level</th>
                      <th style={tStyles.th}>Cost Price</th>
                      <th style={tStyles.th}>Status</th>
                      <th style={tStyles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStore.map(item => {
                      const isLow = item.quantityInStock <= item.reorderLevel;
                      const isOut = item.quantityInStock === 0;
                      return (
                        <tr key={item._id} style={tStyles.row}>
                          <td style={tStyles.td}>
                            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>{item.name}</div>
                            {item.sku && <div style={tStyles.sub}>{item.sku}</div>}
                          </td>
                          <td style={tStyles.td}><span className="badge badge-muted">{item.category}</span></td>
                          <td style={tStyles.td}>
                            <span style={{ color: isOut ? 'var(--danger)' : isLow ? 'var(--warning)' : 'var(--success)', fontWeight: '600' }}>
                              {item.quantityInStock} {item.unit}
                            </span>
                          </td>
                          <td style={tStyles.td}>{item.reorderLevel} {item.unit}</td>
                          <td style={tStyles.td}>₦{item.costPrice.toLocaleString()}</td>
                          <td style={tStyles.td}>
                            <span className={`badge ${isOut ? 'badge-danger' : isLow ? 'badge-warning' : 'badge-success'}`}>
                              {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                            </span>
                          </td>
                          <td style={tStyles.td}>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedItem(item); setShowModal('restock'); }}>📦 Restock</button>
                              <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedItem(item); setShowModal('waste'); }}>🗑️ Waste</button>
                              <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedItem(item); setShowModal('transfer'); }}>🔄 Transfer</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredStore.length === 0 && (
                  <div style={tStyles.empty}>No store items found. Add your first inventory item.</div>
                )}
              </div>
            )}

            {/* Kitchen Inventory */}
            {activeTab === 1 && (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <table style={tStyles.table}>
                  <thead>
                    <tr style={tStyles.head}>
                      <th style={tStyles.th}>Item</th>
                      <th style={tStyles.th}>Available</th>
                      <th style={tStyles.th}>Used (Total)</th>
                      <th style={tStyles.th}>Wasted</th>
                      <th style={tStyles.th}>Reorder Level</th>
                      <th style={tStyles.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredKitchen.map(item => {
                      const isLow = item.quantityAvailable <= item.reorderLevel;
                      return (
                        <tr key={item._id} style={tStyles.row}>
                          <td style={tStyles.td}>
                            <div style={{ fontWeight: '600' }}>{item.name}</div>
                            <div style={tStyles.sub}>{item.unit}</div>
                          </td>
                          <td style={tStyles.td}>
                            <span style={{ color: isLow ? 'var(--warning)' : 'var(--success)', fontWeight: '600' }}>
                              {item.quantityAvailable} {item.unit}
                            </span>
                          </td>
                          <td style={tStyles.td}>{item.quantityUsed} {item.unit}</td>
                          <td style={tStyles.td}>{item.quantityWasted} {item.unit}</td>
                          <td style={tStyles.td}>{item.reorderLevel} {item.unit}</td>
                          <td style={tStyles.td}>
                            <span className={`badge ${isLow ? 'badge-warning' : 'badge-success'}`}>
                              {isLow ? 'Low' : 'OK'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredKitchen.length === 0 && (
                  <div style={tStyles.empty}>No kitchen items. Add items or make a transfer from store.</div>
                )}
              </div>
            )}

            {/* Transfers */}
            {activeTab === 2 && (
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <table style={tStyles.table}>
                  <thead>
                    <tr style={tStyles.head}>
                      <th style={tStyles.th}>Date</th>
                      <th style={tStyles.th}>Store Item</th>
                      <th style={tStyles.th}>Kitchen Item</th>
                      <th style={tStyles.th}>Quantity</th>
                      <th style={tStyles.th}>Transferred By</th>
                      <th style={tStyles.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transfers.map(t => (
                      <tr key={t._id} style={tStyles.row}>
                        <td style={tStyles.td}>{new Date(t.createdAt).toLocaleDateString()}</td>
                        <td style={tStyles.td}>{t.storeItem?.name}</td>
                        <td style={tStyles.td}>{t.kitchenItem?.name}</td>
                        <td style={tStyles.td}><strong>{t.quantity} {t.unit}</strong></td>
                        <td style={tStyles.td}>{t.transferredBy?.name}</td>
                        <td style={tStyles.td}><span className="badge badge-success">{t.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {transfers.length === 0 && (
                  <div style={tStyles.empty}>No transfers recorded yet.</div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modals */}
      {showModal === 'addStore' && <AddStoreItemModal businessId={businessId} onClose={() => setShowModal(null)} onDone={loadAll} />}
      {showModal === 'addKitchen' && <AddKitchenItemModal businessId={businessId} onClose={() => setShowModal(null)} onDone={loadAll} />}
      {showModal === 'restock' && selectedItem && <RestockModal item={selectedItem} onClose={() => setShowModal(null)} onDone={loadAll} />}
      {showModal === 'waste' && selectedItem && <WasteModal item={selectedItem} onClose={() => setShowModal(null)} onDone={loadAll} />}
      {showModal === 'transfer' && <TransferModal businessId={businessId} storeItems={storeItems} kitchenItems={kitchenItems} selectedStore={selectedItem} onClose={() => { setShowModal(null); setSelectedItem(null); }} onDone={loadAll} />}
    </AppLayout>
  );
}

function StatChip({ icon, label, value, color }) {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 18px' }}>
      <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: color + '1A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>{icon}</div>
      <div>
        <div style={{ fontSize: '1.3rem', fontWeight: '700', fontFamily: 'var(--font-display)', color }}>{value}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{label}</div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div style={mStyles.overlay} onClick={onClose}>
      <div style={mStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={mStyles.header}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>{title}</h3>
          <button style={mStyles.close} onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AddStoreItemModal({ businessId, onClose, onDone }) {
  const [form, setForm] = useState({ name: '', category: 'General', unit: 'piece', quantityInStock: 0, reorderLevel: 10, costPrice: 0, businessId });
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await inventoryAPI.createStore(form); toast.success('Item added'); onDone(); onClose(); }
    catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title="Add Store Item" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div className="form-group"><label className="form-label">Name</label><input className="form-input" required value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
          <div className="form-group"><label className="form-label">Category</label><input className="form-input" value={form.category} onChange={e => setForm({...form, category: e.target.value})} /></div>
          <div className="form-group"><label className="form-label">Unit</label>
            <select className="form-input form-select" value={form.unit} onChange={e => setForm({...form, unit: e.target.value})}>
              {['piece','kg','g','litre','ml','pack','dozen','bottle','bag','carton'].map(u => <option key={u}>{u}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Quantity in Stock</label><input className="form-input" type="number" min="0" value={form.quantityInStock} onChange={e => setForm({...form, quantityInStock: e.target.value})} /></div>
          <div className="form-group"><label className="form-label">Reorder Level</label><input className="form-input" type="number" min="0" value={form.reorderLevel} onChange={e => setForm({...form, reorderLevel: e.target.value})} /></div>
          <div className="form-group"><label className="form-label">Cost Price (₦)</label><input className="form-input" type="number" min="0" value={form.costPrice} onChange={e => setForm({...form, costPrice: e.target.value})} /></div>
        </div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : 'Add Item'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AddKitchenItemModal({ businessId, onClose, onDone }) {
  const [form, setForm] = useState({ name: '', unit: 'piece', quantityAvailable: 0, reorderLevel: 5, businessId });
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await inventoryAPI.createKitchen(form); toast.success('Kitchen item added'); onDone(); onClose(); }
    catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title="Add Kitchen Item" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div className="form-group"><label className="form-label">Name</label><input className="form-input" required value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
          <div className="form-group"><label className="form-label">Unit</label>
            <select className="form-input form-select" value={form.unit} onChange={e => setForm({...form, unit: e.target.value})}>
              {['piece','kg','g','litre','ml','pack'].map(u => <option key={u}>{u}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Initial Quantity</label><input className="form-input" type="number" min="0" value={form.quantityAvailable} onChange={e => setForm({...form, quantityAvailable: e.target.value})} /></div>
          <div className="form-group"><label className="form-label">Reorder Level</label><input className="form-input" type="number" min="0" value={form.reorderLevel} onChange={e => setForm({...form, reorderLevel: e.target.value})} /></div>
        </div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : 'Add Item'}</button>
        </div>
      </form>
    </Modal>
  );
}

function RestockModal({ item, onClose, onDone }) {
  const [qty, setQty] = useState('');
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await inventoryAPI.restock(item._id, { quantity: qty }); toast.success(`${item.name} restocked`); onDone(); onClose(); }
    catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title={`Restock: ${item.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ background: 'var(--bg-elevated)', padding: '12px', borderRadius: '8px', fontSize: '0.85rem' }}>
          Current stock: <strong>{item.quantityInStock} {item.unit}</strong>
        </div>
        <div className="form-group">
          <label className="form-label">Quantity to Add ({item.unit})</label>
          <input className="form-input" type="number" min="1" required value={qty} onChange={e => setQty(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-success" disabled={saving}>{saving ? <span className="spinner" /> : '+ Restock'}</button>
        </div>
      </form>
    </Modal>
  );
}

function WasteModal({ item, onClose, onDone }) {
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await inventoryAPI.recordWaste(item._id, { quantity: qty, reason }); toast.success('Waste recorded'); onDone(); onClose(); }
    catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  return (
    <Modal title={`Record Waste: ${item.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ background: 'var(--danger-bg)', padding: '12px', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--danger)' }}>
          Current stock: <strong>{item.quantityInStock} {item.unit}</strong>
        </div>
        <div className="form-group"><label className="form-label">Quantity Wasted</label><input className="form-input" type="number" min="1" max={item.quantityInStock} required value={qty} onChange={e => setQty(e.target.value)} /></div>
        <div className="form-group"><label className="form-label">Reason</label><input className="form-input" placeholder="e.g. expired, spoiled" value={reason} onChange={e => setReason(e.target.value)} /></div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-danger" disabled={saving}>{saving ? <span className="spinner" /> : 'Record Waste'}</button>
        </div>
      </form>
    </Modal>
  );
}

function TransferModal({ businessId, storeItems, kitchenItems, selectedStore, onClose, onDone }) {
  const [form, setForm] = useState({ storeItemId: selectedStore?._id || '', kitchenItemId: '', quantity: '', notes: '', businessId });
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await transferAPI.create(form); toast.success('Transfer completed'); onDone(); onClose(); }
    catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };
  const selStore = storeItems.find(i => i._id === form.storeItemId);
  return (
    <Modal title="Transfer: Store → Kitchen" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="form-group">
          <label className="form-label">From (Store Item)</label>
          <select className="form-input form-select" required value={form.storeItemId} onChange={e => setForm({...form, storeItemId: e.target.value})}>
            <option value="">Select store item...</option>
            {storeItems.map(i => <option key={i._id} value={i._id}>{i.name} ({i.quantityInStock} {i.unit})</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">To (Kitchen Item)</label>
          <select className="form-input form-select" required value={form.kitchenItemId} onChange={e => setForm({...form, kitchenItemId: e.target.value})}>
            <option value="">Select kitchen item...</option>
            {kitchenItems.map(i => <option key={i._id} value={i._id}>{i.name} ({i.quantityAvailable} {i.unit})</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Quantity {selStore ? `(max: ${selStore.quantityInStock} ${selStore.unit})` : ''}</label>
          <input className="form-input" type="number" min="0.01" step="0.01" required value={form.quantity}
            max={selStore?.quantityInStock} onChange={e => setForm({...form, quantity: e.target.value})} />
        </div>
        <div className="form-group"><label className="form-label">Notes (optional)</label><input className="form-input" placeholder="Transfer notes..." value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" /> : '🔄 Transfer'}</button>
        </div>
      </form>
    </Modal>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '16px' },
  alert: { display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--warning-bg)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '10px', padding: '12px 16px', color: 'var(--warning)', fontSize: '0.875rem' },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' },
  tabBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' },
  tabs: { display: 'flex', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '4px', gap: '2px' },
  tab: { padding: '7px 16px', borderRadius: '7px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '500', fontFamily: 'var(--font-body)', whiteSpace: 'nowrap' },
  tabActive: { background: 'var(--brand-orange)', color: '#fff' },
  actions: { display: 'flex', gap: '8px', alignItems: 'center' },
  searchInput: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px 12px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.85rem', outline: 'none' }
};

const tStyles = {
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  head: { borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' },
  th: { padding: '12px 16px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' },
  row: { borderBottom: '1px solid var(--border)', transition: 'background 150ms' },
  td: { padding: '12px 16px', color: 'var(--text-primary)', verticalAlign: 'middle' },
  sub: { fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px', fontFamily: 'var(--font-mono)' },
  empty: { padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }
};

const mStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '24px', width: '100%', maxWidth: '520px', maxHeight: '85vh', overflow: 'auto' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }
};
