import { useState, useEffect } from 'react';
import { dashboardAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { MdBusiness, MdSave, MdReceipt } from 'react-icons/md';
import toast from 'react-hot-toast';

export default function Settings() {
    const { user } = useAuth();
    const [gstSummary, setGstSummary] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadGstSummary();
    }, []);

    const loadGstSummary = async () => {
        setLoading(true);
        try {
            const res = await dashboardAPI.getGstSummary({});
            setGstSummary(res.data.data);
        } catch { }
        finally { setLoading(false); }
    };

    return (
        <div style={{ animation: 'fadeIn 0.3s ease' }}>
            <div className="page-header">
                <div>
                    <h1>Settings</h1>
                    <p className="subtitle">Configure your business & view GST info</p>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
                {/* Business Info */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title"><MdBusiness style={{ marginRight: 8 }} /> Business Information</h3>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Business Name</label>
                        <input className="form-input" defaultValue={import.meta.env.VITE_BUSINESS_NAME || 'Vyapar Store'} readOnly />
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label">GST Number</label>
                            <input className="form-input" defaultValue={import.meta.env.VITE_BUSINESS_GST || '—'} readOnly />
                        </div>
                        <div className="form-group">
                            <label className="form-label">State Code</label>
                            <input className="form-input" defaultValue={import.meta.env.VITE_BUSINESS_STATE || '27'} readOnly />
                        </div>
                    </div>
                    <p className="text-muted" style={{ fontSize: '0.78rem', marginTop: 8 }}>
                        Business settings are configured in the backend .env file
                    </p>
                </div>

                {/* User Profile */}
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">👤 Your Profile</h3>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Full Name</label>
                        <input className="form-input" value={user?.full_name || ''} readOnly />
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label">Email</label>
                            <input className="form-input" value={user?.email || ''} readOnly />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Role</label>
                            <input className="form-input" value={user?.role || ''} readOnly style={{ textTransform: 'capitalize' }} />
                        </div>
                    </div>
                </div>

                {/* GST Summary */}
                <div className="card" style={{ gridColumn: '1 / -1' }}>
                    <div className="card-header">
                        <h3 className="card-title"><MdReceipt style={{ marginRight: 8 }} /> GST Summary (This Month)</h3>
                        <button className="btn btn-outline btn-sm" onClick={loadGstSummary}>Refresh</button>
                    </div>

                    {loading ? (
                        <div className="loader-container"><div className="spinner"></div></div>
                    ) : gstSummary ? (
                        <div className="stats-grid" style={{ marginBottom: 0 }}>
                            <div className="stat-card success">
                                <div className="stat-value">₹{parseFloat(gstSummary.gst_collected?.total_gst_collected || 0).toFixed(2)}</div>
                                <div className="stat-label">GST Collected (Output)</div>
                            </div>
                            <div className="stat-card warning">
                                <div className="stat-value">₹{parseFloat(gstSummary.gst_paid?.total_gst_paid || 0).toFixed(2)}</div>
                                <div className="stat-label">GST Paid (Input)</div>
                            </div>
                            <div className="stat-card primary">
                                <div className="stat-value">₹{parseFloat(gstSummary.net_gst_liability || 0).toFixed(2)}</div>
                                <div className="stat-label">Net GST Liability</div>
                            </div>
                            <div className="stat-card accent">
                                <div className="stat-value">₹{parseFloat(gstSummary.gst_collected?.total_taxable_amount || 0).toFixed(2)}</div>
                                <div className="stat-label">Taxable Turnover</div>
                            </div>
                        </div>
                    ) : (
                        <p className="text-muted text-center">No GST data available</p>
                    )}
                </div>
            </div>
        </div>
    );
}
