# MartPulse AI — Intelligent Retail Operations & Decision-Making System

**MartPulse AI** is a full-stack **MERN** web application built specifically for Indian supermarkets and retail grocery stores. It transforms daily billing, inventory, expense, and staff attendance records into actionable executive insights, automated alerts, and a **context-aware AI Business Copilot** grounded strictly in live MongoDB data.

---

## 1. Problem Statement & Solution Overview

### The Problem
Most independent supermarkets and local grocery stores rely on disconnected spreadsheets, paper registers, or basic billing software. As a result, store owners struggle to answer critical daily questions:
- *Which SKUs actually generate the most profit vs. gather dust on shelves?*
- *Which dairy/beverage items are about to expire or run out before the weekend rush?*
- *Why did electricity or wastage expenses spike this month?*
- *Which staff members need coaching due to recurring absences or late shifts?*
- *How much customer credit (pending dues) is currently stuck?*

### The Solution
**MartPulse AI** unifies operations in one crisp, owner-friendly system:
- **Real-time GST-ready POS Billing** that automatically decrements inventory, updates customer loyalty metrics, and raises `LOW_STOCK` alerts on the spot.
- **MongoDB Aggregation Analytics** powering a live Executive Dashboard with 30-day vs previous 30-day MoM growth, revenue-vs-expense trends, top 5 vs slow-moving products, and expense category breakdowns.
- **Automated Operational Alerts Engine** scanning for `LOW_STOCK`, `EXPIRY_SOON`, `EXPENSE_SPIKE`, and `STAFF_ISSUE`.
- **CSV Bulk Import** for effortless spreadsheet migration.
- **Context-Aware AI Business Copilot** (`POST /api/ai/ask`) accessible from every page via a floating chat drawer. Supports **Google Gemini API** (`GEMINI_API_KEY`) with a **zero-hallucination deterministic data-backed fallback** so the demo always works seamlessly even offline or without an API key.

---

## 2. System Architecture

```mermaid
flowchart LR
    U["Store Users\n(Owner / Manager / Cashier)"] --> FE["React + Vite + Tailwind\nDashboard · POS · Inventory · AI Drawer"]
    FE -->|Axios + JWT Bearer| API["Express.js REST API\n(MVC + RBAC Middleware)"]
    API --> AUTH["Auth & RBAC\n(JWT + bcryptjs)"]
    API --> MOD["Core Modules\n(Products · Sales · Expenses · Staff · Customers · Alerts)"]
    API --> AGG["Analytics Engine\n(MongoDB Aggregation Pipelines)"]
    API --> AI["AI Business Copilot\n(aiController.js)"]
    MOD --> DB[("MongoDB\n(Mongoose ODM)")]
    AGG --> DB
    AI --> DB
    AI -.->|Optional when GEMINI_API_KEY set| GEM["Google Gemini API"]
```

---

## 3. Technology Stack & Justification

| Layer | Technology | Why It Fits |
| --- | --- | --- |
| **Database** | MongoDB + Mongoose ODM | Flexible document schemas for line items/attendance logs and fast built-in **Aggregation Pipelines** (`$match`, `$group`, `$unwind`, `$sort`) for real-time analytics. |
| **Backend** | Node.js, Express.js | Lightweight REST API with clean MVC separation, JWT auth, `bcryptjs` hashing, `cors`, `dotenv`, `multer`, and `csv-parser`. |
| **Frontend** | React 18 (Vite), Tailwind CSS v3 | Fast dev server, responsive executive UI, reusable crisp card/modal components, and React Router v6 protected routes. |
| **Charts & Icons** | Recharts, Lucide React | Declarative responsive charts (Line, Bar, Donut Pie) and clean modern iconography. |
| **AI Copilot** | Gemini REST API + Data-Backed Engine | Reads live aggregated MongoDB metrics before answering, guaranteeing zero fabricated numbers and 100% demo uptime with or without an API key. |

