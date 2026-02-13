import { useState, useEffect } from 'react';
import { inventoryAPI } from '../../services/api';
import {
    MdAdd, MdEdit, MdDelete, MdSearch, MdWarning, MdInventory2,
    MdClose, MdArrowBack, MdArrowForward, MdFilterList
} from 'react-icons/md';
import toast from 'react-hot-toast';
import './Inventory.css';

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
            // Extract unique categories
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
            if (editItem) {
                await inventoryAPI.updateItem(editItem.item_id, form);
                toast.success('Item updated');
            } else {
                await inventoryAPI.createItem(form);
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
                adjustment_type: stockForm.type, quantity: parseInt(stockForm.quantity), notes: stockForm.notes,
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
        if (stock <= 0) return <span className="badge badge-danger">Out of Stock</span>;
        if (stock <= min) return <span className="badge badge-warning">Low Stock</span>;
        return <span className="badge badge-success">In Stock</span>;
    };

    return (
        <div className="crud-page">
            {/* Header */}
            <div className="crud-header">
                <div className="crud-header-left">
                    <h1><MdInventory2 className="header-icon" /> Inventory</h1>
                    <span className="item-count">{totalItems} items</span>
                </div>
                <button className="btn btn-primary" onClick={openAdd}><MdAdd /> Add Product</button>
            </div>

            {/* Toolbar */}
            <div className="crud-toolbar">
                <div className="search-box">
                    <MdSearch className="search-icon" />
                    <input
                        type="text" placeholder="Search by name, SKU or barcode..."
                        value={search} onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <div className="filter-group">
                    <MdFilterList />
                    <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}>
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
            </div>

            {/* Table */}
            {loading ? (
                <div className="crud-loader"><div className="spinner"></div></div>
            ) : items.length === 0 ? (
                <div className="crud-empty">
                    <MdInventory2 className="empty-icon" />
                    <h3>No products found</h3>
                    <p>Add your first product to get started</p>
                    <button className="btn btn-primary" onClick={openAdd}><MdAdd /> Add Product</button>
                </div>
            ) : (
                <>
                    <div className="crud-table-wrapper">
                        <table className="crud-table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>SKU</th>
                                    <th>Category</th>
                                    <th className="text-right">Cost</th>
                                    <th className="text-right">Price</th>
                                    <th className="text-right">MRP</th>
                                    <th className="text-center">Stock</th>
                                    <th>Status</th>
                                    <th className="text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map(item => (
                                    <tr key={item.item_id} className={parseInt(item.current_stock) <= parseInt(item.minimum_stock_level) ? 'row-warning' : ''}>
                                        <td>
                                            <div className="product-cell">
                                                <div className="product-avatar">{(item.item_name || '?')[0].toUpperCase()}</div>
                                                <div>
                                                    <span className="product-name">{item.item_name}</span>
                                                    {item.hsn_code && <span className="product-hsn">HSN: {item.hsn_code}</span>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="text-mono">{item.sku || '—'}</td>
                                        <td><span className="category-tag">{item.category || 'Uncategorized'}</span></td>
                                        <td className="text-right">{formatINR(item.cost_price)}</td>
                                        <td className="text-right text-success fw-600">{formatINR(item.selling_price)}</td>
                                        <td className="text-right text-muted">{formatINR(item.mrp)}</td>
                                        <td className="text-center">
                                            <button className="stock-btn" onClick={() => openStock(item)}>
                                                {item.current_stock}
                                            </button>
                                        </td>
                                        <td>{getStockBadge(item)}</td>
                                        <td>
                                            <div className="action-btns">
                                                <button className="action-btn edit" onClick={() => openEdit(item)} title="Edit"><MdEdit /></button>
                                                <button className="action-btn delete" onClick={() => openDelete(item)} title="Delete"><MdDelete /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="crud-pagination">
                            <span className="page-info">Page {page} of {totalPages}</span>
                            <div className="page-btns">
                                <button className="page-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}><MdArrowBack /></button>
                                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                    const p = page <= 3 ? i + 1 : page - 2 + i;
                                    if (p > totalPages || p < 1) return null;
                                    return <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>;
                                })}
                                <button className="page-btn" disabled={page >= totalPages} onClick={() => setPage(page + 1)}><MdArrowForward /></button>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* ─── ADD / EDIT MODAL ─── */}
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
