# Vyapar POS — Frontend

A premium **React** frontend for the Vyapar POS & Inventory Management System. Features a modern dark theme with glassmorphism, interactive charts, and real-time backend integration.

---

## 🚀 Tech Stack

| Technology | Purpose |
|------------|---------|
| React 19 | UI framework |
| Vite 7 | Build tool & dev server |
| React Router v7 | Client-side routing |
| Axios | HTTP client with interceptors |
| Recharts | Interactive charts & graphs |
| React Icons | Material Design icon set |
| React Hot Toast | Toast notifications |

---

## 📁 Project Structure

```
pos-frontend/
├── index.html                 # Entry HTML with Inter font
├── package.json
├── .env                       # API URL config
├── vite.config.js
│
├── public/
│   └── vite.svg
│
└── src/
    ├── main.jsx               # React root render
    ├── App.jsx                # Router, auth guards, layout
    ├── index.css              # Complete design system
    │
    ├── context/
    │   └── AuthContext.jsx    # Auth state, login/logout
    │
    ├── services/
    │   └── api.js             # Axios instance + all API calls
    │
    ├── components/
    │   └── Sidebar/
    │       ├── Sidebar.jsx    # Navigation sidebar
    │       └── Sidebar.css
    │
    └── pages/
        ├── Login/
        │   ├── Login.jsx      # Auth page with animated bg
        │   └── Login.css
        │
        ├── Dashboard/
        │   ├── Dashboard.jsx  # KPIs, charts, recent sales
        │   └── Dashboard.css
        │
        ├── Inventory/
        │   ├── Inventory.jsx  # CRUD, search, stock updates
        │   └── Inventory.css
        │
        ├── POS/
        │   ├── POS.jsx        # Billing terminal
        │   └── POS.css
        │
        ├── Customers/
        │   └── Customers.jsx  # Customer management
        │
        ├── Vendors/
        │   └── Vendors.jsx    # Vendor & purchase management
        │
        ├── Reports/
        │   ├── Reports.jsx    # Analytics & exports
        │   └── Reports.css
        │
        └── Settings/
            └── Settings.jsx   # Business info & GST summary
```

---

## ⚡ Quick Start

### 1. Prerequisites

- **Node.js** v18+
- **Backend API** running at `http://localhost:5000` (see backend README)

### 2. Install Dependencies

```bash
cd pos-frontend
npm install
```

### 3. Configure Environment

Create a `.env` file (or edit the existing one):

```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_BUSINESS_NAME=Vyapar Store
VITE_BUSINESS_GST=27AADCV1234A1Z5
VITE_BUSINESS_STATE=27
```

### 4. Start Development Server

```bash
npm run dev
```

App runs at **http://localhost:5173**

### 5. Login

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@posapp.com` | `admin123` |
| Manager | `manager@posapp.com` | `manager123` |
| Cashier | `cashier1@posapp.com` | `cashier123` |

---

## 📄 Pages

### 🔐 Login
- Animated gradient background with floating orbs
- Email/password form with visibility toggle
- Auto-redirect on successful login
- JWT stored in localStorage with auto-refresh

### 📊 Dashboard
- **6 KPI stat cards** — today's revenue, sales count, monthly revenue, products, low stock, customers
- **Revenue trend chart** — 30-day area chart
- **Payment method pie chart** — cash vs card vs UPI breakdown
- **Hourly sales bar chart** — peak hours visualization
- **Recent transactions list** — latest invoices with status badges

### 📦 Inventory Management
- **Data table** with sortable columns
- **Search** by name, SKU, or category
- **Add/Edit modal** with GST rate, HSN code, pricing fields
- **Stock update modal** — purchase, adjustment, return, damage tracking
- **Low stock highlighting** with warning badges
- **Pagination** for large product catalogs

### 🛒 POS Terminal
- **Live product search** with debounce (type to find)
- **Cart management** — add, remove, quantity +/- controls
- **Customer lookup** — optional, defaults to walk-in
- **Payment method selection** — Cash, Card, UPI chips
- **Real-time GST calculation** — CGST + SGST breakdown
- **Cart discount** — percentage-based
- **Checkout flow** — creates transaction, updates stock
- **Invoice PDF download** after successful sale

### 👥 Customers
- Customer list with loyalty points and purchase totals
- Add/Edit with phone, email, GST, address fields
- **Purchase history modal** — view all past transactions
- Search by name or phone

### 🚚 Vendors
- Vendor list with outstanding balance tracking
- **Record payment modal** — cash, UPI, bank transfer, cheque
- **Purchase & payment history modal** — complete vendor ledger
- Add/Edit with GST number and contact details

### 📈 Reports & Analytics
- **Tabbed interface** — Sales, Inventory, Customers, Vendors
- **Date range filter** — custom start/end date
- **Top selling items** bar chart
- **Top cashiers** by revenue
- **Category distribution** pie chart
- **Stock status** — healthy / low / out-of-stock counts
- **Fast moving items** list
- **Export buttons** — Excel, CSV, PDF download

### ⚙️ Settings
- Business information (read from environment)
- User profile display
- **Monthly GST summary** — collected, paid, net liability, taxable turnover

---

## 🎨 Design System

The app uses a **premium dark theme** with these design tokens:

| Token | Value | Usage |
|-------|-------|-------|
| `--primary` | `#6366f1` | Buttons, active states |
| `--accent` | `#06b6d4` | Secondary highlights |
| `--success` | `#10b981` | Positive values, stock OK |
| `--warning` | `#f59e0b` | Low stock, pending |
| `--danger` | `#ef4444` | Errors, out of stock |
| `--bg-base` | `#0f0f1a` | Page background |
| `--bg-surface` | `#1a1a2e` | Card backgrounds |

**Key design features:**
- Glassmorphism cards with `backdrop-filter: blur(12px)`
- Gradient accents and glowing button effects
- Smooth micro-animations (fade-in, slide-up)
- Custom scrollbar styling
- Responsive layout (mobile-friendly)
- Inter font from Google Fonts

---

## 🔗 API Integration

All API calls are centralized in `src/services/api.js`:

- **Axios interceptors** automatically attach JWT tokens
- **401 handling** — auto-refreshes expired tokens
- **Token refresh** — seamless re-authentication
- **Session persistence** — tokens stored in `localStorage`

```javascript
import { inventoryAPI } from './services/api';

// Example usage
const items = await inventoryAPI.getItems({ page: 1, limit: 20 });
const result = await inventoryAPI.createItem({ item_name: 'Widget', ... });
```

---

## 🏗️ Build for Production

```bash
npm run build     # Output → dist/
npm run preview   # Preview production build locally
```

The `dist/` folder can be deployed to any static hosting:
- **Netlify** / **Vercel** — drag and drop
- **Nginx** — serve the `dist/` folder
- **S3 + CloudFront** — for AWS hosting

---

## 📜 Scripts

```bash
npm run dev       # Start Vite dev server (port 5173)
npm run build     # Production build
npm run preview   # Preview production build
npm run lint      # Run ESLint
```

---

## 📄 License

MIT License — free for personal and commercial use.