---

## 4. Database Schema Summary (`backend/models/`)

1. **`User`** — `name`, `email` (unique), `password` (bcrypt hashed), `role` (`owner` \| `manager` \| `cashier`), `phone`, `createdAt`
2. **`Product`** — `sku` (unique), `name`, `category` (`Dairy`, `Snacks`, `Beverages`, `Grains`, `Personal Care`, `Household`), `costPrice`, `sellingPrice`, `gstPercent`, `stockQty`, `reorderLevel`, `expiryDate`, `supplierName`, `updatedAt`
3. **`Sale`** — `invoiceNo` (unique), `cashierId` (ref: `User`), `customerId` (ref: `Customer`, optional), `items` (`[{ productId, name, qty, unitPrice, gstPercent, subtotal }]`), `totalAmount`, `gstAmount`, `paymentMode` (`UPI` \| `Cash` \| `Card`), `soldAt`
4. **`Expense`** — `title`, `category` (`Electricity` \| `Salary` \| `Rent` \| `Supplier` \| `Wastage` \| `Maintenance`), `amount`, `date`, `notes`, `addedBy` (ref: `User`)
5. **`Employee`** — `userId` (ref: `User`), `designation`, `monthlySalary`, `shift`, `attendanceLogs` (`[{ date, status }]`), `performanceScore`
6. **`Customer`** — `name`, `phone` (unique), `totalSpent`, `visitCount`, `pendingDue`, `lastVisit`
7. **`Alert`** — `type` (`LOW_STOCK` \| `EXPIRY_SOON` \| `EXPENSE_SPIKE` \| `STAFF_ISSUE`), `message`, `severity` (`high` \| `medium`), `isResolved`, `referenceKey`, `createdAt`

---

## 5. Step-by-Step Local Setup

### Prerequisites
- **Node.js** v18+ (tested on v24)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a free **MongoDB Atlas** URI

### Step 1: Start MongoDB
- **Windows Service:** `net start MongoDB` (or start `mongod` manually)
- **macOS (Homebrew):** `brew services start mongodb-community`
- **Or** paste your MongoDB Atlas connection string into `backend/.env` as `MONGO_URI`.

### Step 2: Configure & Run Backend
```bash
cd backend
npm install
# Review backend/.env (already scaffolded; copy from .env.example if needed)
# Optional: add your GEMINI_API_KEY in backend/.env to enable Gemini LLM mode
npm run seed    # Populates realistic Indian supermarket data (60 days)
npm run dev     # Starts Express API on http://localhost:5000
```

### Step 3: Configure & Run Frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## 6. Demo Login Credentials

| Role | Email | Password | Access Level |
| --- | --- | --- | --- |
| **Owner** | `owner@martpulse.in` | `password123` | Full system access, delete staff, analytics, AI Copilot |
| **Manager** | `manager@martpulse.in` | `password123` | Inventory CRUD/CSV, POS, Expenses, Staff, Customers, Alerts |
| **Cashier** | `cashier@martpulse.in` | `password123` | POS Billing, view inventory, Customers & dues, Alerts, Dashboard |

*(You can also click any role card on the Login page to autofill credentials instantly.)*

---

## 7. API Endpoints Reference

