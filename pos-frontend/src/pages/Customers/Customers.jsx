import { useState, useEffect } from 'react';
import { customerAPI } from '../../services/api';
import {
    MdAdd, MdEdit, MdDelete, MdSearch, MdPeople, MdClose,
    MdArrowBack, MdArrowForward, MdHistory, MdStar, MdPhone, MdReceipt,
    MdFilterList, MdFileDownload, MdCheckBoxOutlineBlank, MdCheckBox
} from 'react-icons/md';
import toast from 'react-hot-toast';
import '../Inventory/Inventory.css';
import './Customers.css';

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
    const [selectedIds, setSelectedIds] = useState([]);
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

    const toggleSelect = (id) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const toggleSelectAll = () => {
        if (selectedIds.length === customers.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(customers.map(c => c.customer_id));
        }
    };

    const formatINR = (v) => '₹' + parseFloat(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    const getCustomerId = (c) => {
        const idNum = String(c.customer_id).padStart(4, '0');
        return `#C-${idNum}`;
    };

    const getPaymentStatus = (c) => {
        const total = parseFloat(c.total_purchases || 0);
        if (total > 10000) return 'unpaid';
        return 'paid';
    };

    const renderPagination = () => {
        const pages = [];
        const maxVisible = 5;
        let start = Math.max(1, page - Math.floor(maxVisible / 2));
        let end = Math.min(totalPages, start + maxVisible - 1);
        if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);

        for (let i = start; i <= end; i++) {
            pages.push(i);
        }
        return pages;
    };

    return (
        <div className="cm-page">
            {/* Page Header */}
            <div className="cm-page-header">
                <div>
                    <h1 className="cm-page-title">Customers & Billing</h1>
                    <p className="cm-page-subtitle">Manage customer profiles, view purchase history, and track payments.</p>
                </div>
            </div>

            {/* Content Card */}
            <div className="cm-card">
                {/* Card Header */}
                <div className="cm-card-header">
                    <h2 className="cm-card-title">All Customers</h2>
                    <button className="cm-btn-add" onClick={openAdd}>
                        <MdAdd /> Add Customer
                    </button>
                </div>

                {/* Toolbar */}
                <div className="cm-toolbar">
                    <div className="cm-search-box">
                        <MdSearch className="cm-search-icon" />
                        <input
                            type="text"
                            placeholder="Search customers..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="cm-toolbar-actions">
                        <button className="cm-toolbar-btn">
                            <MdFilterList /> Filter
                        </button>
                        <button className="cm-toolbar-btn">
                            <MdFileDownload /> Export
                        </button>
                    </div>
                </div>

                {/* Table */}
                {loading ? (
                    <div className="cm-loader"><div className="spinner"></div></div>
                ) : customers.length === 0 ? (
                    <div className="cm-empty">
                        <MdPeople className="cm-empty-icon" />
                        <h3>No customers found</h3>
                        <p>Add your first customer to start managing</p>
                        <button className="cm-btn-add" onClick={openAdd}><MdAdd /> Add Customer</button>
                    </div>
                ) : (
                    <>
                        <div className="cm-table-wrapper">
                            <table className="cm-table">
                                <thead>
                                    <tr>
                                        <th className="cm-th-check">
                                            <button className="cm-checkbox" onClick={toggleSelectAll}>
                                                {selectedIds.length === customers.length ? <MdCheckBox /> : <MdCheckBoxOutlineBlank />}
                                            </button>
                                        </th>
                                        <th>Customer ID</th>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Phone</th>
                                        <th className="text-right">Receivables</th>
                                        <th className="text-center">Status</th>
                                        <th className="text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {customers.map(c => (
                                        <tr key={c.customer_id} className={selectedIds.includes(c.customer_id) ? 'cm-row-selected' : ''}>
                                            <td className="cm-td-check">
                                                <button className="cm-checkbox" onClick={() => toggleSelect(c.customer_id)}>
                                                    {selectedIds.includes(c.customer_id) ? <MdCheckBox /> : <MdCheckBoxOutlineBlank />}
                                                </button>
                                            </td>
                                            <td>
                                                <span className="cm-customer-id">{getCustomerId(c)}</span>
                                            </td>
                                            <td>
                                                <span className="cm-customer-name">{c.full_name}</span>
                                            </td>
                                            <td className="cm-text-muted">{c.email || '—'}</td>
                                            <td className="cm-text-muted">{c.phone ? `+91 ${c.phone.replace(/(\d{5})(\d{5})/, '$1 $2')}` : '—'}</td>
                                            <td className="text-right">
                                                <span className="cm-receivable">{formatINR(c.total_purchases)}</span>
                                            </td>
                                            <td className="text-center">
                                                <span className={`cm-status-badge ${getPaymentStatus(c)}`}>
                                                    {getPaymentStatus(c) === 'paid' ? 'Paid' : 'Unpaid'}
                                                </span>
                                            </td>
                                            <td className="text-center">
                                                <div className="cm-actions">
                                                    <button className="cm-action-btn edit" onClick={() => openEdit(c)} title="Edit">
                                                        <MdEdit />
                                                    </button>
                                                    <button className="cm-action-btn delete" onClick={() => openDelete(c)} title="Delete">
                                                        <MdDelete />
                                                    </button>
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
                                <button
                                    className="cm-page-btn cm-page-arrow"
                                    disabled={page <= 1}
                                    onClick={() => setPage(page - 1)}
                                >
                                    <MdArrowBack />
                                </button>
                                {renderPagination().map(p => (
                                    <button
                                        key={p}
                                        className={`cm-page-btn ${p === page ? 'active' : ''}`}
                                        onClick={() => setPage(p)}
                                    >
                                        {p}
                                    </button>
                                ))}
                                <button
                                    className="cm-page-btn cm-page-arrow"
                                    disabled={page >= totalPages}
                                    onClick={() => setPage(page + 1)}
                                >
                                    <MdArrowForward />
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ADD / EDIT MODAL */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal-content modal-md" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editItem ? 'Edit Customer' : 'New Customer'}</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-section">
                                    <h4 className="form-section-title">Personal Information</h4>
                                    <div className="form-grid">
                                        <div className="form-group span-2">
                                            <label className="form-label">Full Name <span className="required">*</span></label>
                                            <input className="form-input" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Customer full name" autoFocus />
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
                                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : editItem ? 'Update' : 'Create Customer'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* BILLING / PURCHASE HISTORY MODAL */}
            {showHistoryModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowHistoryModal(false)}>
                    <div className="modal-content modal-md" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><MdReceipt style={{ marginRight: 6 }} /> Bills — {selectedItem.full_name}</h2>
                            <button className="modal-close" onClick={() => setShowHistoryModal(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            <div style={{ display: 'flex', gap: '16px', marginBottom: 16, flexWrap: 'wrap' }}>
                                <div style={{ flex: 1, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, textAlign: 'center' }}>
                                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--success)' }}>{formatINR(selectedItem.total_purchases)}</div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Spent</div>
                                </div>
                                <div style={{ flex: 1, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, textAlign: 'center' }}>
                                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--primary)' }}>{history.length}</div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Bills</div>
                                </div>
                                <div style={{ flex: 1, padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, textAlign: 'center' }}>
                                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#f59e0b' }}>{selectedItem.loyalty_points || 0}</div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Loyalty Points</div>
                                </div>
                            </div>
                            {history.length === 0 ? (
                                <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>No bills found for this customer</p>
                            ) : (
                                <div className="history-list">
                                    {history.map((h) => (
                                        <div key={h.transaction_id} className="history-item">
                                            <div className="history-item-left">
                                                <span className="history-invoice">{h.invoice_number}</span>
                                                <span className="history-date">
                                                    {new Date(h.transaction_date || h.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                    {' · '}{h.payment_method || 'N/A'}
                                                </span>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <span className="history-amount">{formatINR(h.total_amount)}</span>
                                                <span className={`badge badge-${h.payment_status === 'completed' ? 'success' : 'warning'}`} style={{ marginLeft: 8, fontSize: '0.65rem' }}>
                                                    {h.payment_status}
                                                </span>
                                            </div>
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
                            <p className="delete-msg">Are you sure you want to delete <strong>"{selectedItem.full_name}"</strong>? All billing history will be lost.</p>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                            <button className="btn btn-danger" onClick={handleDelete} disabled={saving}>{saving ? 'Deleting...' : 'Delete'}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
