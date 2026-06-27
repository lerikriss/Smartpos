import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../../components/layout/AppLayout';
import { recipeAPI, productAPI, inventoryAPI } from '../../services/api';

export default function RecipesPage() {
  const { businessId } = useParams();
  const [recipes, setRecipes] = useState([]);
  const [products, setProducts] = useState([]);
  const [kitchenItems, setKitchenItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editRecipe, setEditRecipe] = useState(null);

  useEffect(() => { loadAll(); }, [businessId]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [recData, prodData, kitData] = await Promise.all([
        recipeAPI.getAll(businessId),
        productAPI.getAll(businessId),
        inventoryAPI.getKitchen(businessId)
      ]);
      setRecipes(recData.recipes || []);
      setProducts(prodData.products || []);
      setKitchenItems(kitData.items || []);
    } catch { toast.error('Failed to load recipes'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this recipe?')) return;
    try {
      await recipeAPI.delete(id);
      setRecipes(prev => prev.filter(r => r._id !== id));
      toast.success('Recipe deleted');
    } catch (err) { toast.error(err.message); }
  };

  const linkedProductIds = new Set(recipes.map(r => r.product?._id || r.product));
  const unlinkedProducts = products.filter(p => !linkedProductIds.has(p._id));

  return (
    <AppLayout title="Recipes">
      <div style={styles.page}>
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Recipe Management</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '2px' }}>
              {recipes.length} recipes • Auto-deducts kitchen inventory when orders are placed
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => { setEditRecipe(null); setShowModal(true); }}>
            + Create Recipe
          </button>
        </div>

        {/* Info banner */}
        <div style={styles.infoBanner}>
          <span style={{ fontSize: '20px' }}>💡</span>
          <div>
            <div style={{ fontWeight: '600', fontSize: '0.875rem' }}>How recipes work</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              When an order is placed, the system automatically deducts the ingredient quantities from kitchen inventory based on these recipes.
            </div>
          </div>
        </div>

        {/* Unlinked products warning */}
        {unlinkedProducts.length > 0 && (
          <div style={styles.warnBanner}>
            <span>⚠️</span>
            <span style={{ fontSize: '0.85rem' }}>
              <strong>{unlinkedProducts.length}</strong> products have no recipe: {unlinkedProducts.slice(0, 3).map(p => p.name).join(', ')}
              {unlinkedProducts.length > 3 ? '...' : ''}
            </span>
          </div>
        )}

        {loading ? (
          <div style={styles.loadingGrid}>
            {Array(4).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: '200px', borderRadius: '14px' }} />)}
          </div>
        ) : recipes.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: '48px' }}>🧾</div>
            <h3>No recipes configured</h3>
            <p style={{ color: 'var(--text-muted)' }}>Create recipes to enable automatic inventory deduction</p>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Create Recipe</button>
          </div>
        ) : (
          <div style={styles.recipeGrid}>
            {recipes.map(recipe => {
              const product = recipe.product;
              return (
                <div key={recipe._id} className="card" style={styles.recipeCard}>
                  <div style={styles.recipeHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {product?.image ? (
                        <img src={product.image} alt={product.name} style={styles.recipeImg} />
                      ) : (
                        <div style={styles.recipeImgPlaceholder}>🍽️</div>
                      )}
                      <div>
                        <div style={styles.recipeName}>{product?.name || 'Unknown Product'}</div>
                        <div style={styles.recipeMeta}>{recipe.ingredients?.length} ingredients • {recipe.preparationTime || 0} min prep</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditRecipe(recipe); setShowModal(true); }}>✏️</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(recipe._id)}>🗑️</button>
                    </div>
                  </div>

                  {product?.price && (
                    <div style={styles.recipePriceRow}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Selling Price</span>
                      <span style={{ color: 'var(--brand-orange)', fontWeight: '700' }}>₦{product.price.toLocaleString()}</span>
                    </div>
                  )}

                  <div className="divider" />

                  {/* Ingredients */}
                  <div style={styles.ingredientsTitle}>Ingredients (per serving)</div>
                  <div style={styles.ingredientsList}>
                    {recipe.ingredients?.map((ing, i) => {
                      const kitItem = ing.kitchenItem;
                      const available = kitItem?.quantityAvailable ?? '?';
                      const isLow = typeof available === 'number' && available <= (kitItem?.reorderLevel || 5);
                      return (
                        <div key={i} style={styles.ingredientRow}>
                          <div style={styles.ingredientName}>{ing.name || kitItem?.name}</div>
                          <div style={styles.ingredientQty}>
                            <span style={{ fontWeight: '600' }}>{ing.quantity} {ing.unit || kitItem?.unit}</span>
                            <span style={{ ...styles.stockBadge, color: isLow ? 'var(--warning)' : 'var(--success)', background: isLow ? 'var(--warning-bg)' : 'var(--success-bg)' }}>
                              {isLow ? '⚠️' : '✓'} {available} {kitItem?.unit || ''} avail.
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Servings capacity */}
                  {recipe.ingredients?.length > 0 && (
                    <div style={styles.servingsCapacity}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Can make approx. {calcServings(recipe)} more serving{calcServings(recipe) !== 1 ? 's' : ''}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <RecipeModal businessId={businessId} recipe={editRecipe} products={products}
          kitchenItems={kitchenItems} linkedIds={linkedProductIds}
          onClose={() => { setShowModal(false); setEditRecipe(null); }}
          onSaved={loadAll} />
      )}
    </AppLayout>
  );
}

function calcServings(recipe) {
  if (!recipe.ingredients?.length) return 0;
  const mins = recipe.ingredients.map(ing => {
    const avail = ing.kitchenItem?.quantityAvailable ?? 0;
    return ing.quantity > 0 ? Math.floor(avail / ing.quantity) : 999;
  });
  return Math.min(...mins);
}

function RecipeModal({ businessId, recipe, products, kitchenItems, linkedIds, onClose, onSaved }) {
  const isEdit = !!recipe;
  const [productId, setProductId] = useState(recipe?.product?._id || recipe?.product || '');
  const [ingredients, setIngredients] = useState(
    recipe?.ingredients?.map(ing => ({
      kitchenItem: ing.kitchenItem?._id || ing.kitchenItem,
      name: ing.name || ing.kitchenItem?.name || '',
      quantity: ing.quantity,
      unit: ing.unit || ing.kitchenItem?.unit || ''
    })) || [{ kitchenItem: '', name: '', quantity: '', unit: '' }]
  );
  const [prepTime, setPrepTime] = useState(recipe?.preparationTime || 0);
  const [saving, setSaving] = useState(false);

  const addIngredient = () => setIngredients(prev => [...prev, { kitchenItem: '', name: '', quantity: '', unit: '' }]);
  const removeIngredient = (i) => setIngredients(prev => prev.filter((_, idx) => idx !== i));
  const updateIngredient = (i, field, value) => {
    setIngredients(prev => {
      const updated = [...prev];
      updated[i] = { ...updated[i], [field]: value };
      if (field === 'kitchenItem') {
        const kit = kitchenItems.find(k => k._id === value);
        if (kit) { updated[i].name = kit.name; updated[i].unit = kit.unit; }
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!productId) { toast.error('Select a product'); return; }
    const validIngredients = ingredients.filter(i => i.kitchenItem && i.quantity > 0);
    if (!validIngredients.length) { toast.error('Add at least one ingredient'); return; }
    setSaving(true);
    try {
      const payload = { businessId, product: productId, ingredients: validIngredients, preparationTime: prepTime };
      if (isEdit) { await recipeAPI.update(recipe._id, payload); toast.success('Recipe updated'); }
      else { await recipeAPI.create(payload); toast.success('Recipe created'); }
      onSaved(); onClose();
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const availableProducts = isEdit ? products : products.filter(p => !linkedIds.has(p._id));

  return (
    <div style={mStyles.overlay} onClick={onClose}>
      <div style={mStyles.modal} onClick={e => e.stopPropagation()}>
        <div style={mStyles.header}>
          <h3 style={{ fontFamily: 'var(--font-display)' }}>{isEdit ? 'Edit Recipe' : 'Create Recipe'}</h3>
          <button style={mStyles.close} onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-group">
            <label className="form-label">Product *</label>
            <select className="form-input form-select" value={productId}
              onChange={e => setProductId(e.target.value)} required disabled={isEdit}>
              <option value="">Select product...</option>
              {availableProducts.map(p => (
                <option key={p._id} value={p._id}>{p.name} (₦{p.price?.toLocaleString()})</option>
              ))}
            </select>
            {!isEdit && availableProducts.length === 0 && (
              <p style={{ color: 'var(--warning)', fontSize: '0.75rem', marginTop: '4px' }}>All products already have recipes.</p>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Preparation Time (minutes)</label>
            <input className="form-input" type="number" min="0" value={prepTime} onChange={e => setPrepTime(e.target.value)} />
          </div>

          {/* Ingredients */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Ingredients *</label>
              <button type="button" className="btn btn-ghost btn-sm" onClick={addIngredient}>+ Add</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {ingredients.map((ing, i) => (
                <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <select style={ingStyles.select} value={ing.kitchenItem}
                    onChange={e => updateIngredient(i, 'kitchenItem', e.target.value)}>
                    <option value="">Select ingredient...</option>
                    {kitchenItems.map(k => (
                      <option key={k._id} value={k._id}>{k.name} ({k.quantityAvailable} {k.unit})</option>
                    ))}
                  </select>
                  <input style={ingStyles.qtyInput} type="number" min="0" step="0.01" placeholder="Qty"
                    value={ing.quantity} onChange={e => updateIngredient(i, 'quantity', e.target.value)} />
                  <input style={ingStyles.unitInput} placeholder="unit" value={ing.unit}
                    onChange={e => updateIngredient(i, 'unit', e.target.value)} />
                  <button type="button" style={ingStyles.removeBtn} onClick={() => removeIngredient(i)}
                    disabled={ingredients.length <= 1}>✕</button>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <span className="spinner" /> : isEdit ? 'Save Recipe' : 'Create Recipe'}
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
  infoBanner: { display: 'flex', alignItems: 'flex-start', gap: '12px', background: 'var(--info-bg)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: '12px', padding: '14px 16px' },
  warnBanner: { display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--warning-bg)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '10px', padding: '10px 14px', color: 'var(--warning)' },
  loadingGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '14px' },
  recipeGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '14px' },
  recipeCard: { display: 'flex', flexDirection: 'column', gap: '10px' },
  recipeHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' },
  recipeImg: { width: '48px', height: '48px', borderRadius: '10px', objectFit: 'cover' },
  recipeImgPlaceholder: { width: '48px', height: '48px', borderRadius: '10px', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px' },
  recipeName: { fontWeight: '600', fontSize: '0.95rem', fontFamily: 'var(--font-display)' },
  recipeMeta: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' },
  recipePriceRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.85rem' },
  ingredientsTitle: { fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: '4px' },
  ingredientsList: { display: 'flex', flexDirection: 'column', gap: '6px' },
  ingredientRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)' },
  ingredientName: { fontSize: '0.85rem', fontWeight: '500' },
  ingredientQty: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem' },
  stockBadge: { fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', fontWeight: '500' },
  servingsCapacity: { background: 'var(--bg-elevated)', borderRadius: '8px', padding: '8px 10px', textAlign: 'center' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '60px 20px', textAlign: 'center' }
};
const mStyles = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '28px', width: '100%', maxWidth: '580px', maxHeight: '88vh', overflow: 'auto' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
  close: { background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }
};
const ingStyles = {
  select: { flex: 2, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 10px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.82rem', outline: 'none' },
  qtyInput: { width: '70px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 8px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.82rem', outline: 'none', flexShrink: 0 },
  unitInput: { width: '60px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 8px', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.82rem', outline: 'none', flexShrink: 0 },
  removeBtn: { background: 'var(--danger-bg)', border: 'none', borderRadius: '6px', color: 'var(--danger)', cursor: 'pointer', padding: '6px 10px', fontSize: '14px', flexShrink: 0 }
};
