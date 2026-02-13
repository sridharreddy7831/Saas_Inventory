import { useState, useEffect, useRef } from 'react';
import { inventoryAPI, posAPI, customerAPI, whatsappAPI } from '../../services/api';
import {
    MdShoppingCart, MdAdd, MdRemove, MdDelete, MdSearch,
    MdPerson, MdPersonAdd, MdReceipt, MdClose, MdPayment,
    MdWhatsapp, MdCheck, MdGridView, MdViewList, MdQrCodeScanner,
    MdClearAll, MdLocalOffer
} from 'react-icons/md';
import toast from 'react-hot-toast';
import '../Inventory/Inventory.css';
import './POS.css';

export default function POS() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [cart, setCart] = useState([]);
    const [customer, setCustomer] = useState(null);
    const [showCheckout, setShowCheckout] = useState(false);
    const [payMethod, setPayMethod] = useState('cash');
    const [processing, setProcessing] = useState(false);
    const [sendWhatsApp, setSendWhatsApp] = useState(true);
    const [categories, setCategories] = useState([]);
    const [activeCategory, setActiveCategory] = useState('All');
    const [viewMode, setViewMode] = useState('grid'); // grid or list
    const [couponCode, setCouponCode] = useState('');
    const [discount, setDiscount] = useState(0);
    const [discountPercent, setDiscountPercent] = useState(0);
    const searchRef = useRef();

    // Customer search state (in bill summary)
    const [customerPhone, setCustomerPhone] = useState('');
    const [customerSearching, setCustomerSearching] = useState(false);
    const [customerResults, setCustomerResults] = useState([]);
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
    const [showNewCustomerInline, setShowNewCustomerInline] = useState(false);
    const [newCustName, setNewCustName] = useState('');

    // Quick Add Item State
    const [showAddModal, setShowAddModal] = useState(false);
    const [newItemForm, setNewItemForm] = useState({
        item_name: '', category: '', selling_price: '', cost_price: '', current_stock: '', mrp: ''
    });
    const [savingItem, setSavingItem] = useState(false);

    useEffect(() => { loadItems(); }, []);

    const loadItems = async () => {
        try {
            const res = await inventoryAPI.getItems({ limit: 200 });
            const d = res.data.data || res.data;
            const allItems = (d.items || d || []).filter(i => parseInt(i.current_stock) > 0);
            setItems(allItems);
            const cats = ['All', ...new Set(allItems.map(i => i.category).filter(Boolean))];
            setCategories(cats);
        } catch { toast.error('Failed to load items'); }
        finally { setLoading(false); }
    };

    const filteredItems = items.filter(item => {
        const matchSearch = !search || item.item_name.toLowerCase().includes(search.toLowerCase()) ||
            (item.sku && item.sku.toLowerCase().includes(search.toLowerCase())) ||
            (item.barcode && item.barcode.includes(search));
        const matchCat = activeCategory === 'All' || item.category === activeCategory;
        return matchSearch && matchCat;
    });

    const addToCart = (item) => {
        setCart(prev => {
            const existing = prev.find(c => c.item_id === item.item_id);
            if (existing) {
                if (existing.quantity >= parseInt(item.current_stock)) {
                    toast.error('Not enough stock');
                    return prev;
                }
                return prev.map(c => c.item_id === item.item_id ? { ...c, quantity: c.quantity + 1 } : c);
            }
            return [...prev, {
                item_id: item.item_id, item_name: item.item_name,
                selling_price: parseFloat(item.selling_price), mrp: parseFloat(item.mrp),
                gst_rate: parseFloat(item.gst_rate || 0), quantity: 1,
                max_stock: parseInt(item.current_stock), category: item.category,
            }];
        });
    };

    const updateQty = (itemId, delta) => {
        setCart(prev => prev.map(c => {
            if (c.item_id !== itemId) return c;
            const newQty = c.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > c.max_stock) { toast.error('Not enough stock'); return c; }
            return { ...c, quantity: newQty };
        }).filter(Boolean));
    };

    const removeFromCart = (itemId) => setCart(prev => prev.filter(c => c.item_id !== itemId));
    const clearCart = () => { setCart([]); setDiscount(0); setDiscountPercent(0); setCouponCode(''); };

    const subtotal = cart.reduce((s, c) => s + c.selling_price * c.quantity, 0);
    const discountAmount = discount;
    const taxableAmount = subtotal - discountAmount;
    const gstTotal = cart.reduce((s, c) => s + (c.selling_price * c.quantity * c.gst_rate / (100 + c.gst_rate)), 0);
    const cgst = gstTotal / 2;
    const sgst = gstTotal / 2;
    const grandTotal = subtotal - discountAmount;
    const totalItems = cart.reduce((s, c) => s + c.quantity, 0);

    // Customer search by phone
    const handleCustomerPhoneSearch = async (phone) => {
        setCustomerPhone(phone);

        if (phone.length < 3) {
            setCustomerResults([]);
            setShowCustomerDropdown(false);
            setShowNewCustomerInline(false);
            return;
        }

        setCustomerSearching(true);
        try {
            const res = await customerAPI.search(phone);
            const d = res.data.data || res.data;
            const results = d.customers || d || [];
            setCustomerResults(results);
            setShowCustomerDropdown(true);

            if (results.length === 0 && phone.length >= 10) {
                setShowNewCustomerInline(true);
            } else {
                setShowNewCustomerInline(false);
            }
        } catch {
            setCustomerResults([]);
            if (phone.length >= 10) setShowNewCustomerInline(true);
        }
        finally { setCustomerSearching(false); }
    };

    const selectCustomer = (c) => {
        setCustomer(c);
        setCustomerPhone(c.phone || '');
        setShowCustomerDropdown(false);
        setShowNewCustomerInline(false);
        toast.success(`Customer: ${c.full_name}`);
    };

    const createQuickCustomer = async () => {
        if (!customerPhone || customerPhone.length < 10) {
            toast.error('Enter valid 10-digit mobile number');
            return;
        }
        const name = newCustName.trim() || `Customer ${customerPhone.slice(-4)}`;
        try {
            const res = await customerAPI.create({
                full_name: name,
                phone: customerPhone,
                customer_type: 'offline'
            });
            const created = res.data.data;
            setCustomer(created);
            setShowCustomerDropdown(false);
            setShowNewCustomerInline(false);
            setNewCustName('');
            toast.success(`New offline customer created: ${created.full_name}`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create customer');
        }
    };

    const removeCustomer = () => {
        setCustomer(null);
        setCustomerPhone('');
        setCustomerResults([]);
        setShowCustomerDropdown(false);
    };

    // Apply coupon
    const applyCoupon = () => {
        if (!couponCode.trim()) { toast.error('Enter a coupon code'); return; }
        // Simple demo: apply 10% discount for any coupon
        const percent = 10;
        const disc = Math.round(subtotal * (percent / 100));
        setDiscount(disc);
        setDiscountPercent(percent);
        toast.success(`Coupon applied! ${percent}% discount (₹${disc})`);
    };

    // Checkout
    const handleCheckout = async () => {
        if (cart.length === 0) return;
        setProcessing(true);
        try {
            const transactionData = {
                items: cart.map(c => ({
                    item_id: c.item_id, item_name: c.item_name,
                    quantity: c.quantity, unit_price: c.selling_price,
                    gst_rate: c.gst_rate,
                })),
                payment_method: payMethod,
                customer_id: customer?.customer_id || null,
                cart_discount_percentage: discountPercent,
            };
            const res = await posAPI.createTransaction(transactionData);
            const txn = res.data.data;
            toast.success(`Bill #${txn.invoice_number} created — ₹${grandTotal.toLocaleString('en-IN')}`);

            if (sendWhatsApp && customer?.phone) {
                try {
                    const billMsg = `🧾 *Invoice: ${txn.invoice_number}*\n` +
                        `Date: ${new Date().toLocaleDateString('en-IN')}\n\n` +
                        cart.map(c => `• ${c.item_name} x${c.quantity} — ₹${(c.selling_price * c.quantity).toLocaleString('en-IN')}`).join('\n') +
                        `\n\n*Total: ₹${grandTotal.toLocaleString('en-IN')}*\n` +
                        `Payment: ${payMethod.toUpperCase()}\n\nThank you for your purchase! 🙏`;
                    await whatsappAPI.sendMessage({ phone: customer.phone, message: billMsg });
                    toast.success('Bill sent via WhatsApp!');
                } catch { toast.error('WhatsApp send failed'); }
            }

            setCart([]);
            setCustomer(null);
            setCustomerPhone('');
            setShowCheckout(false);
            setSendWhatsApp(false);
            setDiscount(0);
            setDiscountPercent(0);
            setCouponCode('');
            loadItems(); // Refresh stock
        } catch (err) { toast.error(err.response?.data?.message || 'Transaction failed'); }
        finally { setProcessing(false); }
    };

    const formatINR = (v) => '₹' + parseFloat(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

    const getStockBadge = (item) => {
        const stock = parseInt(item.current_stock);
        const min = parseInt(item.minimum_stock_level || 10);
        if (stock <= 0) return <span className="pos-stock-badge out">Out of Stock</span>;
        if (stock <= min) return <span className="pos-stock-badge low">Low Stock</span>;
        return <span className="pos-stock-badge in">In Stock</span>;
    };

    const getAvgGstRate = () => {
        if (cart.length === 0) return 0;
        const totalGst = cart.reduce((s, c) => s + c.gst_rate, 0);
        return Math.round(totalGst / cart.length / 2);
    };

    const handleSaveItem = async (e) => {
        e.preventDefault();
        if (!newItemForm.item_name || !newItemForm.selling_price) {
            toast.error('Name and Price are required'); return;
        }
        setSavingItem(true);
        try {
            await inventoryAPI.createItem({
                ...newItemForm,
                cost_price: parseFloat(newItemForm.cost_price || 0),
                selling_price: parseFloat(newItemForm.selling_price),
                mrp: parseFloat(newItemForm.mrp || newItemForm.selling_price),
                current_stock: parseInt(newItemForm.current_stock || 0),
                gst_rate: 18 // Default
            });
            toast.success('Item created successfully');
            setShowAddModal(false);
            setNewItemForm({ item_name: '', category: '', selling_price: '', cost_price: '', current_stock: '', mrp: '' });
            loadItems();
        } catch (err) { toast.error('Failed to create item'); }
        finally { setSavingItem(false); }
    };

    return (
        <div className="pos-layout-v2">
            {/* ═══════ LEFT: PRODUCT BROWSING ═══════ */}
            <div className="pos-products-panel">
                {/* Header */}
                <div className="pos-products-header">
                    <div>
                        <h1 className="pos-title">Billing Dashboard</h1>
                        <p className="pos-breadcrumb">Dashboard  &gt;  Billing</p>
                    </div>
                </div>

                {/* Search + Category + View Mode */}
                <div className="pos-controls">
                    <div className="pos-search-v2">
                        <MdSearch className="pos-search-ico" />
                        <input
                            ref={searchRef}
                            type="text"
                            placeholder="Search by name, SKU or barcode"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                        <button className="pos-scan-btn" title="Scan barcode"><MdQrCodeScanner /></button>
                    </div>
                    <div className="pos-controls-right">
                        <select
                            className="pos-category-select"
                            value={activeCategory}
                            onChange={e => setActiveCategory(e.target.value)}
                        >
                            {categories.map(cat => (
                                <option key={cat} value={cat}>{cat === 'All' ? 'Categories' : cat}</option>
                            ))}
                        </select>
                        <div className="pos-view-toggle">
                            <button className={`pos-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                                onClick={() => setViewMode('grid')}><MdGridView /></button>
                            <button className={`pos-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                                onClick={() => setViewMode('list')}><MdViewList /></button>
                        </div>
                    </div>
                </div>

                {/* Product Grid */}
                {loading ? (
                    <div className="crud-loader"><div className="spinner"></div></div>
                ) : (
                    <div className={`pos-products-grid ${viewMode}`}>
                        {/* Add new product card */}
                        <div className="pos-product-card add-new" onClick={() => setShowAddModal(true)}>
                            <div className="pos-product-img-wrap add-new-wrap">
                                <MdAdd className="add-new-icon" />
                            </div>
                            <div className="pos-product-details">
                                <span className="pos-product-name">Add New Product</span>
                            </div>
                        </div>

                        {filteredItems.length === 0 ? (
                            <div className="pos-no-products">No products found</div>
                        ) : filteredItems.map(item => {
                            const inCart = cart.find(c => c.item_id === item.item_id);
                            return (
                                <div key={item.item_id} className={`pos-product-card ${inCart ? 'in-cart' : ''}`}>
                                    <div className="pos-product-img-wrap">
                                        {item.item_image_url ? (
                                            <img
                                                src={item.item_image_url.startsWith('http') ? item.item_image_url : `http://localhost:5000/${item.item_image_url}`}
                                                alt={item.item_name}
                                                className="pos-product-img"
                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                                            />
                                        ) : null}
                                        <div className="pos-product-avatar" style={{ display: item.item_image_url ? 'none' : 'flex' }}>
                                            {item.item_name[0].toUpperCase()}
                                        </div>
                                        {getStockBadge(item)}
                                    </div>
                                    <div className="pos-product-details">
                                        <span className="pos-product-name">{item.item_name}</span>
                                        {item.category && <span className="pos-product-cat">{item.category}</span>}
                                        <div className="pos-product-pricing">
                                            {item.mrp > item.selling_price && (
                                                <span className="pos-product-mrp">{formatINR(item.mrp)}</span>
                                            )}
                                            <span className="pos-product-price">{formatINR(item.selling_price)}</span>
                                        </div>
                                        <span className="pos-product-stock">Stock: {item.current_stock}</span>
                                    </div>
                                    <button className="pos-add-btn" onClick={() => addToCart(item)}>
                                        <MdAdd />
                                    </button>
                                    {inCart && <div className="pos-cart-badge">{inCart.quantity}</div>}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* ═══════ RIGHT: BILL SUMMARY ═══════ */}
            <div className="pos-bill-panel">
                {/* Customer Search Header */}
                <div className="pos-bill-search-wrap">
                    <div className="pos-bill-search-box">
                        <MdSearch className="pos-bill-search-ico" />
                        <input
                            type="text"
                            placeholder={customer ? customer.full_name : "Search by mobile number..."}
                            value={customerPhone}
                            onChange={e => handleCustomerPhoneSearch(e.target.value)}
                            disabled={!!customer}
                        />
                        {customer && (
                            <button className="pos-customer-clear" onClick={removeCustomer}><MdClose /></button>
                        )}
                    </div>

                    {/* Customer suggestions dropdown */}
                    {showCustomerDropdown && customerResults.length > 0 && (
                        <div className="pos-customer-dropdown">
                            {customerResults.map(c => (
                                <div key={c.customer_id} className="pos-customer-option" onClick={() => selectCustomer(c)}>
                                    <div className="pos-customer-option-avatar">{(c.full_name || '?')[0].toUpperCase()}</div>
                                    <div>
                                        <strong>{c.full_name}</strong>
                                        <span>{c.phone}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Create new customer inline */}
                    {showNewCustomerInline && !customer && (
                        <div className="pos-new-customer-inline">
                            <p className="pos-new-cust-msg">No customer found with this number</p>
                            <input
                                className="pos-new-cust-name"
                                type="text"
                                placeholder="Customer name (optional)"
                                value={newCustName}
                                onChange={e => setNewCustName(e.target.value)}
                            />
                            <button className="pos-new-cust-btn" onClick={createQuickCustomer}>
                                <MdPersonAdd /> Create Offline Customer
                            </button>
                        </div>
                    )}
                </div>

                {/* Bill Summary Header */}
                <div className="pos-bill-header">
                    <h3>Bill Summary</h3>
                    {cart.length > 0 && (
                        <button className="pos-clear-all" onClick={clearCart}>Clear All</button>
                    )}
                </div>

                {/* Cart Items */}
                <div className="pos-bill-items">
                    {cart.length === 0 ? (
                        <div className="pos-bill-empty">
                            <MdShoppingCart className="pos-bill-empty-ico" />
                            <p>No items added</p>
                            <span>Click + on products to add them</span>
                        </div>
                    ) : cart.map(item => (
                        <div key={item.item_id} className="pos-bill-item">
                            <div className="pos-bill-item-info">
                                <span className="pos-bill-item-name">{item.item_name}</span>
                                <div className="pos-bill-item-controls">
                                    <button className="pos-qty-btn" onClick={() => updateQty(item.item_id, -1)}>
                                        <MdRemove />
                                    </button>
                                    <span className="pos-qty-val">{item.quantity}</span>
                                    <button className="pos-qty-btn" onClick={() => updateQty(item.item_id, 1)}>
                                        <MdAdd />
                                    </button>
                                </div>
                            </div>
                            <div className="pos-bill-item-right">
                                <button className="pos-bill-item-remove" onClick={() => removeFromCart(item.item_id)}>
                                    <MdDelete />
                                </button>
                                <span className="pos-bill-item-calc">
                                    {formatINR(item.selling_price)} × {item.quantity}
                                </span>
                                <span className="pos-bill-item-total">{formatINR(item.selling_price * item.quantity)}</span>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Coupon & Totals */}
                {cart.length > 0 && (
                    <div className="pos-bill-footer">
                        {/* Discount Section */}
                        <div className="pos-discount-section">
                            <h4>Apply Discount</h4>
                            <div className="pos-coupon-row">
                                <div className="pos-coupon-input-wrap">
                                    <MdLocalOffer className="pos-coupon-ico" />
                                    <input
                                        type="text"
                                        placeholder="Enter coupon code"
                                        value={couponCode}
                                        onChange={e => setCouponCode(e.target.value)}
                                    />
                                </div>
                                <button className="pos-apply-coupon" onClick={applyCoupon}>Apply Code</button>
                            </div>
                        </div>

                        {/* Summary */}
                        <div className="pos-summary">
                            <div className="pos-summary-row">
                                <span>Subtotal</span>
                                <span>{formatINR(subtotal)}</span>
                            </div>
                            <div className="pos-summary-row">
                                <span>Discount</span>
                                <span>{formatINR(discountAmount)}</span>
                            </div>
                            <div className="pos-summary-row">
                                <span>Taxable Amount</span>
                                <span>{formatINR(taxableAmount)}</span>
                            </div>
                            <div className="pos-summary-row sub">
                                <span>CGST ({getAvgGstRate()}%)</span>
                                <span>{formatINR(cgst)}</span>
                            </div>
                            <div className="pos-summary-row sub">
                                <span>SGST ({getAvgGstRate()}%)</span>
                                <span>{formatINR(sgst)}</span>
                            </div>
                            <div className="pos-summary-row">
                                <span>Total GST</span>
                                <span>{formatINR(gstTotal)}</span>
                            </div>
                            <div className="pos-summary-row total">
                                <span>Grand Total</span>
                                <span>{formatINR(grandTotal)}</span>
                            </div>
                        </div>

                        <button className="pos-proceed-btn" onClick={() => setShowCheckout(true)}>
                            <MdPayment /> Proceed to Payment
                        </button>
                    </div>
                )}
            </div>

            {/* ═══════ CHECKOUT MODAL ═══════ */}
            {showCheckout && (
                <div className="modal-overlay" onClick={() => setShowCheckout(false)}>
                    <div className="modal-content modal-sm" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2><MdReceipt /> Checkout</h2>
                            <button className="modal-close" onClick={() => setShowCheckout(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body">
                            <div className="checkout-total">{formatINR(grandTotal)}</div>
                            <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 20 }}>
                                {totalItems} item(s) • {customer ? customer.full_name : 'Walk-in Customer'}
                            </p>
                            <div className="form-group">
                                <label className="form-label">Payment Method</label>
                                <div className="radio-group">
                                    {[{ val: 'cash', label: '💵 Cash' }, { val: 'upi', label: '📱 UPI' },
                                    { val: 'card', label: '💳 Card' }, { val: 'bank_transfer', label: '🏦 Bank' },
                                    ].map(opt => (
                                        <label key={opt.val} className={`radio-card ${payMethod === opt.val ? 'selected success' : ''}`}>
                                            <input type="radio" name="pay" value={opt.val} checked={payMethod === opt.val}
                                                onChange={() => setPayMethod(opt.val)} /> {opt.label}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            {customer?.phone && (
                                <label className="whatsapp-toggle">
                                    <input type="checkbox" checked={sendWhatsApp} onChange={e => setSendWhatsApp(e.target.checked)} />
                                    <MdWhatsapp style={{ color: '#25d366', fontSize: 20 }} />
                                    Send bill via WhatsApp to {customer.phone}
                                </label>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setShowCheckout(false)}>Cancel</button>
                            <button className="btn btn-primary checkout-confirm" onClick={handleCheckout} disabled={processing}>
                                {processing ? 'Processing...' : <><MdCheck /> Complete Sale</>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* ═══════ ADD ITEM MODAL ═══════ */}
            {showAddModal && (
                <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Add New Item</h2>
                            <button className="modal-close" onClick={() => setShowAddModal(false)}><MdClose /></button>
                        </div>
                        <form onSubmit={handleSaveItem} className="modal-body">
                            <div className="form-group">
                                <label>Item Name *</label>
                                <input type="text" className="form-input" required
                                    value={newItemForm.item_name}
                                    onChange={e => setNewItemForm({ ...newItemForm, item_name: e.target.value })} />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Category</label>
                                    <input type="text" className="form-input" list="cat-list"
                                        value={newItemForm.category}
                                        onChange={e => setNewItemForm({ ...newItemForm, category: e.target.value })} />
                                    <datalist id="cat-list">
                                        {categories.filter(c => c !== 'All').map(c => <option key={c} value={c} />)}
                                    </datalist>
                                </div>
                                <div className="form-group">
                                    <label>Current Stock</label>
                                    <input type="number" className="form-input"
                                        value={newItemForm.current_stock}
                                        onChange={e => setNewItemForm({ ...newItemForm, current_stock: e.target.value })} />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Cost Price</label>
                                    <input type="number" className="form-input"
                                        value={newItemForm.cost_price}
                                        onChange={e => setNewItemForm({ ...newItemForm, cost_price: e.target.value })} />
                                </div>
                                <div className="form-group">
                                    <label>Selling Price *</label>
                                    <input type="number" className="form-input" required
                                        value={newItemForm.selling_price}
                                        onChange={e => setNewItemForm({ ...newItemForm, selling_price: e.target.value })} />
                                </div>
                                <div className="form-group">
                                    <label>MRP</label>
                                    <input type="number" className="form-input"
                                        value={newItemForm.mrp}
                                        onChange={e => setNewItemForm({ ...newItemForm, mrp: e.target.value })} />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-outline" onClick={() => setShowAddModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={savingItem}>
                                    {savingItem ? 'Saving...' : 'Create Item'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
