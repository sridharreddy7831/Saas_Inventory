import { useState, useEffect } from 'react';
import { vendorAPI } from '../../services/api';
import {
    MdAdd, MdEdit, MdDelete, MdSearch, MdLocalShipping, MdClose,
    MdArrowBack, MdArrowForward, MdHistory, MdPayment, MdPhone
} from 'react-icons/md';
import toast from 'react-hot-toast';
import '../Inventory/Inventory.css';

export default function Vendors() {
    const [vendors, setVendors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [showModal, setShowModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const [history, setHistory] = useState({ purchases: [], payments: [] });
    const [saving, setSaving] = useState(false);

    const emptyForm = {
        vendor_name: '', business_name: '', gst_number: '', email: '',
        phone: '', address: '', city: '', state: '', pincode: '',
        payment_terms: 'Net 30', credit_limit: '', notes: '',
    };
    const [form, setForm] = useState(emptyForm);
    const [payForm, setPayForm] = useState({ amount: '', payment_method: 'bank_transfer', reference_number: '', notes: '' });

    useEffect(() => { loadVendors(); }, [page]);

    const loadVendors = async () => {
        setLoading(true);
        try {
            const res = await vendorAPI.getAll({ page, limit: 12 });
            const d = res.data.data || res.data;
            setVendors(d.vendors || d || []);
            setTotalPages(d.pagination?.total_pages || 1);
            setTotalItems(d.pagination?.total_items || (d.vendors || d || []).length);
        } catch { toast.error('Failed to load vendors'); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            if (search.length > 0) searchVendors();
            else loadVendors();
        }, 400);
        return () => clearTimeout(timer);
    }, [search]);

    const searchVendors = async () => {
        setLoading(true);
        try {
            const res = await vendorAPI.search(search);
            const d = res.data.data || res.data;
            setVendors(d.vendors || d || []);
            setTotalPages(1);
        } catch { toast.error('Search failed'); }
        finally { setLoading(false); }
    };

    const openAdd = () => { setEditItem(null); setForm(emptyForm); setShowModal(true); };
    const openEdit = (v) => {
        setEditItem(v);
        setForm({
            vendor_name: v.vendor_name || '', business_name: v.business_name || '',
            gst_number: v.gst_number || '', email: v.email || '', phone: v.phone || '',
            address: v.address || '', city: v.city || '', state: v.state || '',
            pincode: v.pincode || '', payment_terms: v.payment_terms || 'Net 30',
            credit_limit: v.credit_limit || '', notes: v.notes || '',
        });
        setShowModal(true);
    };

    const openPayment = (v) => {
        setSelectedItem(v);
        setPayForm({ amount: '', payment_method: 'bank_transfer', reference_number: '', notes: '' });
        setShowPaymentModal(true);
    };

    const openHistory = async (v) => {
        setSelectedItem(v);
        try {
            const [purRes, payRes] = await Promise.all([
                vendorAPI.getPurchases(v.vendor_id).catch(() => ({ data: { data: [] } })),
                vendorAPI.getPayments(v.vendor_id).catch(() => ({ data: { data: [] } })),
            ]);
            setHistory({
                purchases: purRes.data.data?.purchases || purRes.data.data || [],
                payments: payRes.data.data?.payments || payRes.data.data || [],
            });
        } catch { setHistory({ purchases: [], payments: [] }); }
        setShowHistoryModal(true);
    };

    const openDelete = (v) => { setSelectedItem(v); setShowDeleteModal(true); };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.vendor_name || !form.phone) { toast.error('Name and phone are required'); return; }
        setSaving(true);
        try {
            if (editItem) {
                await vendorAPI.update(editItem.vendor_id, form);
                toast.success('Vendor updated');
            } else {
                await vendorAPI.create(form);
                toast.success('Vendor created');
            }
            setShowModal(false);
            loadVendors();
        } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
        finally { setSaving(false); }
    };

    const handlePayment = async (e) => {
        e.preventDefault();
        if (!payForm.amount || parseFloat(payForm.amount) <= 0) { toast.error('Enter valid amount'); return; }
        setSaving(true);
        try {
            await vendorAPI.recordPayment(selectedItem.vendor_id, payForm);
            toast.success('Payment recorded');
            setShowPaymentModal(false);
            loadVendors();
        } catch (err) { toast.error(err.response?.data?.message || 'Payment failed'); }
        finally { setSaving(false); }
    };

    const handleDelete = async () => {
        setSaving(true);
        try {
            await vendorAPI.delete(selectedItem.vendor_id);
            toast.success('Vendor deleted');
            setShowDeleteModal(false);
            loadVendors();
        } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
        finally { setSaving(false); }
    };

    const formatINR = (v) => '₹' + parseFloat(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    return (
        <div className="crud-page">
            {/* Header */}
            <div className="crud-header">
                <div className="crud-header-left">
                    <h1><MdLocalShipping className="header-icon" /> Vendors</h1>
                    <span className="item-count">{totalItems} vendors</span>
                </div>
                <button className="btn btn-primary" onClick={openAdd}><MdAdd /> Add Vendor</button>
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
            ) : vendors.length === 0 ? (
                <div className="crud-empty">
                    <MdLocalShipping className="empty-icon" />
                    <h3>No vendors found</h3>
                    <p>Add your first vendor/supplier to get started</p>
                    <button className="btn btn-primary" onClick={openAdd}><MdAdd /> Add Vendor</button>
                </div>
            ) : (
                <>
                    <div className="crud-table-wrapper">
                        <table className="crud-table">
                            <thead>
                                <tr>
                                    <th>Vendor</th>
                                    <th>Phone</th>
                                    <th>GST Number</th>
                                    <th>Payment Terms</th>
                                    <th className="text-right">Outstanding</th>
                                    <th>Status</th>
                                    <th className="text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {vendors.map(v => (
                                    <tr key={v.vendor_id} className={parseFloat(v.outstanding_balance) > 0 ? 'row-warning' : ''}>
                                        <td>
                                            <div className="contact-cell">
                                                <div className="contact-avatar vendor">{(v.vendor_name || '?')[0].toUpperCase()}</div>
                                                <div>
                                                    <span className="contact-name">{v.vendor_name}</span>
                                                    <span className="contact-detail">{v.business_name || v.email || '—'}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td><MdPhone style={{ fontSize: 12, marginRight: 4, opacity: 0.5 }} />{v.phone}</td>
                                        <td className="text-mono">{v.gst_number || '—'}</td>
                                        <td><span className="category-tag">{v.payment_terms || 'On Delivery'}</span></td>
                                        <td className={`text-right fw-600 ${parseFloat(v.outstanding_balance) > 0 ? 'text-danger' : 'text-success'}`}>
                                            {formatINR(v.outstanding_balance)}
                                        </td>
                                        <td>
                                            {v.is_active !== false
                                                ? <span className="badge badge-success">Active</span>
                                                : <span className="badge badge-danger">Inactive</span>
                                            }
                                        </td>
                                        <td>
                                            <div className="action-btns">
                                                <button className="action-btn view" onClick={() => openPayment(v)} title="Record Payment"><MdPayment /></button>
                                                <button className="action-btn view" onClick={() => openHistory(v)} title="History"><MdHistory /></button>
                                                <button className="action-btn edit" onClick={() => openEdit(v)} title="Edit"><MdEdit /></button>
                                                <button className="action-btn delete" onClick={() => openDelete(v)} title="Delete"><MdDelete /></button>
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
                    <div className="modal-content modal-lg" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editItem ? 'Edit Vendor' : 'Add New Vendor'}</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="modal-body">
                                <div className="form-section">
                                    <h4 className="form-section-title">Business Details</h4>
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label className="form-label">Vendor Name <span className="required">*</span></label>
                                            <input className="form-input" value={form.vendor_name} onChange={e => setForm({ ...form, vendor_name: e.target.value })} placeholder="Vendor name" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Business Name</label>
                                            <input className="form-input" value={form.business_name} onChange={e => setForm({ ...form, business_name: e.target.value })} placeholder="Business/Company name" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">GST Number</label>
                                            <input className="form-input" value={form.gst_number} onChange={e => setForm({ ...form, gst_number: e.target.value })} placeholder="27AADCV1234A1Z5" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Payment Terms</label>
                                            <select className="form-input" value={form.payment_terms} onChange={e => setForm({ ...form, payment_terms: e.target.value })}>
                                                <option value="On Delivery">On Delivery</option>
                                                <option value="Net 15">Net 15</option>
                                                <option value="Net 30">Net 30</option>
                                                <option value="Net 60">Net 60</option>
                                                <option value="Advance">Advance</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <h4 className="form-section-title">Contact Information</h4>
                                    <div className="form-grid">
                                        <div className="form-group">
                                            <label className="form-label">Phone <span className="required">*</span></label>
                                            <input className="form-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Email</label>
                                            <input className="form-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="vendor@business.com" />
                                        </div>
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
                                        <div className="form-group">
                                            <label className="form-label">Credit Limit</label>
                                            <input className="form-input" type="number" value={form.credit_limit} onChange={e => setForm({ ...form, credit_limit: e.target.value })} placeholder="50000" />
                                        </div>
                                    </div>
                                </div>

                                <div className="form-section">
                                    <div className="form-group">
                                        <label className="form-label">Notes</label>
                                        <textarea className="form-input" rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Additional notes (optional)" />
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : editItem ? 'Update Vendor' : 'Create Vendor'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* RECORD PAYMENT MODAL */}
            {showPaymentModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
                    <div className="modal-content modal-sm" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><MdPayment style={{ marginRight: 6 }} />Record Payment</h2>
                            <button className="modal-close" onClick={() => setShowPaymentModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handlePayment}>
                            <div className="modal-body">
                                <div className="stock-info-bar">
                                    <span className="stock-item-name">{selectedItem.vendor_name}</span>
                                    <span className="stock-current">Due: <strong style={{ color: 'var(--danger)' }}>{formatINR(selectedItem.outstanding_balance)}</strong></span>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Amount <span className="required">*</span></label>
                                    <input className="form-input" type="number" step="0.01" value={payForm.amount} onChange={e => setPayForm({ ...payForm, amount: e.target.value })} placeholder="0.00" autoFocus />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Payment Method</label>
                                    <div className="radio-group">
                                        {[
                                            { val: 'bank_transfer', label: 'Bank Transfer', color: 'success' },
                                            { val: 'upi', label: 'UPI', color: 'info' },
                                            { val: 'cash', label: 'Cash', color: 'warning' },
                                            { val: 'cheque', label: 'Cheque', color: 'info' },
                                        ].map(opt => (
                                            <label key={opt.val} className={`radio-card ${payForm.payment_method === opt.val ? 'selected ' + opt.color : ''}`}>
                                                <input type="radio" name="payMethod" value={opt.val} checked={payForm.payment_method === opt.val} onChange={() => setPayForm({ ...payForm, payment_method: opt.val })} />
                                                {opt.label}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Reference Number</label>
                                    <input className="form-input" value={payForm.reference_number} onChange={e => setPayForm({ ...payForm, reference_number: e.target.value })} placeholder="Transaction/Cheque no." />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Notes</label>
                                    <textarea className="form-input" rows={2} value={payForm.notes} onChange={e => setPayForm({ ...payForm, notes: e.target.value })} placeholder="Optional notes" />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-outline" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Recording...' : 'Record Payment'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* HISTORY MODAL */}
            {showHistoryModal && selectedItem && (
                <div className="modal-overlay" onClick={() => setShowHistoryModal(false)}>
                    <div className="modal-content modal-md" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><MdHistory style={{ marginRight: 6 }} />Ledger — {selectedItem.vendor_name}</h2>
                            <button className="modal-close" onClick={() => setShowHistoryModal(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            {history.purchases.length > 0 && (
                                <>
                                    <h4 className="form-section-title">Purchases</h4>
                                    <div className="history-list" style={{ marginBottom: 24 }}>
                                        {history.purchases.map((p) => (
                                            <div key={p.purchase_id} className="history-item">
                                                <div className="history-item-left">
                                                    <span className="history-invoice">{p.purchase_order_number}</span>
                                                    <span className="history-date">{new Date(p.purchase_date || p.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                </div>
                                                <div style={{ textAlign: 'right' }}>
                                                    <span className="history-amount">{formatINR(p.total_amount)}</span>
                                                    <span className={`badge badge-${p.payment_status === 'paid' ? 'success' : 'warning'}`} style={{ marginLeft: 8 }}>{p.payment_status}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                            {history.payments.length > 0 && (
                                <>
                                    <h4 className="form-section-title">Payments</h4>
                                    <div className="history-list">
                                        {history.payments.map((p) => (
                                            <div key={p.payment_id} className="history-item">
                                                <div className="history-item-left">
                                                    <span className="history-invoice">{p.payment_method} — {p.reference_number || 'N/A'}</span>
                                                    <span className="history-date">{new Date(p.payment_date || p.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                </div>
                                                <span className="history-amount">{formatINR(p.amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                            {history.purchases.length === 0 && history.payments.length === 0 && (
                                <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>No history found</p>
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
                            <h2>Delete Vendor</h2>
                            <button className="modal-close" onClick={() => setShowDeleteModal(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            <p className="delete-msg">Are you sure you want to delete <strong>"{selectedItem.vendor_name}"</strong>?</p>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                            <button className="btn btn-danger" onClick={handleDelete} disabled={saving}>{saving ? 'Deleting...' : 'Delete Vendor'}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
