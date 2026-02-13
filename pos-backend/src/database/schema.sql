-- ============================================================
-- Vyapar POS & Inventory Management System
-- Complete Database Schema — PostgreSQL
-- ============================================================
-- Generated: 2026-02-12
-- Database:  pos_db
-- Tables:    14
-- ============================================================

BEGIN;

-- ============================================================
-- 1. USERS
-- Stores admin, manager, and cashier accounts
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    user_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username            VARCHAR(50) UNIQUE NOT NULL,
    email               VARCHAR(255) UNIQUE NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    full_name           VARCHAR(100) NOT NULL,
    role                VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'manager', 'cashier')),
    is_active           BOOLEAN DEFAULT true,
    last_login_at       TIMESTAMP,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 2. REFRESH TOKENS
-- JWT refresh tokens for session management
-- ============================================================
CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token               TEXT NOT NULL,
    expires_at          TIMESTAMP NOT NULL,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 3. BUSINESS SETTINGS
-- Store-level configuration (GST info, invoice prefix, etc.)
-- ============================================================
CREATE TABLE IF NOT EXISTS business_settings (
    setting_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_name           VARCHAR(200) NOT NULL,
    shop_address        TEXT NOT NULL,
    gst_number          VARCHAR(15) UNIQUE NOT NULL,
    gst_rate            DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    state_code          VARCHAR(2) NOT NULL,
    email               VARCHAR(255),
    phone               VARCHAR(15),
    logo_url            TEXT,
    invoice_prefix      VARCHAR(10) DEFAULT 'INV',
    invoice_counter     INT DEFAULT 1,
    theme_settings      JSONB,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 4. VENDORS (Suppliers)
-- Vendor master with GST, credit tracking
-- ============================================================
CREATE TABLE IF NOT EXISTS vendors (
    vendor_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_name         VARCHAR(200) NOT NULL,
    business_name       VARCHAR(200),
    gst_number          VARCHAR(15) UNIQUE,
    email               VARCHAR(255),
    phone               VARCHAR(15) NOT NULL,
    address             TEXT,
    city                VARCHAR(100),
    state               VARCHAR(100),
    pincode             VARCHAR(10),
    payment_terms       VARCHAR(50),
    credit_limit        DECIMAL(12,2),
    outstanding_balance DECIMAL(12,2) DEFAULT 0.00,
    is_active           BOOLEAN DEFAULT true,
    notes               TEXT,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 5. CUSTOMERS
-- Customer master for both online and offline channels
-- ============================================================
CREATE TABLE IF NOT EXISTS customers (
    customer_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_type       VARCHAR(10) NOT NULL CHECK (customer_type IN ('online', 'offline', 'both')),
    full_name           VARCHAR(100) NOT NULL,
    email               VARCHAR(255),
    phone               VARCHAR(15) NOT NULL,
    address             TEXT,
    city                VARCHAR(100),
    state               VARCHAR(100),
    pincode             VARCHAR(10),
    password_hash       VARCHAR(255),
    loyalty_points      INT DEFAULT 0,
    total_purchases     DECIMAL(12,2) DEFAULT 0.00,
    last_purchase_date  TIMESTAMP,
    is_active           BOOLEAN DEFAULT true,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT email_or_phone_required CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

-- ============================================================
-- 6. INVENTORY ITEMS
-- Product catalog with pricing, GST, and stock info
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory_items (
    item_id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_name                   VARCHAR(200) NOT NULL,
    item_description            TEXT,
    item_image_url              TEXT,
    sku                         VARCHAR(50) UNIQUE,
    barcode                     VARCHAR(50) UNIQUE,
    category                    VARCHAR(100),
    vendor_id                   UUID REFERENCES vendors(vendor_id),
    cost_price                  DECIMAL(10,2) NOT NULL,
    selling_price               DECIMAL(10,2) NOT NULL,
    mrp                         DECIMAL(10,2) NOT NULL,
    discount_percentage         DECIMAL(5,2) DEFAULT 0.00,
    current_stock               INT NOT NULL DEFAULT 0,
    minimum_stock_level         INT DEFAULT 10,
    alert_threshold_percentage  DECIMAL(5,2) DEFAULT 20.00,
    hsn_code                    VARCHAR(8),
    gst_rate                    DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    unit_of_measure             VARCHAR(20) DEFAULT 'piece',
    is_active                   BOOLEAN DEFAULT true,
    created_at                  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_prices CHECK (selling_price <= mrp AND cost_price <= selling_price)
);

-- ============================================================
-- 7. STOCK MOVEMENTS
-- Audit trail for every stock change (purchase, sale, adjust)
-- ============================================================
CREATE TABLE IF NOT EXISTS stock_movements (
    movement_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id             UUID NOT NULL REFERENCES inventory_items(item_id),
    movement_type       VARCHAR(20) NOT NULL CHECK (movement_type IN ('purchase', 'sale', 'adjustment', 'return', 'damage', 'transfer')),
    quantity            INT NOT NULL,
    previous_stock      INT NOT NULL,
    new_stock           INT NOT NULL,
    reference_id        UUID,
    reference_type      VARCHAR(20),
    user_id             UUID REFERENCES users(user_id),
    notes               TEXT,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 8. TRANSACTIONS (Sales)
-- Completed POS sales with GST breakdown
-- ============================================================
CREATE TABLE IF NOT EXISTS transactions (
    transaction_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number      VARCHAR(50) UNIQUE NOT NULL,
    customer_id         UUID REFERENCES customers(customer_id),
    cashier_id          UUID NOT NULL REFERENCES users(user_id),
    transaction_date    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    subtotal            DECIMAL(12,2) NOT NULL,
    discount_amount     DECIMAL(12,2) DEFAULT 0.00,
    taxable_amount      DECIMAL(12,2) NOT NULL,
    cgst_amount         DECIMAL(12,2) DEFAULT 0.00,
    sgst_amount         DECIMAL(12,2) DEFAULT 0.00,
    igst_amount         DECIMAL(12,2) DEFAULT 0.00,
    total_gst           DECIMAL(12,2) NOT NULL,
    total_amount        DECIMAL(12,2) NOT NULL,
    payment_method      VARCHAR(20) NOT NULL CHECK (payment_method IN ('cash', 'card', 'upi', 'razorpay', 'mixed')),
    payment_status      VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
    razorpay_payment_id VARCHAR(100),
    razorpay_order_id   VARCHAR(100),
    notes               TEXT,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 9. TRANSACTION ITEMS (Line items per sale)
-- Each product sold in a transaction
-- ============================================================
CREATE TABLE IF NOT EXISTS transaction_items (
    line_item_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id      UUID NOT NULL REFERENCES transactions(transaction_id) ON DELETE CASCADE,
    item_id             UUID NOT NULL REFERENCES inventory_items(item_id),
    item_name           VARCHAR(200) NOT NULL,
    quantity            INT NOT NULL,
    unit_price          DECIMAL(10,2) NOT NULL,
    mrp                 DECIMAL(10,2) NOT NULL,
    discount_percentage DECIMAL(5,2) DEFAULT 0.00,
    discount_amount     DECIMAL(10,2) DEFAULT 0.00,
    taxable_amount      DECIMAL(12,2) NOT NULL,
    gst_rate            DECIMAL(5,2) NOT NULL,
    gst_amount          DECIMAL(12,2) NOT NULL,
    line_total          DECIMAL(12,2) NOT NULL,
    hsn_code            VARCHAR(8),
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 10. VENDOR PURCHASES (Purchase Orders)
-- Inward goods from vendors
-- ============================================================
CREATE TABLE IF NOT EXISTS vendor_purchases (
    purchase_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id               UUID NOT NULL REFERENCES vendors(vendor_id),
    purchase_order_number   VARCHAR(50) UNIQUE NOT NULL,
    invoice_number          VARCHAR(50),
    purchase_date           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    subtotal                DECIMAL(12,2) NOT NULL,
    gst_amount              DECIMAL(12,2) NOT NULL,
    total_amount            DECIMAL(12,2) NOT NULL,
    payment_status          VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid')),
    amount_paid             DECIMAL(12,2) DEFAULT 0.00,
    amount_due              DECIMAL(12,2) NOT NULL,
    due_date                DATE,
    notes                   TEXT,
    created_by              UUID REFERENCES users(user_id),
    created_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 11. VENDOR PURCHASE ITEMS (Line items per purchase)
-- Each product received in a purchase order
-- ============================================================
CREATE TABLE IF NOT EXISTS vendor_purchase_items (
    line_item_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_id         UUID NOT NULL REFERENCES vendor_purchases(purchase_id) ON DELETE CASCADE,
    item_id             UUID NOT NULL REFERENCES inventory_items(item_id),
    item_name           VARCHAR(200) NOT NULL,
    quantity            INT NOT NULL,
    unit_price          DECIMAL(10,2) NOT NULL,
    gst_rate            DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    gst_amount          DECIMAL(12,2) NOT NULL,
    line_total          DECIMAL(12,2) NOT NULL,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 12. VENDOR PAYMENTS
-- Outgoing payments tracked against vendors
-- ============================================================
CREATE TABLE IF NOT EXISTS vendor_payments (
    payment_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id           UUID NOT NULL REFERENCES vendors(vendor_id),
    purchase_id         UUID REFERENCES vendor_purchases(purchase_id),
    amount              DECIMAL(12,2) NOT NULL,
    payment_method      VARCHAR(20) NOT NULL CHECK (payment_method IN ('cash', 'card', 'upi', 'bank_transfer', 'cheque')),
    payment_date        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reference_number    VARCHAR(100),
    notes               TEXT,
    created_by          UUID REFERENCES users(user_id),
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 13. NOTIFICATIONS
-- In-app alerts (low stock, payment due, etc.)
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
    notification_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID REFERENCES users(user_id),
    title               VARCHAR(200) NOT NULL,
    message             TEXT NOT NULL,
    type                VARCHAR(30) NOT NULL CHECK (type IN ('low_stock', 'payment_due', 'order', 'system', 'reminder')),
    is_read             BOOLEAN DEFAULT false,
    reference_id        UUID,
    reference_type      VARCHAR(30),
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 14. WHATSAPP MESSAGE LOGS
-- Audit log for WhatsApp messages sent via Business API
-- ============================================================
CREATE TABLE IF NOT EXISTS whatsapp_logs (
    log_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_number        VARCHAR(15) NOT NULL,
    message_type        VARCHAR(30) NOT NULL,
    template_name       VARCHAR(100),
    status              VARCHAR(20) DEFAULT 'sent',
    reference_id        UUID,
    reference_type      VARCHAR(30),
    response_data       JSONB,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- ============================================================
-- INDEXES — Performance optimization
-- ============================================================

-- Inventory
CREATE INDEX IF NOT EXISTS idx_inventory_category    ON inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inventory_vendor       ON inventory_items(vendor_id);
CREATE INDEX IF NOT EXISTS idx_inventory_sku          ON inventory_items(sku);
CREATE INDEX IF NOT EXISTS idx_inventory_barcode      ON inventory_items(barcode);
CREATE INDEX IF NOT EXISTS idx_inventory_stock        ON inventory_items(current_stock);

-- Transactions
CREATE INDEX IF NOT EXISTS idx_transactions_date      ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_customer   ON transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_cashier    ON transactions(cashier_id);
CREATE INDEX IF NOT EXISTS idx_transactions_invoice    ON transactions(invoice_number);
CREATE INDEX IF NOT EXISTS idx_transaction_items_txn   ON transaction_items(transaction_id);

-- Stock Movements
CREATE INDEX IF NOT EXISTS idx_stock_movements_item   ON stock_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_date   ON stock_movements(created_at);

-- Customers
CREATE INDEX IF NOT EXISTS idx_customers_phone        ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_email        ON customers(email);

-- Vendors
CREATE INDEX IF NOT EXISTS idx_vendors_phone           ON vendors(phone);
CREATE INDEX IF NOT EXISTS idx_vendor_purchases_vendor ON vendor_purchases(vendor_id);

-- Notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user     ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read     ON notifications(is_read);

-- Auth
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user    ON refresh_tokens(user_id);

COMMIT;

-- ============================================================
-- USAGE:
-- Run this file against your PostgreSQL database:
--
--   psql -U postgres -d pos_db -f schema.sql
--
-- Or from pgAdmin: Open Query Tool → paste → Execute (F5)
-- ============================================================
