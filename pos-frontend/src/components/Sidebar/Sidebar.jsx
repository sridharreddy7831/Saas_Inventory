import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
    MdDashboard, MdInventory2, MdPointOfSale, MdPeople,
    MdLocalShipping, MdBarChart, MdSettings, MdLogout,
    MdNotifications, MdStorefront, MdDarkMode, MdLightMode
} from 'react-icons/md';
import './Sidebar.css';

const navItems = [
    { path: '/', label: 'Dashboard', icon: <MdDashboard /> },
    { path: '/inventory', label: 'Inventory', icon: <MdInventory2 /> },
    { path: '/pos', label: 'POS Billing', icon: <MdPointOfSale /> },
    { path: '/customers', label: 'Customers & Billing', icon: <MdPeople /> },
    { path: '/vendors', label: 'Vendors', icon: <MdLocalShipping /> },
    { path: '/reports', label: 'Reports', icon: <MdBarChart /> },
    { path: '/settings', label: 'Settings', icon: <MdSettings /> },
];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <div className="brand-icon"><MdStorefront /></div>
                <div className="brand-info">
                    <h2>Vyapar POS</h2>
                    <span>Inventory Manager</span>
                </div>
            </div>

            <nav className="sidebar-nav">
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === '/'}
                        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    >
                        <span className="nav-icon">{item.icon}</span>
                        <span className="nav-label">{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="sidebar-footer">
                <div className="user-info">
                    <div className="user-avatar">
                        {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <div className="user-details">
                        <p className="user-name">{user?.full_name || 'User'}</p>
                        <span className="user-role">{user?.role || 'admin'}</span>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn-logout" onClick={toggleTheme} title="Switch Theme">
                        {theme === 'dark' ? <MdLightMode /> : <MdDarkMode />}
                    </button>
                    <button className="btn-logout" onClick={handleLogout} title="Logout">
                        <MdLogout />
                    </button>
                </div>
            </div>
        </aside>
    );
}