| Module | Method | Endpoint | Access | Description |
| --- | --- | --- | --- | --- |
| **Health** | `GET` | `/api/health` | Public | API status & active AI engine |
| **Auth** | `POST` | `/api/auth/register` | Public | Register a new user |
| **Auth** | `POST` | `/api/auth/login` | Public | Login & receive JWT |
| **Auth** | `GET` | `/api/auth/me` | Auth | Get current authenticated user |
| **Products** | `GET` | `/api/products` | Auth | List/search/filter products with low-stock & expiry flags |
| **Products** | `GET` | `/api/products/:id` | Auth | Get single product |
| **Products** | `POST` | `/api/products` | Owner/Mgr | Create product & check low-stock alert |
| **Products** | `PUT` | `/api/products/:id` | Owner/Mgr | Update product |
| **Products** | `DELETE` | `/api/products/:id` | Owner/Mgr | Delete product |
| **Products** | `POST` | `/api/products/import` | Owner/Mgr | Bulk CSV import (multipart file or raw `csvText`) |
| **Sales** | `GET` | `/api/sales` | Auth | Fetch recent invoices |
| **Sales** | `GET` | `/api/sales/:id` | Auth | Fetch single invoice |
| **Sales** | `POST` | `/api/sales` | All Roles | Create POS invoice, decrement stock, update customer & auto-alert |
| **Expenses** | `GET` | `/api/expenses` | Owner/Mgr | List expenses (filter by `month=YYYY-MM` & `category`) |
| **Expenses** | `POST` | `/api/expenses` | Owner/Mgr | Record expense & detect category spikes |
| **Expenses** | `PUT` | `/api/expenses/:id` | Owner/Mgr | Update expense |
| **Expenses** | `DELETE` | `/api/expenses/:id` | Owner/Mgr | Delete expense |
| **Employees** | `GET` | `/api/employees` | Owner/Mgr | List staff with attendance summary & scores |
| **Employees** | `POST` | `/api/employees` | Owner/Mgr | Create employee profile (with linked User) |
| **Employees** | `PUT` | `/api/employees/:id` | Owner/Mgr | Update salary, shift, or designation |
| **Employees** | `POST` | `/api/employees/:id/attendance` | Owner/Mgr | Mark Present/Absent/Late & recompute score |
| **Employees** | `DELETE` | `/api/employees/:id` | Owner | Remove employee |
| **Customers** | `GET` | `/api/customers` | Auth | List customers, repeat buyers & total pending dues |
| **Customers** | `POST` | `/api/customers` | All Roles | Add customer |
| **Customers** | `PUT` | `/api/customers/:id` | All Roles | Update customer or settle pending due (`paymentAmount`) |
| **Customers** | `DELETE` | `/api/customers/:id` | Owner/Mgr | Delete customer |
| **Alerts** | `GET` | `/api/alerts` | Auth | Fetch unresolved alerts (or `?includeResolved=true`) |
| **Alerts** | `PATCH` | `/api/alerts/:id/resolve` | Owner/Mgr | Mark alert resolved |
| **Alerts** | `POST` | `/api/alerts/scan` | Owner/Mgr | Run full operational health scan |
| **Analytics** | `GET` | `/api/analytics` | Auth | Aggregated KPIs, MoM growth, top/slow products, daily trend & expense breakdown |
| **AI Copilot** | `POST` | `/api/ai/ask` | Auth | Ask natural-language owner questions backed by live MongoDB metrics |

---

## 8. Sample AI Copilot Questions to Try
- *"Which products are generating the most revenue?"*
- *"Which products are running low on stock?"*
- *"How is the business performing compared to the previous month?"*
- *"Which expenses can be reduced?"*
- *"How are employees performing?"*
- *"What operational activities require immediate attention?"*
- *"Which customers have pending dues?"*

---

## 9. Project Structure

```text
martpulse-ai/
├── backend/
│   ├── config/db.js
│   ├── controllers/      # auth, product, sale, expense, employee, customer, alert, analytics, ai
│   ├── middleware/       # authMiddleware (JWT + RBAC), errorMiddleware
│   ├── models/           # 7 Mongoose models
│   ├── routes/           # Express routers
│   ├── seed/seedData.js  # Standalone 60-day realistic seed script
│   ├── utils/alertHelper.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/axios.js
│   │   ├── components/   # Layout, AICopilotDrawer, StatCard, Modal, Badge, ProtectedRoute
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/        # Login, Dashboard, Inventory, POS, Expenses, Employees, Customers, Alerts
│   │   ├── utils/format.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
└── README.md
```
