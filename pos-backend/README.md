# Vyapar POS — Backend API

A complete **GST-compliant POS & Inventory Management** backend built with **Node.js**, **Express**, and **PostgreSQL**.

---

## 🚀 Tech Stack

| Technology | Purpose |
|------------|---------|
| Node.js + Express | REST API server |
| PostgreSQL | Primary database |
| Redis (optional) | Caching layer |
| JWT | Authentication |
| Razorpay | Payment gateway |
| AWS S3 | Image uploads |
| PDFKit | Invoice PDF generation |
| Swagger | API documentation |

---

## 📁 Project Structure

```
pos-backend/
├── server.js                  # Entry point
├── package.json
├── .env                       # Environment config
├── .env.example               # Template for .env
│
├── src/
│   ├── app.js                 # Express app setup
│   │
│   ├── config/
│   │   ├── db.js              # PostgreSQL connection pool
│   │   ├── redis.js           # Redis client with fallback
│   │   └── swagger.js         # Swagger/OpenAPI config
│   │
│   ├── database/
│   │   ├── schema.sql         # Complete SQL schema (standalone)
│   │   ├── migrate.js         # Run migrations via Node.js
│   │   └── seed.js            # Seed default users & settings
│   │
│   ├── controllers/
│   │   ├── authController.js        # Login, register, token refresh
│   │   ├── inventoryController.js   # CRUD, stock, low-stock alerts
│   │   ├── customerController.js    # CRUD, search, purchase history
│   │   ├── vendorController.js      # CRUD, purchases, payments
│   │   ├── posController.js         # Billing, checkout, refunds
│   │   ├── dashboardController.js   # KPIs, notifications, GST
│   │   └── analyticsController.js   # Reports, charts, exports
│   │
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── inventoryRoutes.js
│   │   ├── customerRoutes.js
│   │   ├── vendorRoutes.js
│   │   ├── posRoutes.js
│   │   ├── dashboardRoutes.js
│   │   └── analyticsRoutes.js
│   │
│   ├── middlewares/
│   │   ├── auth.js            # JWT verification & role guard
│   │   ├── validate.js        # express-validator handler
│   │   ├── errorHandler.js    # Global error handler + 404
│   │   └── upload.js          # Multer file upload config
│   │
│   ├── services/
│   │   ├── razorpayService.js   # Payment gateway integration
│   │   ├── whatsappService.js   # WhatsApp Business API
│   │   ├── imageService.js      # S3 / local image uploads
│   │   └── pdfService.js        # Invoice PDF generation
│   │
│   └── utils/
│       ├── response.js          # Standardized API responses
│       ├── gstCalculator.js     # GST calculation engine
│       └── invoiceGenerator.js  # Sequential invoice numbers
│
└── uploads/
    └── products/              # Local image storage fallback
```

---

## ⚡ Quick Start

### 1. Prerequisites

- **Node.js** v18+
- **PostgreSQL** v14+
- **Redis** (optional — system works without it)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your database credentials:

```env
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/pos_db
JWT_SECRET=your-secret-key-here
FRONTEND_URL=http://localhost:5173
```

### 4. Create Database

```bash
# Using psql
psql -U postgres -c "CREATE DATABASE pos_db;"
```

### 5. Run Migrations & Seed

```bash
npm run migrate    # Creates all 14 tables
npm run seed       # Creates admin, manager, cashier users
```

### 6. Start Server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server runs at **http://localhost:5000**

---

## 🗄️ Database Schema

**14 Tables** with full relational integrity:

