import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { tableAPI } from '../../services/api';
import { getSocket } from '../../services/socket';

const STATUS_CFG = {
  free:     { color: '#22C55E', bg: 'rgba(34,197,94,0.12)',   label: 'Free',     icon: '🟢' },
  occupied: { color: '#EF4444', bg: 'rgba(239,68,68,0.12)',   label: 'Occupied', icon: '🔴' },
  reserved: { color: '#F59E0B', bg: 'rgba(245,158,11,0.12)',  label: 'Reserved', icon: '🟡' },
  cleaning: { color: '#3B82F6', bg: 'rgba(59,130,246,0.12)',  label: 'Cleaning', icon: '🔵' },
};

export default function TablesPage() {
  const { businessId } = useParams();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('grid');  // grid | list
  const [showModal, setShowModal] = useState(false);
  const [editTable, setEditTable] = useState(null);
  const [filterSection, setFilterSection] = useState('All');

  useEffect(() => {
    loadTables();
    const socket = getSocket();
    if (socket) {
      socket.on('table_update', ({ tableId, status }) => {
        setTables(prev => prev.map(t => t._id === tableId ? { ...t, status } : t));
      });
      return () => socket.off('table_update');
    }
  }, [businessId]);

  const loadTables = async () => {
    setLoading(true);
    try {
      const data = await tableAPI.getAll(businessId);
      setTables(data.tables || []);
    } catch { toast.error('Failed to load tables'); }
    finally { setLoading(false); }
  };

  const handleStatusChange = async (tableId, status) => {
    try {
      await tableAPI.updateStatus(tableId, { status });
      setTables(prev => prev.map(t => t._id === tableId ? { ...t, status } : t));
      toast.success('Table status updated');
    } catch { toast.error('Failed to update status'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this table?')) return;
    try {
      await tableAPI.delete(id);
      setTables(prev => prev.filter(t => t._id !== id));
      toast.success('Table removed');
    } catch { toast.error('Failed to remove table'); }
  };

  const sections = ['All', ...new Set(tables.map(t => t.section))];
  const filtered = tables.filter(t => filterSection === 'All' || t.section === filterSection);

  const counts = {
    free: tables.filter(t => t.status === 'free').length,
    occupied: tables.filter(t => t.status === 'occupied').length,
    reserved: tables.filter(t => t.status === 'reserved').length,
    cleaning: tables.filter(t => t.status === 'cleaning').length,
  };

  const openAdd = () => { setEditTable(null); setShowModal(true); };
  const openEdit = (t) => { setEditTable(t); setShowModal(true); };

  return (
    <AppLayout title="Tables">
      <div style={styles.page}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Table Management</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '2px' }}>{tables.length} tables configured</p>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Table</button>
        </div>

        {/* Status summary cards */}
        <div style={styles.statsRow}>
          {Object.entries(STATUS_CFG).map(([key, cfg]) => (
            <div key={key} className="card" style={{ ...styles.statCard, borderColor: cfg.color + '30' }}>
              <span style={{ fontSize: '22px' }}>{cfg.icon}</span>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: '800', fontFamily: 'var(--font-display)', color: cfg.color }}>{counts[key]}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{cfg.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Section filter + view toggle */}
        <div style={styles.toolBar}>
          <div style={styles.sectionTabs}>
            {sections.map(s => (
              <button key={s} style={{ ...styles.sectionTab, ...(filterSection === s ? styles.sectionTabActive : {}) }}
                onClick={() => setFilterSection(s)}>{s}</button>
            ))}
          </div>
          <div style={styles.viewToggle}>
            <button style={{ ...styles.viewBtn, ...(view === 'grid' ? styles.viewBtnActive : {}) }} onClick={() => setView('grid')}>⊞ Floor Plan</button>
            <button style={{ ...styles.viewBtn, ...(view === 'list' ? styles.viewBtnActive : {}) }} onClick={() => setView('list')}>☰ List</button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
            {Array(8).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: '140px', borderRadius: '14px' }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: '48px' }}>🪑</div>
            <h3>No tables configured</h3>
            <p style={{ color: 'var(--text-muted)' }}>Add tables to manage your restaurant floor</p>
            <button className="btn btn-primary" onClick={openAdd}>+ Add Table</button>
          </div>
        ) : view === 'grid' ? (
          /* Floor plan grid view */
          <div>
            {sections.filter(s => s !== 'All' && (filterSection === 'All' || s === filterSection)).map(section => (
              <div key={section} style={styles.sectionBlock}>
                <div style={styles.sectionLabel}>{section}</div>
                <div style={styles.tableGrid}>
                  {filtered.filter(t => t.section === section).map(table => {
                    const cfg = STATUS_CFG[table.status] || STATUS_CFG.free;
                    return (
                      <div key={table._id} style={{ ...styles.tableCard, background: cfg.bg, borderColor: cfg.color + '50' }}>
                        <div style={styles.tableTop}>
                          <span style={{ fontSize: '20px' }}>{cfg.icon}</span>
                          <div style={styles.tableActions}>
                            <button style={styles.tableActionBtn} onClick={() => openEdit(table)} title="Edit">✏️</button>
                            <button style={styles.tableActionBtn} onClick={() => handleDelete(table._id)} title="Delete">🗑️</button>
                          </div>
                        </div>
                        <div style={{ ...styles.tableNum, color: cfg.color }}>T{table.number}</div>
                        {table.name && <div style={styles.tableName}>{table.name}</div>}
                        <div style={styles.tableCap}>👥 {table.capacity} seats</div>
                        {table.currentOrder && (
                          <div style={styles.tableOrderInfo}>
                            Order #{table.currentOrder.orderNumber?.split('-').pop()}
                          </div>
                        )}
                        {/* Status quick-change */}
                        <select style={{ ...styles.tableStatusSelect, color: cfg.color }}
                          value={table.status}
                          onChange={e => handleStatusChange(table._id, e.target.value)}>
                          {Object.entries(STATUS_CFG).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                  {/* Add table slot */}
                  <div style={styles.addTableSlot} onClick={openAdd}>
                    <span style={{ fontSize: '20px', color: 'var(--text-muted)' }}>+</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Add Table</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* List view */
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={tStyles.table}>
              <thead>
                <tr style={tStyles.head}>
                  {['Number', 'Name', 'Section', 'Capacity', 'Status', 'Current Order', 'Actions'].map(h => (
                    <th key={h} style={tStyles.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(table => {
                  const cfg = STATUS_CFG[table.status] || STATUS_CFG.free;
                  return (
                    <tr key={table._id} style={tStyles.row}>
                      <td style={tStyles.td}><span style={{ fontWeight: '700', fontFamily: 'var(--font-mono)' }}>T{table.number}</span></td>
                      <td style={tStyles.td}>{table.name || '–'}</td>
                      <td style={tStyles.td}><span className="badge badge-muted">{table.section}</span></td>
                      <td style={tStyles.td}>{table.capacity} seats</td>
                      <td style={tStyles.td}>
                        <span style={{ color: cfg.color, fontWeight: '600', fontSize: '0.85rem' }}>
                          {cfg.icon} {cfg.label}
                        </span>
                      </td>
                      <td style={tStyles.td}>
                        {table.currentOrder ? (
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--brand-orange)' }}>
                            #{table.currentOrder.orderNumber?.split('-').pop()}
                          </span>
                        ) : '–'}
                      </td>
                      <td style={tStyles.td}>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <select style={tStyles.select} value={table.status}
                            onChange={e => handleStatusChange(table._id, e.target.value)}>
                            {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                          </select>
                          <button className="btn btn-ghost btn-sm" onClick={() => openEdit(table)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(table._id)}>Del</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <TableModal businessId={businessId} table={editTable}
          onClose={() => { setShowModal(false); setEditTable(null); }}
          onSaved={loadTables} />
      )}
    </AppLayout>
  );
}

function TableModal({ businessId, table, onClose, onSaved }) {
  const isEdit = !!table;
  const [form, setForm] = useState({
    number: table?.number || '',
    name: table?.name || '',
    capacity: table?.capacity || 4,
    section: table?.section || 'Main',
    businessId
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      if (isEdit) { await tableAPI.update(table._id, form); toast.success('Table updated'); }
      else { await tableAPI.create(form); toast.success('Table added'); }
      onSaved(); onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  return (
    <div style={mStyles.overlay} onClick={onClose}>
      <div style={mStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={mStyles.header}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>{isEdit ? 'Edit Table' : 'Add New Table'}</h3>
          <button style={mStyles.close} onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Table Number *</label>
              <input className="form-input" required value={form.number} onChange={e => setForm(f => ({ ...f, number: e.target.value }))} placeholder="e.g. 1, VIP-1, BAR-A" />
            </div>
            <div className="form-group">
              <label className="form-label">Display Name</label>
              <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Window Seat" />
            </div>
            <div className="form-group">
              <label className="form-label">Seating Capacity</label>
              <input className="form-input" type="number" min="1" max="50" value={form.capacity} onChange={e => setForm(f => ({ ...f, capacity: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Section</label>
              <input className="form-input" value={form.section} onChange={e => setForm(f => ({ ...f, section: e.target.value }))} placeholder="e.g. Indoor, Outdoor, VIP" list="sections" />
              <datalist id="sections">
                {['Main', 'Indoor', 'Outdoor', 'VIP', 'Bar', 'Rooftop', 'Garden'].map(s => <option key={s} value={s} />)}
              </datalist>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', paddingTop: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <span className="spinner" /> : isEdit ? 'Save Changes' : 'Add Table'}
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
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' },
  statCard: { display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', borderWidth: '1px', borderStyle: 'solid' },
  toolBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' },
  sectionTabs: { display: 'flex', gap: '6px', flexWrap: 'wrap' },
  sectionTab: { padding: '6px 14px', borderRadius: '20px', border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'var(--font-body)' },
  sectionTabActive: { background: 'var(--brand-orange)', color: '#fff', borderColor: 'var(--brand-orange)' },
  viewToggle: { display: 'flex', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' },
  viewBtn: { padding: '7px 14px', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.82rem', fontFamily: 'var(--font-body)' },
  viewBtnActive: { background: 'var(--brand-orange)', color: '#fff' },
  sectionBlock: { marginBottom: '20px' },
  sectionLabel: { fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '10px' },
  tableGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' },
  tableCard: { borderRadius: '14px', border: '1px solid', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px', position: 'relative', transition: 'all 150ms' },
  tableTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  tableActions: { display: 'flex', gap: '2px' },
  tableActionBtn: { background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', padding: '2px', opacity: 0.6 },
  tableNum: { fontSize: '1.4rem', fontWeight: '800', fontFamily: 'var(--font-display)' },
  tableName: { fontSize: '0.75rem', color: 'var(--text-muted)' },
  tableCap: { fontSize: '0.75rem', color: 'var(--text-muted)' },
  tableOrderInfo: { fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--brand-orange)', background: 'rgba(255,107,53,0.1)', padding: '2px 6px', borderRadius: '4px', alignSelf: 'flex-start' },
  tableStatusSelect: { background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', padding: '4px 6px', fontSize: '0.72rem', fontFamily: 'var(--font-body)', cursor: 'pointer', outline: 'none', marginTop: '2px' },
  addTableSlot: { borderRadius: '14px', border: '2px dashed var(--border)', padding: '14px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer', minHeight: '140px', transition: 'all 150ms' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '60px 20px', textAlign: 'center' },
};
const tStyles = {
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' },
  head: { borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' },
  th: { padding: '11px 14px', textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' },
  row: { borderBottom: '1px solid var(--border)' },
  td: { padding: '11px 14px', verticalAlign: 'middle' },
  select: { background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '6px', padding: '5px 8px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.8rem', outline: 'none', cursor: 'pointer' }
};
const mStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '480px' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }
};
