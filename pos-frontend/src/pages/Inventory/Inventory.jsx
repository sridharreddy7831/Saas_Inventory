import { useState, useEffect } from 'react';
import { inventoryAPI } from '../../services/api';
import {
    MdAdd, MdEdit, MdDelete, MdSearch, MdWarning, MdInventory2,
    MdClose, MdArrowBack, MdArrowForward, MdFilterList
} from 'react-icons/md';
import toast from 'react-hot-toast';
import './Inventory.css';

import '../Customers/Customers.css'; // Use shared premium table styles

export default function Inventory() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [showModal, setShowModal] = useState(false);
    const [showStockModal, setShowStockModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const [saving, setSaving] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState('');
    const [categories, setCategories] = useState([]);

    const emptyForm = {
        item_name: '', sku: '', barcode: '', category: '', item_description: '',
        cost_price: '', selling_price: '', mrp: '', discount_percentage: '0',
        current_stock: '0', minimum_stock_level: '10', hsn_code: '',
        gst_rate: '18', unit_of_measure: 'piece',
    };
    const [form, setForm] = useState(emptyForm);
    const [stockForm, setStockForm] = useState({ type: 'purchase', quantity: '', notes: '' });

    useEffect(() => { loadItems(); }, [page, categoryFilter]);

    const loadItems = async () => {
        setLoading(true);
        try {
            const params = { page, limit: 12 };
            if (categoryFilter) params.category = categoryFilter;
            const res = await inventoryAPI.getItems(params);
            const d = res.data.data || res.data;
            setItems(d.items || d || []);
            setTotalPages(d.pagination?.total_pages || 1);
            setTotalItems(d.pagination?.total_items || d.length || 0);
            const cats = [...new Set((d.items || d || []).map(i => i.category).filter(Boolean))];
            setCategories(prev => [...new Set([...prev, ...cats])]);
        } catch { toast.error('Failed to load inventory'); }
        finally { setLoading(false); }
    };

    const handleSearch = async () => {
        if (!search.trim()) { loadItems(); return; }
        setLoading(true);
        try {
            const res = await inventoryAPI.searchItems(search);
            const d = res.data.data || res.data;
            setItems(d.items || d || []);
            setTotalPages(1);
        } catch { toast.error('Search failed'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        const timer = setTimeout(() => { if (search.length > 0) handleSearch(); else loadItems(); }, 400);
        return () => clearTimeout(timer);
    }, [search]);

    const openAdd = () => { setEditItem(null); setForm(emptyForm); setShowModal(true); };
    const openEdit = (item) => {
        setEditItem(item);
        setForm({
            item_name: item.item_name || '', sku: item.sku || '', barcode: item.barcode || '',
            category: item.category || '', item_description: item.item_description || '',
            cost_price: item.cost_price || '', selling_price: item.selling_price || '',
            mrp: item.mrp || '', discount_percentage: item.discount_percentage || '0',
            current_stock: item.current_stock || '0', minimum_stock_level: item.minimum_stock_level || '10',
            hsn_code: item.hsn_code || '', gst_rate: item.gst_rate || '18',
            unit_of_measure: item.unit_of_measure || 'piece',
        });
        setShowModal(true);
    };

    const openStock = (item) => { setSelectedItem(item); setStockForm({ type: 'purchase', quantity: '', notes: '' }); setShowStockModal(true); };
    const openDelete = (item) => { setSelectedItem(item); setShowDeleteModal(true); };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.item_name || !form.cost_price || !form.selling_price || !form.mrp) {
            toast.error('Fill all required fields'); return;
        }
        setSaving(true);
        try {
            const payload = {
                ...form,
                cost_price: parseFloat(form.cost_price),
                selling_price: parseFloat(form.selling_price),
                mrp: parseFloat(form.mrp),
                discount_percentage: parseFloat(form.discount_percentage || 0),
                current_stock: parseInt(form.current_stock || 0),
                minimum_stock_level: parseInt(form.minimum_stock_level || 10),
                gst_rate: parseFloat(form.gst_rate || 0),
            };

            if (editItem) {
                await inventoryAPI.updateItem(editItem.item_id, payload);
                toast.success('Item updated');
            } else {
                await inventoryAPI.createItem(payload);
                toast.success('Item created');
            }
            setShowModal(false);
            loadItems();
        } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
        finally { setSaving(false); }
    };

    const handleStockUpdate = async (e) => {
        e.preventDefault();
        if (!stockForm.quantity || parseInt(stockForm.quantity) <= 0) { toast.error('Enter valid quantity'); return; }
        setSaving(true);
        try {
            await inventoryAPI.updateStock(selectedItem.item_id, {
                movement_type: stockForm.type,
                quantity: parseInt(stockForm.quantity),
                notes: stockForm.notes,
            });
            toast.success('Stock updated');
            setShowStockModal(false);
            loadItems();
        } catch (err) { toast.error(err.response?.data?.message || 'Update failed'); }
        finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setSaving(true);
        try {
            await inventoryAPI.deleteItem(selectedItem.item_id);
            toast.success('Item deleted');
            setShowDeleteModal(false);
            loadItems();
        } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
        finally { setSaving(false); }
    };

    const formatINR = (v) => '₹' + parseFloat(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

    const getStockBadge = (item) => {
        const stock = parseInt(item.current_stock);
        const min = parseInt(item.minimum_stock_level);
        if (stock <= 0) return <span className="cm-status-badge paid">Out of Stock</span>; // Red
        if (stock <= min) return <span className="cm-status-badge unpaid">Low Stock</span>; // Amber
        return <span className="cm-status-badge success">In Stock</span>; // Green
    };

    return (
        <div className="cm-page">
            {/* Page Header */}
            <div className="cm-page-header">
                <div>
                    <h1 className="cm-page-title">Inventory Management</h1>
                    <p className="cm-page-subtitle">Track stock, manage pricing, and organize products.</p>
                </div>
            </div>

            {/* Content Card */}
            <div className="cm-card">
                {/* Card Header */}
                <div className="cm-card-header">
                    <h2 className="cm-card-title">All Products ({totalItems})</h2>
                    <button className="cm-btn-add" onClick={openAdd}>
                        <MdAdd /> Add Product
                    </button>
                </div>

                {/* Toolbar */}
                <div className="cm-toolbar">
                    <div className="cm-search-box">
                        <MdSearch className="cm-search-icon" />
                        <input
                            type="text" placeholder="Search by name, SKU or barcode..."
                            value={search} onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="cm-toolbar-actions">
                        <div className="filter-group">
                            <select className="cm-toolbar-btn" value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} style={{ border: '1px solid var(--border)', background: 'var(--bg-surface)' }}>
                                <option value="">All Categories</option>
                                {categories.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Table */}
                {loading ? (
                    <div className="cm-loader"><div className="spinner"></div></div>
                ) : items.length === 0 ? (
                    <div className="cm-empty">
                        <MdInventory2 className="cm-empty-icon" />
                        <h3>No products found</h3>
                        <p>Add your first product to get started</p>
                        <button className="cm-btn-add" onClick={openAdd}><MdAdd /> Add Product</button>
                    </div>
                ) : (
                    <>
                        <div className="cm-table-wrapper">
                            <table className="cm-table">
                                <thead>
                                    <tr>
                                        <th>Product</th>
                                        <th>SKU</th>
                                        <th>Category</th>
                                        <th className="text-right">Price</th>
                                        <th className="text-right">Stock</th>
                                        <th className="text-center">Status</th>
                                        <th className="text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map(item => (
                                        <tr key={item.item_id}>
                                            <td>
                                                <div className="product-cell">
                                                    <div className="product-avatar" style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', color: 'var(--primary)', marginRight: 12 }}>
                                                        {(item.item_name || '?')[0].toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <span className="cm-customer-name" style={{ display: 'block' }}>{item.item_name}</span>
                                                        {item.hsn_code && <span className="cm-text-muted" style={{ fontSize: '0.75rem' }}>HSN: {item.hsn_code}</span>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="cm-text-muted">{item.sku || '—'}</td>
                                            <td><span className="category-tag" style={{ background: 'rgba(99, 102, 241, 0.1)', color: 'var(--primary)', padding: '2px 8px', borderRadius: 4, fontSize: '0.75rem' }}>{item.category || 'Uncategorized'}</span></td>
                                            <td className="text-right">
                                                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{formatINR(item.selling_price)}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>{item.mrp > item.selling_price ? formatINR(item.mrp) : ''}</div>
                                            </td>
                                            <td className="text-right">
                                                <button className="stock-btn" onClick={() => openStock(item)} style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', border: 'none', padding: '2px 8px', borderRadius: 4, cursor: 'pointer', fontWeight: 600 }}>
                                                    {item.current_stock}
                                                </button>
                                            </td>
                                            <td className="text-center">{getStockBadge(item)}</td>
                                            <td className="text-center">
                                                <div className="cm-actions">
                                                    <button className="cm-action-btn edit" onClick={() => openEdit(item)} title="Edit"><MdEdit /></button>
                                                    <button className="cm-action-btn delete" onClick={() => openDelete(item)} title="Delete"><MdDelete /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="cm-pagination">
                                <button className="cm-page-btn cm-page-arrow" disabled={page <= 1} onClick={() => setPage(page - 1)}><MdArrowBack /></button>
                                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                    const p = page <= 3 ? i + 1 : page - 2 + i;
                                    if (p > totalPages || p < 1) return null;
                                    return <button key={p} className={`cm-page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>;
                                })}
                                <button className="cm-page-btn cm-page-arrow" disabled={page >= totalPages} onClick={() => setPage(page + 1)}><MdArrowForward /></button>
                            </div>
                        )}
                    </>
                )}
            </div>
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal-content modal-lg" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editItem ? 'Edit Product' : 'Add New Product'}</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-section">
                                    <h4 className="form-section-title">Basic Information</h4>
                                    <div className="form-grid">
                                        <div className="form-group span-2">
                                            <label className="form-label">Product Name <span className="required">*</span></label>
                                            <input className="form-input" value={form.item_name} onChange={e => setForm({ ...form, item_name: e.target.value })} placeholder="Enter product name" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">SKU</label>
                                            <input className="form-input" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} placeholder="SKU-001" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Barcode</label>
                                            <input className="form-input" value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} placeholder="8901234567890" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Category</label>
                                            <input className="form-input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="e.g. Electronics" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Unit</label>
                                            <select className="form-input" value={form.unit_of_measure} onChange={e => setForm({ ...form, unit_of_measure: e.target.value })}>
                                                <option value="piece">Piece</option>
                                                <option value="kg">Kilogram</option>
                                                <option value="litre">Litre</option>
                                                <option value="meter">Meter</option>
                                                <option value="box">Box</option>
                                                <option value="dozen">Dozen</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <h4 className="form-section-title">Pricing</h4>
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label className="form-label">Cost Price <span className="required">*</span></label>
                                            <input className="form-input" type="number" step="0.01" value={form.cost_price} onChange={e => setForm({ ...form, cost_price: e.target.value })} placeholder="0.00" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Selling Price <span className="required">*</span></label>
                                            <input className="form-input" type="number" step="0.01" value={form.selling_price} onChange={e => setForm({ ...form, selling_price: e.target.value })} placeholder="0.00" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">MRP <span className="required">*</span></label>
                                            <input className="form-input" type="number" step="0.01" value={form.mrp} onChange={e => setForm({ ...form, mrp: e.target.value })} placeholder="0.00" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Discount %</label>
                                            <input className="form-input" type="number" step="0.01" value={form.discount_percentage} onChange={e => setForm({ ...form, discount_percentage: e.target.value })} placeholder="0" />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <h4 className="form-section-title">Stock & Tax</h4>
                                    <div className="form-grid">
                                        {!editItem && (
                                            <div className="form-group">
                                                <label className="form-label">Opening Stock</label>
                                                <input className="form-input" type="number" value={form.current_stock} onChange={e => setForm({ ...form, current_stock: e.target.value })} placeholder="0" />
                                            </div>
                                        )}
                                        <div className="form-group">
                                            <label className="form-label">Min Stock Level</label>
                                            <input className="form-input" type="number" value={form.minimum_stock_level} onChange={e => setForm({ ...form, minimum_stock_level: e.target.value })} placeholder="10" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">HSN Code</label>
                                            <input className="form-input" value={form.hsn_code} onChange={e => setForm({ ...form, hsn_code: e.target.value })} placeholder="e.g. 8471" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">GST Rate %</label>
                                            <select className="form-input" value={form.gst_rate} onChange={e => setForm({ ...form, gst_rate: e.target.value })}>
                                                <option value="0">0% (Exempt)</option>
                                                <option value="5">5%</option>
                                                <option value="12">12%</option>
                                                <option value="18">18%</option>
                                                <option value="28">28%</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <div className="form-group">
                                        <label className="form-label">Description</label>
                                        <textarea className="form-input" rows={3} value={form.item_description} onChange={e => setForm({ ...form, item_description: e.target.value })} placeholder="Product description (optional)" />
                                    </div>
                                </div>
                            </div>

                            <div className="modal-footer">
                                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>
                                    {saving ? 'Saving...' : editItem ? 'Update Product' : 'Create Product'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── STOCK UPDATE MODAL ─── */}
            {showStockModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowStockModal(false)}>
                    <div className="modal-content modal-sm" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Update Stock</h2>
                            <button className="modal-close" onClick={() => setShowStockModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handleStockUpdate}>
                            <div className="modal-body">
                                <div className="stock-info-bar">
                                    <span className="stock-item-name">{selectedItem.item_name}</span>
                                    <span className="stock-current">Current: <strong>{selectedItem.current_stock}</strong></span>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Movement Type</label>
                                    <div className="radio-group">
                                        {[
                                            { val: 'purchase', label: 'Purchase (In)', color: 'success' },
                                            { val: 'adjustment', label: 'Adjustment', color: 'warning' },
                                            { val: 'return', label: 'Return (In)', color: 'info' },
                                            { val: 'damage', label: 'Damage (Out)', color: 'danger' },
                                        ].map(opt => (
                                            <label key={opt.val} className={`radio-card ${stockForm.type === opt.val ? 'selected ' + opt.color : ''}`}>
                                                <input type="radio" name="stockType" value={opt.val} checked={stockForm.type === opt.val} onChange={() => setStockForm({ ...stockForm, type: opt.val })} />
                                                {opt.label}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Quantity</label>
                                    <input className="form-input" type="number" min="1" value={stockForm.quantity} onChange={e => setStockForm({ ...stockForm, quantity: e.target.value })} placeholder="Enter quantity" autoFocus />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Notes</label>
                                    <textarea className="form-input" rows={2} value={stockForm.notes} onChange={e => setStockForm({ ...stockForm, notes: e.target.value })} placeholder="Optional notes" />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-outline" onClick={() => setShowStockModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Updating...' : 'Update Stock'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── DELETE CONFIRM ─── */}
            {showDeleteModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
                    <div className="modal-content modal-sm" onClick={e => e.stopPropagation()}>
                        <div className="modal-header danger">
                            <h2><MdWarning /> Delete Product</h2>
                            <button className="modal-close" onClick={() => setShowDeleteModal(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            <p className="delete-msg">Are you sure you want to delete <strong>"{selectedItem.item_name}"</strong>? This action cannot be undone.</p>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                            <button className="btn btn-danger" onClick={handleDelete} disabled={saving}>{saving ? 'Deleting...' : 'Delete Product'}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