| # | Table | Description |
|---|-------|-------------|
| 1 | `users` | Admin, Manager, Cashier accounts |
| 2 | `refresh_tokens` | JWT refresh token storage |
| 3 | `business_settings` | Shop name, GST number, config |
| 4 | `vendors` | Supplier master with credit tracking |
| 5 | `customers` | Customer database with loyalty points |
| 6 | `inventory_items` | Product catalog (price, GST, stock) |
| 7 | `stock_movements` | Audit trail for every stock change |
| 8 | `transactions` | Sales records with GST breakdown |
| 9 | `transaction_items` | Line items per sale |
| 10 | `vendor_purchases` | Purchase orders from vendors |
| 11 | `vendor_purchase_items` | Line items per purchase |
| 12 | `vendor_payments` | Outgoing payments to vendors |
| 13 | `notifications` | Low stock alerts, reminders |
| 14 | `whatsapp_logs` | WhatsApp message audit log |

To create tables from SQL directly:

```bash
psql -U postgres -d pos_db -f src/database/schema.sql
```

---

## 🔐 Authentication

| Method | Description |
|--------|-------------|
| `POST /api/v1/auth/login` | Login → returns access + refresh token |
| `POST /api/v1/auth/register` | Create user (admin only) |
| `POST /api/v1/auth/logout` | Invalidate refresh token |
| `POST /api/v1/auth/refresh-token` | Get new access token |

**Default Users** (after seeding):

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@posapp.com` | `admin123` |
| Manager | `manager@posapp.com` | `manager123` |
| Cashier | `cashier1@posapp.com` | `cashier123` |

---

## 📡 API Endpoints

### Inventory
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/inventory/items` | List items (paginated) |
| POST | `/api/v1/inventory/items` | Create item |
| PUT | `/api/v1/inventory/items/:id` | Update item |
| DELETE | `/api/v1/inventory/items/:id` | Soft delete item |
| PATCH | `/api/v1/inventory/items/:id/stock` | Update stock |
| GET | `/api/v1/inventory/items/search?q=` | Search items |
| GET | `/api/v1/inventory/items/low-stock` | Low stock alerts |

### POS / Billing
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/pos/transactions` | Create sale |
| POST | `/api/v1/pos/cart/calculate` | Calculate cart with GST |
| GET | `/api/v1/pos/transactions/:id/invoice` | Download PDF invoice |
| POST | `/api/v1/pos/transactions/:id/refund` | Process refund |

### Customers & Vendors
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/POST | `/api/v1/customers` | List / Create |
| GET/POST | `/api/v1/vendors` | List / Create |
| POST | `/api/v1/vendors/:id/purchases` | Create purchase order |
| POST | `/api/v1/vendors/:id/payments` | Record payment |

### Dashboard & Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/dashboard/overview` | Business KPIs |
| GET | `/api/v1/dashboard/gst-summary` | GST liability report |
| GET | `/api/v1/analytics/sales` | Sales analytics |
| GET | `/api/v1/reports/export/excel` | Export Excel report |
| GET | `/api/v1/reports/export/pdf` | Export PDF report |

### 📖 Full API Docs

Visit **http://localhost:5000/api-docs** for interactive Swagger documentation.

---

## 🛡️ Security

- **bcrypt** password hashing (10 salt rounds)
- **JWT** access tokens (15min) + refresh tokens (7 days)
- **Helmet** HTTP security headers
- **Rate limiting** — 200 req/15min general, 20 req/15min for login
- **express-validator** input validation on all routes
- **CORS** whitelist for frontend origins
- **SQL parameterized queries** — no SQL injection

---

## 🏗️ Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default: 5000) |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Access token signing secret |
| `JWT_REFRESH_SECRET` | Yes | Refresh token signing secret |
| `FRONTEND_URL` | No | CORS allowed origin |
| `REDIS_URL` | No | Redis connection (optional) |
| `RAZORPAY_KEY_ID` | No | Razorpay API key |
| `AWS_ACCESS_KEY_ID` | No | S3 image uploads |
| `GUPSHUP_API_KEY` | No | WhatsApp Business API |

---

## 📜 Scripts

```bash
npm run dev       # Start with nodemon (auto-reload)
npm start         # Start production server
npm run migrate   # Create database tables
npm run seed      # Seed default users & settings
```

---

## 📄 License

MIT License — free for personal and commercial use.
