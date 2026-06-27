import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { businessAPI } from '../../services/api';
import useBusinessStore from '../../context/businessStore';

const FEATURE_LIST = [
  { key: 'tables',        icon: '🪑', label: 'Table Management',     desc: 'Manage restaurant tables and floor plan' },
  { key: 'kitchen',       icon: '🍳', label: 'Kitchen Display',       desc: 'Real-time kitchen order screen' },
  { key: 'waiterCall',    icon: '🛎️', label: 'Waiter Call System',    desc: 'Customers can call waiters from tables' },
  { key: 'inventory',     icon: '📦', label: 'Inventory Management',  desc: 'Track store and kitchen inventory' },
  { key: 'recipes',       icon: '🧾', label: 'Recipe System',         desc: 'Auto-deduct ingredients when orders are placed' },
  { key: 'barcodeScanner',icon: '📷', label: 'Barcode Scanner',       desc: 'Scan product barcodes for quick lookup' },
  { key: 'qrPayment',     icon: '📱', label: 'QR Payments',           desc: 'Accept payments via QR code' },
  { key: 'multiCurrency', icon: '💱', label: 'Multi-Currency',        desc: 'Accept multiple currencies' },
  { key: 'loyaltyProgram',icon: '⭐', label: 'Loyalty Program',       desc: 'Reward returning customers' },
  { key: 'onlineOrdering',icon: '🌐', label: 'Online Ordering',       desc: 'Accept orders from website/app' },
];

