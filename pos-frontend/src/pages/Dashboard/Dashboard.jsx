import { useState, useEffect, useCallback } from 'react';
import { dashboardAPI, whatsappAPI, inventoryAPI } from '../../services/api';
import {
    MdWhatsapp, MdNotifications, MdTrendingUp, MdShoppingCart,
    MdAccountBalanceWallet, MdReceipt, MdInventory2, MdRefresh,
    MdWarning, MdCheckCircle, MdPeople, MdQrCode2, MdClose,
    MdCircle
} from 'react-icons/md';
import toast from 'react-hot-toast';
import '../Inventory/Inventory.css';
import './Dashboard.css';

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notifications, setNotifications] = useState([]);
    const [lowStockItems, setLowStockItems] = useState([]);
    const [waStatus, setWaStatus] = useState('disconnected');
    const [waQR, setWaQR] = useState(null);
    const [showQR, setShowQR] = useState(false);
    const [showNotifs, setShowNotifs] = useState(false);

    const loadDashboard = useCallback(async () => {
        try {
            const [overviewRes, lowStockRes] = await Promise.all([
                dashboardAPI.getOverview(),
                inventoryAPI.getLowStock().catch(() => null),
            ]);
            setData(overviewRes.data.data);
            if (lowStockRes) {
                const d = lowStockRes.data.data || lowStockRes.data;
                setLowStockItems(d.items || d || []);
            }
            // Build notifications from data
            const notifs = [];
            const overview = overviewRes.data.data;
            if (overview?.inventory?.low_stock_items > 0) {
                notifs.push({ id: 1, type: 'warning', title: 'Low Stock Alert', msg: `${overview.inventory.low_stock_items} items are below minimum stock level`, time: 'Now' });
            }
            if (overview?.today?.total_transactions > 0) {
                notifs.push({ id: 2, type: 'success', title: 'Today\'s Sales', msg: `${overview.today.total_transactions} transactions — ₹${parseFloat(overview.today.total_revenue || 0).toLocaleString('en-IN')}`, time: 'Today' });
            }
            if (overview?.inventory?.out_of_stock_items > 0) {
                notifs.push({ id: 3, type: 'danger', title: 'Out of Stock', msg: `${overview.inventory.out_of_stock_items} items are out of stock`, time: 'Now' });
            }
            setNotifications(notifs);
        } catch (err) {
            toast.error('Failed to load dashboard');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadDashboard(); checkWhatsApp(); }, [loadDashboard]);

    const checkWhatsApp = async () => {
        try {
            const res = await whatsappAPI.getStatus();
            setWaStatus(res.data.data.status);
            if (res.data.data.qr) setWaQR(res.data.data.qr);
        } catch { setWaStatus('disconnected'); }
    };

    const connectWhatsApp = async () => {
        setShowQR(true);
        try {
            const res = await whatsappAPI.getQR();
            setWaStatus(res.data.data.status);
            setWaQR(res.data.data.qr);
            // Poll for status
            const interval = setInterval(async () => {
                try {
                    const st = await whatsappAPI.getStatus();
                    setWaStatus(st.data.data.status);
                    setWaQR(st.data.data.qr);
                    if (st.data.data.status === 'ready') {
                        clearInterval(interval);
                        toast.success('WhatsApp connected!');
                        setShowQR(false);
                    }
                } catch { clearInterval(interval); }
            }, 3000);
            // Stop polling after 2 minutes
            setTimeout(() => clearInterval(interval), 120000);
        } catch { toast.error('Failed to initialize WhatsApp'); }
    };

    const disconnectWhatsApp = async () => {
        try {
            await whatsappAPI.disconnect();
            setWaStatus('disconnected');
            setWaQR(null);
            toast.success('WhatsApp disconnected');
        } catch { toast.error('Failed to disconnect'); }
    };

    if (loading) {
        return <div className="loader-container" style={{ height: '80vh' }}><div className="spinner"></div></div>;
    }

    const today = data?.today || {};
    const month = data?.thisMonth || {};
    const inv = data?.inventory || {};
    const cust = data?.customers || {};

    const formatINR = (num) => '₹' + parseFloat(num || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    return (
        <div className="dashboard-v2">
            {/* Header */}
            <div className="dash-header">
                <div>
                    <h1>Dashboard</h1>
                    <p className="subtitle">Business overview synced with your database</p>
                </div>
                <div className="dash-header-actions">
                    {/* Notifications */}
                    <div className="notif-wrapper">
                        <button className="icon-action-btn" onClick={() => setShowNotifs(!showNotifs)}>
                            <MdNotifications />
                            {notifications.length > 0 && <span className="notif-badge">{notifications.length}</span>}
                        </button>
                        {showNotifs && (
                            <div className="notif-dropdown">
                                <div className="notif-dropdown-header">
                                    <h4>Notifications</h4>
                                    <button className="modal-close" style={{ width: 24, height: 24, fontSize: '0.8rem' }} onClick={() => setShowNotifs(false)}><MdClose /></button>
                                </div>
                                {notifications.length === 0 ? (
                                    <p className="notif-empty">No notifications</p>
                                ) : notifications.map(n => (
                                    <div key={n.id} className={`notif-item ${n.type}`}>
                                        {n.type === 'warning' && <MdWarning />}
                                        {n.type === 'success' && <MdCheckCircle />}
                                        {n.type === 'danger' && <MdWarning />}
                                        <div>
                                            <strong>{n.title}</strong>
                                            <p>{n.msg}</p>
                                            <span className="notif-time">{n.time}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* WhatsApp Connect */}
                    <button className={`wa-connect-btn ${waStatus === 'ready' ? 'connected' : ''}`}
                        onClick={waStatus === 'ready' ? disconnectWhatsApp : connectWhatsApp}>
                        <MdWhatsapp />
                        {waStatus === 'ready' ? 'Connected' : 'Connect WhatsApp'}
                    </button>

                    <button className="btn btn-outline btn-sm" onClick={() => { setLoading(true); loadDashboard(); }}>
                        <MdRefresh /> Refresh
                    </button>
                </div>
            </div>

            {/* ═══════ STAT CARDS ═══════ */}
            <div className="top-stats">
                <div className="top-stat-card blue">
                    <div className="top-stat-icon"><MdTrendingUp /></div>
                    <div className="top-stat-info">
                        <span className="top-stat-value">{formatINR(today.total_revenue)}</span>
                        <span className="top-stat-label">Today's Sales</span>
                    </div>
                </div>
                <div className="top-stat-card green">
                    <div className="top-stat-icon"><MdShoppingCart /></div>
                    <div className="top-stat-info">
                        <span className="top-stat-value">{today.total_transactions || 0}</span>
                        <span className="top-stat-label">Today's Orders</span>
                    </div>
                </div>
                <div className="top-stat-card orange">
                    <div className="top-stat-icon"><MdAccountBalanceWallet /></div>
                    <div className="top-stat-info">
                        <span className="top-stat-value">{formatINR(month.total_revenue)}</span>
                        <span className="top-stat-label">Monthly Revenue</span>
                    </div>
                </div>
                <div className="top-stat-card red">
                    <div className="top-stat-icon"><MdReceipt /></div>
                    <div className="top-stat-info">
                        <span className="top-stat-value">{month.total_transactions || 0}</span>
                        <span className="top-stat-label">Monthly Orders</span>
                    </div>
                </div>
                <div className="top-stat-card purple">
                    <div className="top-stat-icon"><MdInventory2 /></div>
                    <div className="top-stat-info">
                        <span className="top-stat-value">{inv.total_items || 0}</span>
                        <span className="top-stat-label">Total Products</span>
                    </div>
                </div>
            </div>

            {/* ═══════ MAIN GRID ═══════ */}
            <div className="dash-grid">
                {/* Quick Stats */}
                <div className="card">
                    <div className="card-header"><h3 className="card-title">Quick Stats</h3></div>
                    <div className="quick-stats-grid">
                        <div className="quick-stat">
                            <MdPeople className="qs-icon blue" />
                            <div>
                                <span className="qs-value">{cust.total_customers || 0}</span>
                                <span className="qs-label">Customers</span>
                            </div>
                        </div>
                        <div className="quick-stat">
                            <MdInventory2 className="qs-icon orange" />
                            <div>
                                <span className="qs-value">{inv.low_stock_items || 0}</span>
                                <span className="qs-label">Low Stock</span>
                            </div>
                        </div>
                        <div className="quick-stat">
                            <MdWarning className="qs-icon red" />
                            <div>
                                <span className="qs-value">{inv.out_of_stock_items || 0}</span>
                                <span className="qs-label">Out of Stock</span>
                            </div>
                        </div>
                        <div className="quick-stat">
                            <MdTrendingUp className="qs-icon green" />
                            <div>
                                <span className="qs-value">{formatINR(today.average_order_value || (parseFloat(today.total_revenue || 0) / Math.max(today.total_transactions || 1, 1)))}</span>
                                <span className="qs-label">Avg Order</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Low Stock Items */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Low Stock Alerts</h3>
                        <span className="badge badge-warning">{lowStockItems.length}</span>
                    </div>
                    <div className="low-stock-list">
                        {lowStockItems.length === 0 ? (
                            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 30 }}>All items well stocked ✅</p>
                        ) : lowStockItems.slice(0, 8).map(item => (
                            <div key={item.item_id} className="low-stock-item">
                                <div className="product-avatar" style={{ width: 32, height: 32, fontSize: '0.7rem', borderRadius: 8 }}>
                                    {item.item_name[0].toUpperCase()}
                                </div>
                                <div style={{ flex: 1 }}>
                                    <span className="product-name" style={{ fontSize: '0.8rem' }}>{item.item_name}</span>
                                    <span className="product-hsn">Min: {item.minimum_stock_level}</span>
                                </div>
                                <span className={`badge badge-${parseInt(item.current_stock) <= 0 ? 'danger' : 'warning'}`}>
                                    {item.current_stock} left
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* WhatsApp Status */}
                <div className="card wa-status-card">
                    <div className="card-header">
                        <h3 className="card-title"><MdWhatsapp style={{ color: '#25d366' }} /> WhatsApp</h3>
                        <span className={`wa-status-dot ${waStatus}`}>
                            <MdCircle /> {waStatus === 'ready' ? 'Connected' : waStatus === 'qr' ? 'Scan QR' : 'Not Connected'}
                        </span>
                    </div>
                    <div className="wa-status-body">
                        {waStatus === 'ready' ? (
                            <div className="wa-connected">
                                <MdCheckCircle className="wa-connected-icon" />
                                <p>WhatsApp is connected and ready to send bills.</p>
                                <button className="btn btn-outline btn-sm" onClick={disconnectWhatsApp}>Disconnect</button>
                            </div>
                        ) : (
                            <div className="wa-disconnected">
                                <MdQrCode2 className="wa-disconnected-icon" />
                                <p>Connect WhatsApp to send bills directly to customers.</p>
                                <button className="btn btn-primary btn-sm" onClick={connectWhatsApp}>
                                    <MdWhatsapp /> Connect Now
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Recent Transactions */}
                <div className="card" style={{ gridColumn: 'span 2' }}>
                    <div className="card-header"><h3 className="card-title">Recent Transactions</h3></div>
                    <div className="table-container">
                        <table className="crud-table">
                            <thead>
                                <tr>
                                    <th>Invoice</th>
                                    <th>Customer</th>
                                    <th className="text-right">Amount</th>
                                    <th>Method</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data?.recentTransactions?.length > 0 ? (
                                    data.recentTransactions.map((txn) => (
                                        <tr key={txn.transaction_id}>
                                            <td><strong>{txn.invoice_number}</strong></td>
                                            <td>{txn.customer_name || 'Walk-in'}</td>
                                            <td className="text-right text-success fw-600">{formatINR(txn.total_amount)}</td>
                                            <td><span className="badge badge-info">{txn.payment_method}</span></td>
                                            <td><span className={`badge badge-${txn.payment_status === 'completed' ? 'success' : 'warning'}`}>{txn.payment_status}</span></td>
                                            <td className="text-muted">{new Date(txn.transaction_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>No transactions yet</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* ═══════ QR CODE MODAL ═══════ */}
            {showQR && (
                <div className="modal-overlay" onClick={() => setShowQR(false)}>
                    <div className="modal-content modal-sm" onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
                        <div className="modal-header">
                            <h2><MdWhatsapp style={{ color: '#25d366' }} /> Scan QR Code</h2>
                            <button className="modal-close" onClick={() => setShowQR(false)}><MdClose /></button>
                        </div>
                        <div className="modal-body" style={{ padding: 30 }}>
                            {waQR ? (
                                <>
                                    <img src={waQR} alt="WhatsApp QR" style={{ width: 260, height: 260, borderRadius: 12 }} />
                                    <p style={{ marginTop: 16, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                        Open WhatsApp on your phone → Settings → Linked Devices → Link a Device
                                    </p>
                                </>
                            ) : waStatus === 'ready' ? (
                                <div className="wa-connected">
                                    <MdCheckCircle className="wa-connected-icon" />
                                    <p>Already connected!</p>
                                </div>
                            ) : (
                                <>
                                    <div className="spinner" style={{ margin: '30px auto' }}></div>
                                    <p style={{ color: 'var(--text-muted)' }}>Generating QR code...</p>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
