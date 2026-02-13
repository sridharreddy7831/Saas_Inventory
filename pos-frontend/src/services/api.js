import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const api = axios.create({
    baseURL: API_URL,
    headers: { 'Content-Type': 'application/json' },
});

// Request interceptor — attach token
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Response interceptor — handle 401
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;
        if (error.response?.status === 401 && !original._retry) {
            original._retry = true;
            const refreshToken = localStorage.getItem('refreshToken');
            if (refreshToken) {
                try {
                    const res = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken });
                    const { accessToken } = res.data.data;
                    localStorage.setItem('accessToken', accessToken);
                    original.headers.Authorization = `Bearer ${accessToken}`;
                    return api(original);
                } catch {
                    localStorage.clear();
                    window.location.href = '/login';
                }
            } else {
                localStorage.clear();
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

/* ---- Auth ---- */
export const authAPI = {
    login: (data) => api.post('/auth/login', data),
    logout: () => api.post('/auth/logout', { refreshToken: localStorage.getItem('refreshToken') }),
    register: (data) => api.post('/auth/register', data),
};

/* ---- Dashboard ---- */
export const dashboardAPI = {
    getOverview: () => api.get('/dashboard/overview'),
    getNotifications: (params) => api.get('/dashboard/notifications', { params }),
    markRead: (id) => api.patch(`/dashboard/notifications/${id}/read`),
    getReminders: () => api.get('/dashboard/reminders'),
    getGstSummary: (params) => api.get('/dashboard/gst-summary', { params }),
};

/* ---- Inventory ---- */
export const inventoryAPI = {
    getItems: (params) => api.get('/inventory/items', { params }),
    getItem: (id) => api.get(`/inventory/items/${id}`),
    createItem: (data) => api.post('/inventory/items', data),
    updateItem: (id, data) => api.put(`/inventory/items/${id}`, data),
    deleteItem: (id) => api.delete(`/inventory/items/${id}`),
    updateStock: (id, data) => api.patch(`/inventory/items/${id}/stock`, data),
    searchItems: (q) => api.get('/inventory/items/search', { params: { q } }),
    getLowStock: () => api.get('/inventory/items/low-stock'),
    uploadImage: (id, file) => {
        const formData = new FormData();
        formData.append('image', file);
        return api.post(`/inventory/items/${id}/image`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
};

/* ---- Customers ---- */
export const customerAPI = {
    getAll: (params) => api.get('/customers', { params }),
    getCustomers: (params) => api.get('/customers', { params }),
    get: (id) => api.get(`/customers/${id}`),
    getCustomer: (id) => api.get(`/customers/${id}`),
    create: (data) => api.post('/customers', data),
    createCustomer: (data) => api.post('/customers', data),
    update: (id, data) => api.put(`/customers/${id}`, data),
    updateCustomer: (id, data) => api.put(`/customers/${id}`, data),
    delete: (id) => api.delete(`/customers/${id}`),
    deleteCustomer: (id) => api.delete(`/customers/${id}`),
    search: (q) => api.get('/customers/search', { params: { q } }),
    searchCustomers: (q) => api.get('/customers/search', { params: { q } }),
    getPurchaseHistory: (id) => api.get(`/customers/${id}/history`),
    getHistory: (id) => api.get(`/customers/${id}/history`),
};

/* ---- Vendors ---- */
export const vendorAPI = {
    getAll: (params) => api.get('/vendors', { params }),
    getVendors: (params) => api.get('/vendors', { params }),
    get: (id) => api.get(`/vendors/${id}`),
    getVendor: (id) => api.get(`/vendors/${id}`),
    create: (data) => api.post('/vendors', data),
    createVendor: (data) => api.post('/vendors', data),
    update: (id, data) => api.put(`/vendors/${id}`, data),
    updateVendor: (id, data) => api.put(`/vendors/${id}`, data),
    delete: (id) => api.delete(`/vendors/${id}`),
    deleteVendor: (id) => api.delete(`/vendors/${id}`),
    search: (q) => api.get('/vendors', { params: { search: q } }),
    getHistory: (id) => api.get(`/vendors/${id}/history`),
    getPurchases: (id) => api.get(`/vendors/${id}/purchases`),
    getPayments: (id) => api.get(`/vendors/${id}/payments`),
    createPurchase: (id, data) => api.post(`/vendors/${id}/purchases`, data),
    createPayment: (id, data) => api.post(`/vendors/${id}/payments`, data),
    recordPayment: (id, data) => api.post(`/vendors/${id}/payments`, data),
};

/* ---- POS ---- */
export const posAPI = {
    createTransaction: (data) => api.post('/pos/transactions', data),
    getTransactions: (params) => api.get('/pos/transactions', { params }),
    getTransaction: (id) => api.get(`/pos/transactions/${id}`),
    calculateCart: (data) => api.post('/pos/cart/calculate', data),
    refund: (id, data) => api.post(`/pos/transactions/${id}/refund`, data),
    getInvoice: (id) => api.get(`/pos/transactions/${id}/invoice`, { responseType: 'blob' }),
};

/* ---- WhatsApp ---- */
export const whatsappAPI = {
    getStatus: () => api.get('/whatsapp/status'),
    getQR: () => api.get('/whatsapp/qr'),
    sendMessage: (data) => api.post('/whatsapp/send', data),
    disconnect: () => api.post('/whatsapp/disconnect'),
};

/* ---- Analytics ---- */
export const analyticsAPI = {
    getSales: (params) => api.get('/analytics/sales', { params }),
    getInventory: () => api.get('/analytics/inventory'),
    getVendors: () => api.get('/analytics/vendors'),
    getCustomers: () => api.get('/analytics/customers'),
};

/* ---- Reports ---- */
export const reportsAPI = {
    exportExcel: (params) => api.get('/reports/export/excel', { params, responseType: 'blob' }),
    exportCSV: (params) => api.get('/reports/export/csv', { params, responseType: 'blob' }),
    exportPDF: (params) => api.get('/reports/export/pdf', { params, responseType: 'blob' }),
};

export default api;