export default function SettingsPage() {
  const { businessId } = useParams();
  const { updateBusiness, updateFeatures } = useBusinessStore();
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('general');
  const [generalForm, setGeneralForm] = useState({});
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [features, setFeatures] = useState({});
  const [savingFeatures, setSavingFeatures] = useState(false);

  useEffect(() => { loadBusiness(); }, [businessId]);

  const loadBusiness = async () => {
    setLoading(true);
    try {
      const data = await businessAPI.getOne(businessId);
      setBusiness(data.business);
      setGeneralForm({
        name: data.business.name,
        phone: data.business.phone || '',
        email: data.business.email || '',
        currency: data.business.currency || 'NGN',
        taxRate: data.business.taxRate || 0,
        address: data.business.address || {},
        settings: data.business.settings || {}
      });
      setFeatures(data.business.features || {});
    } catch { toast.error('Failed to load business settings'); }
    finally { setLoading(false); }
  };

  const handleSaveGeneral = async (e) => {
    e.preventDefault(); setSavingGeneral(true);
    try {
      await updateBusiness(businessId, generalForm);
      toast.success('Settings saved');
    } catch (err) { toast.error(err.message); }
    finally { setSavingGeneral(false); }
  };

  const handleToggleFeature = async (key) => {
    const updated = { ...features, [key]: !features[key] };
    setFeatures(updated);
    try {
      await updateFeatures(businessId, updated);
      toast.success(`${key} ${updated[key] ? 'enabled' : 'disabled'}`);
    } catch (err) {
      setFeatures(features); // revert
      toast.error(err.message);
    }
  };

  const TABS = [
    { key: 'general', icon: '⚙️', label: 'General' },
    { key: 'features', icon: '🔧', label: 'Features' },
    { key: 'receipt', icon: '🧾', label: 'Receipt' },
    { key: 'danger', icon: '⚠️', label: 'Danger Zone' },
  ];

  if (loading) return (
    <AppLayout title="Settings">
      <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
        <div className="spinner spinner-lg" />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout title="Settings">
      <div style={styles.page}>
        <h2 style={styles.title}>Business Settings</h2>

        <div style={styles.layout}>
          {/* Sidebar tabs */}
          <div style={styles.tabSidebar}>
            {TABS.map(tab => (
              <button key={tab.key} style={{ ...styles.sideTab, ...(activeTab === tab.key ? styles.sideTabActive : {}) }}
                onClick={() => setActiveTab(tab.key)}>
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Content */}
          <div style={styles.content}>
            {/* General Settings */}
            {activeTab === 'general' && (
              <div className="card">
                <h3 style={styles.sectionTitle}>General Information</h3>
                <form onSubmit={handleSaveGeneral} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label className="form-label">Business Name</label>
                      <input className="form-input" value={generalForm.name || ''} onChange={e => setGeneralForm(f => ({ ...f, name: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Phone</label>
                      <input className="form-input" value={generalForm.phone || ''} onChange={e => setGeneralForm(f => ({ ...f, phone: e.target.value }))} placeholder="+234..." />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Email</label>
                      <input className="form-input" type="email" value={generalForm.email || ''} onChange={e => setGeneralForm(f => ({ ...f, email: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Currency</label>
                      <select className="form-input form-select" value={generalForm.currency || 'NGN'} onChange={e => setGeneralForm(f => ({ ...f, currency: e.target.value }))}>
                        {[['NGN','NGN (₦)'],['USD','USD ($)'],['GBP','GBP (£)'],['EUR','EUR (€)'],['GHS','GHS (₵)'],['KES','KES (KSh)']].map(([v,l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Tax Rate (%)</label>
                      <input className="form-input" type="number" min="0" max="100" step="0.5" value={generalForm.taxRate || 0} onChange={e => setGeneralForm(f => ({ ...f, taxRate: e.target.value }))} />
                    </div>
                  </div>

                  <div className="divider" />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--text-secondary)' }}>Address</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    {[['street','Street Address','span 2'],['city','City',''],['state','State',''],['country','Country',''],['zipCode','ZIP / Postal Code','']].map(([key, label, col]) => (
                      <div key={key} className="form-group" style={col ? { gridColumn: col } : {}}>
                        <label className="form-label">{label}</label>
                        <input className="form-input" value={generalForm.address?.[key] || ''}
                          onChange={e => setGeneralForm(f => ({ ...f, address: { ...f.address, [key]: e.target.value } }))} />
                      </div>
                    ))}
                  </div>

                  <div className="divider" />
                  <h4 style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--text-secondary)' }}>POS Settings</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label className="form-label">Low Stock Alert Level</label>
                      <input className="form-input" type="number" min="0" value={generalForm.settings?.lowStockThreshold || 10}
                        onChange={e => setGeneralForm(f => ({ ...f, settings: { ...f.settings, lowStockThreshold: e.target.value } }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Primary Brand Color</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input type="color" value={generalForm.settings?.primaryColor || '#FF6B35'}
                          onChange={e => setGeneralForm(f => ({ ...f, settings: { ...f.settings, primaryColor: e.target.value } }))}
                          style={{ width: '48px', height: '38px', borderRadius: '6px', border: '1px solid var(--border)', padding: '2px', background: 'none', cursor: 'pointer' }} />
                        <input className="form-input" value={generalForm.settings?.primaryColor || '#FF6B35'} style={{ fontFamily: 'var(--font-mono)' }}
                          onChange={e => setGeneralForm(f => ({ ...f, settings: { ...f.settings, primaryColor: e.target.value } }))} />
                      </div>
                    </div>
                    <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {[
                        ['autoDeductInventory', 'Auto-deduct inventory when order is placed'],
                        ['requireTableForOrder', 'Require table selection for dine-in orders'],
                      ].map(([key, label]) => (
                        <label key={key} style={styles.checkRow}>
                          <input type="checkbox" checked={!!generalForm.settings?.[key]}
                            onChange={e => setGeneralForm(f => ({ ...f, settings: { ...f.settings, [key]: e.target.checked } }))} />
                          <span style={{ fontSize: '0.875rem' }}>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-primary" disabled={savingGeneral}>
                      {savingGeneral ? <span className="spinner" /> : '💾 Save Settings'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Feature toggles */}
            {activeTab === 'features' && (
              <div className="card">
                <h3 style={styles.sectionTitle}>Feature Toggles</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '20px' }}>
                  Enable or disable features based on your business type. Changes take effect immediately.
                </p>
                <div style={styles.featureList}>
                  {FEATURE_LIST.map(feat => (
                    <div key={feat.key} style={styles.featureRow}>
                      <div style={styles.featureInfo}>
                        <span style={{ fontSize: '20px' }}>{feat.icon}</span>
                        <div>
                          <div style={styles.featName}>{feat.label}</div>
                          <div style={styles.featDesc}>{feat.desc}</div>
                        </div>
                      </div>
                      <button
                        style={{ ...styles.toggle, background: features[feat.key] ? 'var(--success)' : 'var(--bg-elevated)', border: `1px solid ${features[feat.key] ? 'var(--success)' : 'var(--border)'}` }}
                        onClick={() => handleToggleFeature(feat.key)}>
                        <div style={{ ...styles.toggleThumb, transform: features[feat.key] ? 'translateX(20px)' : 'translateX(0)' }} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Receipt settings */}
            {activeTab === 'receipt' && (
              <div className="card">
                <h3 style={styles.sectionTitle}>Receipt Customization</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Receipt Header</label>
                    <textarea className="form-input" rows={3} style={{ resize: 'vertical' }}
                      placeholder="Text shown at the top of receipt (business name, address, etc.)"
                      value={generalForm.settings?.receiptHeader || ''}
                      onChange={e => setGeneralForm(f => ({ ...f, settings: { ...f.settings, receiptHeader: e.target.value } }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Receipt Footer</label>
                    <textarea className="form-input" rows={3} style={{ resize: 'vertical' }}
                      placeholder="Thank you message, social handles, etc."
                      value={generalForm.settings?.receiptFooter || ''}
                      onChange={e => setGeneralForm(f => ({ ...f, settings: { ...f.settings, receiptFooter: e.target.value } }))} />
                  </div>
                  {/* Receipt preview */}
                  <div style={styles.receiptPreview}>
                    <div style={styles.receiptHeader}>{generalForm.settings?.receiptHeader || business?.name || 'Business Name'}</div>
                    <div style={styles.receiptDivider}>- - - - - - - - - -</div>
                    <div style={styles.receiptItem}><span>Jollof Rice × 2</span><span>₦5,000</span></div>
                    <div style={styles.receiptItem}><span>Chapman × 1</span><span>₦800</span></div>
                    <div style={styles.receiptDivider}>- - - - - - - - - -</div>
                    <div style={{ ...styles.receiptItem, fontWeight: 700 }}><span>TOTAL</span><span>₦5,800</span></div>
                    <div style={styles.receiptDivider}>- - - - - - - - - -</div>
                    <div style={styles.receiptFooter}>{generalForm.settings?.receiptFooter || 'Thank you for your business!'}</div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button className="btn btn-primary" onClick={handleSaveGeneral} disabled={savingGeneral}>
                      {savingGeneral ? <span className="spinner" /> : '💾 Save Receipt Settings'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Danger zone */}
            {activeTab === 'danger' && (
              <div className="card" style={{ borderColor: 'rgba(239,68,68,0.3)' }}>
                <h3 style={{ ...styles.sectionTitle, color: 'var(--danger)' }}>⚠️ Danger Zone</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '20px' }}>
                  Actions here are irreversible. Please be absolutely certain before proceeding.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={styles.dangerRow}>
                    <div>
                      <div style={styles.dangerLabel}>Clear All Orders</div>
                      <div style={styles.dangerDesc}>Permanently delete all order history for this business</div>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={() => toast.error('Contact support to clear order history')}>
                      Clear Orders
                    </button>
                  </div>
                  <div style={styles.dangerRow}>
                    <div>
                      <div style={styles.dangerLabel}>Reset Inventory</div>
                      <div style={styles.dangerDesc}>Set all inventory quantities back to zero</div>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={() => toast.error('Contact support to reset inventory')}>
                      Reset Inventory
                    </button>
                  </div>
                  <div style={styles.dangerRow}>
                    <div>
                      <div style={styles.dangerLabel}>Delete Business</div>
                      <div style={styles.dangerDesc}>Permanently delete this business and all its data</div>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={() => toast.error('Contact support to delete business')}>
                      Delete Business
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: '20px' },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.3rem' },
  layout: { display: 'flex', gap: '20px', alignItems: 'flex-start' },
  tabSidebar: { width: '180px', flexShrink: 0, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '14px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '2px' },
  sideTab: { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '8px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.875rem', fontFamily: 'var(--font-body)', textAlign: 'left' },
  sideTabActive: { background: 'rgba(255,107,53,0.12)', color: 'var(--brand-orange)' },
  content: { flex: 1, minWidth: 0 },
  sectionTitle: { fontFamily: 'var(--font-display)', fontSize: '1.1rem', marginBottom: '16px' },
  checkRow: { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px 0' },
  featureList: { display: 'flex', flexDirection: 'column', gap: '1px' },
  featureRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--border)' },
  featureInfo: { display: 'flex', alignItems: 'center', gap: '12px' },
  featName: { fontSize: '0.9rem', fontWeight: '500' },
  featDesc: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' },
  toggle: { width: '44px', height: '24px', borderRadius: '12px', cursor: 'pointer', position: 'relative', transition: 'all 200ms', flexShrink: 0 },
  toggleThumb: { position: 'absolute', top: '3px', left: '3px', width: '18px', height: '18px', borderRadius: '50%', background: '#fff', transition: 'transform 200ms', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' },
  receiptPreview: { background: '#fff', color: '#000', borderRadius: '10px', padding: '16px', fontFamily: 'monospace', fontSize: '0.8rem', textAlign: 'center', border: '1px solid #ddd', maxWidth: '280px', margin: '0 auto' },
  receiptHeader: { fontWeight: '700', marginBottom: '8px', fontSize: '0.9rem' },
  receiptDivider: { margin: '8px 0', color: '#888' },
  receiptItem: { display: 'flex', justifyContent: 'space-between', margin: '4px 0' },
  receiptFooter: { marginTop: '8px', color: '#666', fontSize: '0.75rem' },
  dangerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: 'var(--danger-bg)', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.15)', gap: '12px' },
  dangerLabel: { fontWeight: '500', fontSize: '0.875rem', color: 'var(--danger)' },
  dangerDesc: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }
};
