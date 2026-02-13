import { useState, useEffect } from 'react';
import { customerAPI } from '../../services/api';
import {
    MdAdd, MdEdit, MdDelete, MdSearch, MdPeople, MdClose,
    MdArrowBack, MdArrowForward, MdHistory, MdStar, MdPhone, MdEmail
} from 'react-icons/md';
import toast from 'react-hot-toast';
import '../Inventory/Inventory.css';

export default function Customers() {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [showModal, setShowModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const [history, setHistory] = useState([]);
    const [saving, setSaving] = useState(false);

    const emptyForm = {
        full_name: '', email: '', phone: '', customer_type: 'offline',
        address: '', city: '', state: '', pincode: '', loyalty_points: '0',
    };
    const [form, setForm] = useState(emptyForm);

    useEffect(() => { loadCustomers(); }, [page]);

    const loadCustomers = async () => {
        setLoading(true);
        try {
            const res = await customerAPI.getAll({ page, limit: 12 });
            const d = res.data.data || res.data;
            setCustomers(d.customers || d || []);
            setTotalPages(d.pagination?.total_pages || 1);
            setTotalItems(d.pagination?.total_items || (d.customers || d || []).length);
        } catch { toast.error('Failed to load customers'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search.length > 0) searchCustomers();
            else loadCustomers();
        }, 400);
        return () => clearTimeout(timer);
    }, [search]);

    const searchCustomers = async () => {
        setLoading(true);
        try {
            const res = await customerAPI.search(search);
            const d = res.data.data || res.data;
            setCustomers(d.customers || d || []);
            setTotalPages(1);
        } catch { toast.error('Search failed'); }
        finally { setLoading(false); }
    };

    const openAdd = () => { setEditItem(null); setForm(emptyForm); setShowModal(true); };
    const openEdit = (c) => {
        setEditItem(c);
        setForm({
            full_name: c.full_name || '', email: c.email || '', phone: c.phone || '',
            customer_type: c.customer_type || 'offline', address: c.address || '',
            city: c.city || '', state: c.state || '', pincode: c.pincode || '',
            loyalty_points: c.loyalty_points || '0',
        });
        setShowModal(true);
    };

    const openHistory = async (c) => {
        setSelectedItem(c);
        try {
            const res = await customerAPI.getPurchaseHistory(c.customer_id);
            setHistory(res.data.data?.transactions || res.data.data || []);
        } catch { setHistory([]); }
        setShowHistoryModal(true);
    };

    const openDelete = (c) => { setSelectedItem(c); setShowDeleteModal(true); };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.full_name || !form.phone) { toast.error('Name and phone are required'); return; }
        setSaving(true);
        try {
            if (editItem) {
                await customerAPI.update(editItem.customer_id, form);
                toast.success('Customer updated');
            } else {
                await customerAPI.create(form);
                toast.success('Customer created');
            }
            setShowModal(false);
            loadCustomers();
        } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
        finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setSaving(true);
        try {
            await customerAPI.delete(selectedItem.customer_id);
            toast.success('Customer deleted');
            setShowDeleteModal(false);
            loadCustomers();
        } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
        finally { setSaving(false); }
    };

    const formatINR = (v) => '₹' + parseFloat(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    return (
        <div className="crud-page">
            {/* Header */}
            <div className="crud-header">
                <div className="crud-header-left">
                    <h1><MdPeople className="header-icon" /> Customers</h1>
                    <span className="item-count">{totalItems} customers</span>
                </div>
                <button className="btn btn-primary" onClick={openAdd}><MdAdd /> Add Customer</button>
            </div>

            {/* Toolbar */}
            <div className="crud-toolbar">
                <div className="search-box">
                    <MdSearch className="search-icon" />
                    <input type="text" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
            </div>

            {/* Table */}
            {loading ? (
                <div className="crud-loader"><div className="spinner"></div></div>
            ) : customers.length === 0 ? (
                <div className="crud-empty">
                    <MdPeople className="empty-icon" />
                    <h3>No customers found</h3>
                    <p>Add your first customer to get started</p>
                    <button className="btn btn-primary" onClick={openAdd}><MdAdd /> Add Customer</button>
                </div>
            ) : (
                <>
                    <div className="crud-table-wrapper">
                        <table className="crud-table">
                            <thead>
                                <tr>
                                    <th>Customer</th>
                                    <th>Phone</th>
                                    <th>Type</th>
                                    <th className="text-right">Total Purchases</th>
                                    <th className="text-center">Loyalty Points</th>
                                    <th>Last Purchase</th>
                                    <th className="text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {customers.map(c => (
                                    <tr key={c.customer_id}>
                                        <td>
                                            <div className="contact-cell">
                                                <div className="contact-avatar customer">{(c.full_name || '?')[0].toUpperCase()}</div>
                                                <div>
                                                    <span className="contact-name">{c.full_name}</span>
                                                    <span className="contact-detail">{c.email || '—'}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td><MdPhone style={{ fontSize: 12, marginRight: 4, opacity: 0.5 }} />{c.phone}</td>
                                        <td><span className="category-tag">{c.customer_type || 'offline'}</span></td>
                                        <td className="text-right text-success fw-600">{formatINR(c.total_purchases)}</td>
                                        <td className="text-center">
                                            <span className="loyalty-badge"><MdStar /> {c.loyalty_points || 0}</span>
                                        </td>
                                        <td className="text-muted">
                                            {c.last_purchase_date ? new Date(c.last_purchase_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                                        </td>
                                        <td>
                                            <div className="action-btns">
                                                <button className="action-btn view" onClick={() => openHistory(c)} title="Purchase History"><MdHistory /></button>
                                                <button className="action-btn edit" onClick={() => openEdit(c)} title="Edit"><MdEdit /></button>
                                                <button className="action-btn delete" onClick={() => openDelete(c)} title="Delete"><MdDelete /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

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

            {/* ADD / EDIT MODAL */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal-content modal-md" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editItem ? 'Edit Customer' : 'Add New Customer'}</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-section">
                                    <h4 className="form-section-title">Personal Information</h4>
                                    <div className="form-grid">
                                        <div className="form-group span-2">
                                            <label className="form-label">Full Name <span className="required">*</span></label>
                                            <input className="form-input" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Customer name" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Phone <span className="required">*</span></label>
                                            <input className="form-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Email</label>
                                            <input className="form-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Customer Type</label>
                                            <select className="form-input" value={form.customer_type} onChange={e => setForm({ ...form, customer_type: e.target.value })}>
                                                <option value="offline">Offline</option>
                                                <option value="online">Online</option>
                                                <option value="both">Both</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <h4 className="form-section-title">Address</h4>
                                    <div className="form-grid">
                                        <div className="form-group span-2">
                                            <label className="form-label">Address</label>
                                            <input className="form-input" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Street address" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">City</label>
                                            <input className="form-input" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="City" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">State</label>
                                            <input className="form-input" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="State" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Pincode</label>
                                            <input className="form-input" value={form.pincode} onChange={e => setForm({ ...form, pincode: e.target.value })} placeholder="400001" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : editItem ? 'Update Customer' : 'Create Customer'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* PURCHASE HISTORY MODAL */}
            {showHistoryModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowHistoryModal(false)}>
                    <div className="modal-content modal-md" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><MdHistory style={{ marginRight: 6 }} /> Purchase History — {selectedItem.full_name}</h2>
                            <button className="modal-close" onClick={() => setShowHistoryModal(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            {history.length === 0 ? (
                                <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>No purchase history found</p>
                            ) : (
                                <div className="history-list">
                                    {history.map((h) => (
                                        <div key={h.transaction_id} className="history-item">
                                            <div className="history-item-left">
                                                <span className="history-invoice">{h.invoice_number}</span>
                                                <span className="history-date">{new Date(h.transaction_date || h.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                            </div>
                                            <span className="history-amount">{formatINR(h.total_amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setShowHistoryModal(false)}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE CONFIRM */}
            {showDeleteModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
                    <div className="modal-content modal-sm" onClick={e => e.stopPropagation()}>
                        <div className="modal-header danger">
                            <h2>Delete Customer</h2>
                            <button className="modal-close" onClick={() => setShowDeleteModal(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            <p className="delete-msg">Are you sure you want to delete <strong>"{selectedItem.full_name}"</strong>?</p>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                            <button className="btn btn-danger" onClick={handleDelete} disabled={saving}>{saving ? 'Deleting...' : 'Delete Customer'}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
