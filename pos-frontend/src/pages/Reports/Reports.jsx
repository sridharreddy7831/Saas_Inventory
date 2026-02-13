import { useState } from 'react';
import { analyticsAPI, reportsAPI } from '../../services/api';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import { MdFileDownload, MdBarChart, MdInventory2, MdPeople, MdLocalShipping } from 'react-icons/md';
import toast from 'react-hot-toast';
import './Reports.css';

const CHART_COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function Reports() {
    const [activeTab, setActiveTab] = useState('sales');
    const [salesData, setSalesData] = useState(null);
    const [inventoryData, setInventoryData] = useState(null);
    const [customerData, setCustomerData] = useState(null);
    const [vendorData, setVendorData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });
    const [loaded, setLoaded] = useState({});

    const loadReport = async (type) => {
        if (loaded[type]) return;
        setLoading(true);
        try {
            let res;
            switch (type) {
                case 'sales':
                    res = await analyticsAPI.getSales(dateRange.start_date ? dateRange : {});
                    setSalesData(res.data.data);
                    break;
                case 'inventory':
                    res = await analyticsAPI.getInventory();
                    setInventoryData(res.data.data);
                    break;
                case 'customers':
                    res = await analyticsAPI.getCustomers();
                    setCustomerData(res.data.data);
                    break;
                case 'vendors':
                    res = await analyticsAPI.getVendors();
                    setVendorData(res.data.data);
                    break;
            }
            setLoaded({ ...loaded, [type]: true });
        } catch { toast.error('Failed to load report'); }
        finally { setLoading(false); }
    };

    const handleTabChange = (tab) => {
        setActiveTab(tab);
        loadReport(tab);
    };

    const exportReport = async (format) => {
        try {
            const params = { type: activeTab === 'sales' ? 'sales' : 'inventory', ...dateRange };
            let res;
            if (format === 'excel') res = await reportsAPI.exportExcel(params);
            else if (format === 'csv') res = await reportsAPI.exportCSV(params);
            else res = await reportsAPI.exportPDF(params);

            const blob = new Blob([res.data]);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${activeTab}_report.${format === 'excel' ? 'xlsx' : format}`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success(`${format.toUpperCase()} exported!`);
        } catch { toast.error('Export failed'); }
    };

    const tabs = [
        { key: 'sales', label: 'Sales', icon: <MdBarChart /> },
        { key: 'inventory', label: 'Inventory', icon: <MdInventory2 /> },
        { key: 'customers', label: 'Customers', icon: <MdPeople /> },
        { key: 'vendors', label: 'Vendors', icon: <MdLocalShipping /> },
    ];

    return (
        <div className="reports-page" style={{ animation: 'fadeIn 0.3s ease' }}>
            <div className="page-header">
                <div>
                    <h1>Reports & Analytics</h1>
                    <p className="subtitle">Business intelligence & data exports</p>
                </div>
                <div className="flex gap-sm">
                    <button className="btn btn-outline btn-sm" onClick={() => exportReport('excel')}><MdFileDownload /> Excel</button>
                    <button className="btn btn-outline btn-sm" onClick={() => exportReport('csv')}><MdFileDownload /> CSV</button>
                    <button className="btn btn-primary btn-sm" onClick={() => exportReport('pdf')}><MdFileDownload /> PDF</button>
                </div>
            </div>

            {/* Date Filter */}
            <div className="card mb-lg">
                <div className="flex gap-md items-center" style={{ flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Start Date</label>
                        <input className="form-input" type="date" value={dateRange.start_date}
                            onChange={(e) => setDateRange({ ...dateRange, start_date: e.target.value })} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">End Date</label>
                        <input className="form-input" type="date" value={dateRange.end_date}
                            onChange={(e) => setDateRange({ ...dateRange, end_date: e.target.value })} />
                    </div>
                    <button className="btn btn-primary btn-sm" style={{ marginTop: 18 }}
                        onClick={() => { setLoaded({}); loadReport(activeTab); }}>Apply Filter</button>
                </div>
            </div>

            {/* Tab Bar */}
            <div className="report-tabs mb-lg">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        className={`report-tab ${activeTab === tab.key ? 'active' : ''}`}
                        onClick={() => handleTabChange(tab.key)}
                    >
                        {tab.icon} {tab.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="loader-container"><div className="spinner"></div></div>
            ) : (
                <>
                    {/* Sales Report */}
                    {activeTab === 'sales' && salesData && (
                        <div className="charts-grid">
                            <div className="card chart-card">
                                <h3 className="card-title mb-md">Top Selling Items</h3>
                                <ResponsiveContainer width="100%" height={300}>
                                    <BarChart data={salesData.topSellingItems?.slice(0, 8) || []}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.1)" />
                                        <XAxis dataKey="item_name" stroke="#64748b" fontSize={11} angle={-20} textAnchor="end" height={60} />
                                        <YAxis stroke="#64748b" fontSize={11} />
                                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(148,163,184,.15)', borderRadius: 10, color: '#f1f5f9' }} />
                                        <Bar dataKey="total_quantity" fill="#6366f1" radius={[4, 4, 0, 0]} name="Qty Sold" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="card chart-card">
                                <h3 className="card-title mb-md">Top Cashiers</h3>
                                <ResponsiveContainer width="100%" height={300}>
                                    <BarChart data={salesData.topCashiers || []}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.1)" />
                                        <XAxis dataKey="full_name" stroke="#64748b" fontSize={11} />
                                        <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
                                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(148,163,184,.15)', borderRadius: 10, color: '#f1f5f9' }} />
                                        <Bar dataKey="total_sales" fill="#10b981" radius={[4, 4, 0, 0]} name="Total Sales" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    {/* Inventory Report */}
                    {activeTab === 'inventory' && inventoryData && (
                        <div className="charts-grid">
                            <div className="card chart-card">
                                <h3 className="card-title mb-md">Category Distribution</h3>
                                <ResponsiveContainer width="100%" height={300}>
                                    <PieChart>
                                        <Pie
                                            data={inventoryData.categoryDistribution || []}
                                            cx="50%" cy="50%" outerRadius={100} dataKey="item_count"
                                            label={({ category, item_count }) => `${category}: ${item_count}`}
                                        >
                                            {(inventoryData.categoryDistribution || []).map((_, i) => (
                                                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(148,163,184,.15)', borderRadius: 10, color: '#f1f5f9' }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="card chart-card">
                                <h3 className="card-title mb-md">Stock Status</h3>
                                <div className="stock-summary">
                                    <div className="stock-stat">
                                        <span className="stock-value text-success">{inventoryData.stockStatus?.healthy_stock || 0}</span>
                                        <span className="stock-label">Healthy</span>
                                    </div>
                                    <div className="stock-stat">
                                        <span className="stock-value text-warning">{inventoryData.stockStatus?.low_stock || 0}</span>
                                        <span className="stock-label">Low Stock</span>
                                    </div>
                                    <div className="stock-stat">
                                        <span className="stock-value text-danger">{inventoryData.stockStatus?.out_of_stock || 0}</span>
                                        <span className="stock-label">Out of Stock</span>
                                    </div>
                                </div>
                                <h4 className="mt-lg mb-md">Fast Moving Items</h4>
                                <div className="fast-items">
                                    {inventoryData.fastMovingItems?.slice(0, 5).map((item) => (
                                        <div key={item.item_id} className="fast-item">
                                            <span>{item.item_name}</span>
                                            <span className="badge badge-success">{item.total_sold_30d} sold</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Customer Report */}
                    {activeTab === 'customers' && customerData && (
                        <div className="charts-grid">
                            <div className="card">
                                <h3 className="card-title mb-md">Customer Stats</h3>
                                <div className="stats-grid" style={{ margin: 0 }}>
                                    <div className="stat-card primary">
                                        <div className="stat-value">{customerData.topCustomers?.length || 0}</div>
                                        <div className="stat-label">Top Customers</div>
                                    </div>
                                    <div className="stat-card success">
                                        <div className="stat-value">{customerData.newCustomers30d || 0}</div>
                                        <div className="stat-label">New (30d)</div>
                                    </div>
                                    <div className="stat-card accent">
                                        <div className="stat-value">{customerData.repeatCustomers || 0}</div>
                                        <div className="stat-label">Repeat Buyers</div>
                                    </div>
                                </div>
                            </div>
                            <div className="card">
                                <h3 className="card-title mb-md">Top Customers</h3>
                                <div className="table-container">
                                    <table className="data-table">
                                        <thead><tr><th>Name</th><th>Purchases</th><th>Points</th></tr></thead>
                                        <tbody>
                                            {customerData.topCustomers?.slice(0, 8).map((c) => (
                                                <tr key={c.customer_id}>
                                                    <td><strong>{c.full_name}</strong></td>
                                                    <td>₹{parseFloat(c.total_purchases).toFixed(0)}</td>
                                                    <td><span className="badge badge-warning">{c.loyalty_points}</span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Vendor Report */}
                    {activeTab === 'vendors' && vendorData && (
                        <div className="charts-grid">
                            <div className="card">
                                <h3 className="card-title mb-md">Outstanding Summary</h3>
                                <div className="stat-card danger" style={{ margin: '16px 0' }}>
                                    <div className="stat-value">₹{parseFloat(vendorData.outstandingPayments?.total_outstanding || 0).toFixed(0)}</div>
                                    <div className="stat-label">Total Outstanding to Vendors</div>
                                </div>
                                <p className="text-muted">{vendorData.outstandingPayments?.vendors_with_outstanding || 0} vendors with pending payments</p>
                            </div>
                            <div className="card">
                                <h3 className="card-title mb-md">Top Vendors by Purchase</h3>
                                <div className="table-container">
                                    <table className="data-table">
                                        <thead><tr><th>Vendor</th><th>Orders</th><th>Total</th><th>Outstanding</th></tr></thead>
                                        <tbody>
                                            {vendorData.topVendors?.map((v) => (
                                                <tr key={v.vendor_id}>
                                                    <td><strong>{v.vendor_name}</strong></td>
                                                    <td>{v.total_orders}</td>
                                                    <td>₹{parseFloat(v.total_purchase_amount).toFixed(0)}</td>
                                                    <td className={parseFloat(v.outstanding_balance) > 0 ? 'text-danger' : 'text-success'}>
                                                        ₹{parseFloat(v.outstanding_balance || 0).toFixed(0)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {!loading && !salesData && !inventoryData && !customerData && !vendorData && (
                        <div className="card empty-state">
                            <div className="icon"><MdBarChart /></div>
                            <h3>Select a report tab to view data</h3>
                            <button className="btn btn-primary mt-md" onClick={() => loadReport(activeTab)}>Load Report</button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
