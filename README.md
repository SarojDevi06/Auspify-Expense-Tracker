# Auspify Expense Tracker

A full-stack personal finance and expense tracking web application built with **React**, **Node.js**, **Express**, and **SQLite (`better-sqlite3`)**. Users can securely register and sign in, manage income and expense transactions, search and filter financial history, monitor monthly cashflow on an interactive dashboard, and explore real database-driven charts and financial reports.

## Features

- **Authentication & Security**
  - User registration, login, logout, profile updates, and password changes
  - Password hashing with `bcryptjs`
  - JWT-based authentication (`jsonwebtoken`) with HttpOnly session cookies and Bearer token support
  - Protected backend endpoints and protected frontend routes
  - Strict user-level data isolation (`user_id` ownership verification on every query and mutation)
- **Dashboard**
  - Live KPI cards: **Total Balance**, **Total Income**, **Total Expenses**, and **Savings** (with savings rate)
  - Monthly financial overview comparing current month and previous month performance
  - Interactive **Income vs Expenses** bar chart and **Expense Category Breakdown** pie chart
  - Recent transactions table with inline edit and delete actions
- **Income & Expense Management**
  - Dedicated **Income** and **Expenses** management pages
  - Add, edit, and delete transactions with confirmation dialogs
  - Search by title, category, payment method, or notes
  - Filter by category, payment method (expenses), and date range
- **Unified Transaction History**
  - Search, filter by type (`Income` / `Expense`), category, and date range
  - Sort by newest, oldest, highest amount, or lowest amount
  - Server-backed pagination and one-click CSV export
- **Financial Reports & Data Visualization**
  - Monthly, Yearly, and Custom Date Range filters
  - Pie Chart for category-wise expenses
  - Bar Chart for monthly income vs expenses comparison
  - Line Chart for income, expenses, and net savings trends
  - Category breakdown and monthly summary tables

## Technology Stack

- **Frontend:** React 19 (`.jsx` / `.js`), React Router DOM, Axios, Chart.js, `react-chartjs-2`, Lucide React, Tailwind CSS, Vite
- **Backend:** Node.js, Express.js (`.js`), CORS, dotenv
- **Database:** SQLite via `better-sqlite3` (with prepared statements and foreign key constraints)
- **Auth & Security:** `jsonwebtoken` (JWT), `bcryptjs`

## Folder Structure

```text
expense-tracker/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   │   └── brandLogo.svg
│   │   ├── components/
│   │   │   ├── Charts.jsx
│   │   │   ├── ConfirmDialog.jsx
│   │   │   ├── Layout.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── PublicRoute.jsx
│   │   │   ├── SummaryCard.jsx
│   │   │   ├── TransactionModal.jsx
│   │   │   └── TransactionTable.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── ToastContext.jsx
│   │   ├── hooks/
│   │   │   └── useDebounce.js
│   │   ├── pages/
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── ExpensesPage.jsx
│   │   │   ├── IncomePage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── ProfilePage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   ├── ReportsPage.jsx
│   │   │   └── TransactionsPage.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   ├── authService.js
│   │   │   └── transactionService.js
│   │   ├── utils/
│   │   │   └── formatters.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── dashboardController.js
│   │   └── transactionController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── errorMiddleware.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   └── transactionRoutes.js
│   ├── utils/
│   │   ├── constants.js
│   │   └── token.js
│   ├── package.json
│   └── server.js
├── database/
│   └── expense_tracker.db
├── .env.example
├── .gitignore
├── package.json
├── vite.config.js
└── README.md
```

## Database Schema

The SQLite database (`database/expense_tracker.db`) is automatically initialized on server startup with foreign keys and WAL mode enabled:

### `users`
- `id` (INTEGER, PRIMARY KEY, AUTOINCREMENT)
- `full_name` (TEXT, NOT NULL)
- `email` (TEXT, NOT NULL, UNIQUE)
- `password` (TEXT, NOT NULL — bcrypt hash)
- `created_at` (TEXT, DEFAULT datetime('now'))

### `transactions`
- `id` (INTEGER, PRIMARY KEY, AUTOINCREMENT)
- `user_id` (INTEGER, NOT NULL, FOREIGN KEY -> `users.id` ON DELETE CASCADE)
- `title` (TEXT, NOT NULL)
- `amount` (REAL, NOT NULL, CHECK `amount > 0`)
- `type` (TEXT, NOT NULL, CHECK `type IN ('income', 'expense')`)
- `category` (TEXT, NOT NULL)
- `date` (TEXT, NOT NULL — `YYYY-MM-DD`)
- `payment_method` (TEXT, NOT NULL)
- `description` (TEXT)
- `created_at` (TEXT, DEFAULT datetime('now'))
- `updated_at` (TEXT, DEFAULT datetime('now'))

## Installation & Running the Application

### 1. Install Dependencies
From the project root:
```bash
npm install
```

### 2. Environment Variables
Copy `.env.example` to `.env` if you want to customize environment settings:
- `PORT`: Server port (defaults to `3000`)
- `DB_PATH`: Optional custom SQLite database path (defaults to `./database/expense_tracker.db`)
- `JWT_SECRET`: Optional custom secret for signing JWT tokens (an ephemeral cryptographic secret is generated in memory if omitted)

### 3. Run the Full-Stack Application (Unified Mode)
Runs the Express backend API and Vite React frontend together on port `3000`:
```bash
npm run dev
```

For production build & start:
```bash
npm run build
npm start
```

### 4. Run Backend and Frontend Separately (Optional)
- **Backend API (port 5000):**
  ```bash
  cd backend && npm run dev
  ```
- **Frontend Vite Server (port 5173, proxies `/api` to `localhost:5000`):**
  ```bash
  cd frontend && npm run dev
  ```

## API Endpoints

### Health Check
- `GET /api/health` — Returns API status

### Authentication
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Authenticate and receive JWT session
- `POST /api/auth/logout` — Clear session cookie
- `GET /api/auth/me` — Get current authenticated user (Protected)
- `PUT /api/auth/profile` — Update full name & email (Protected)
- `PUT /api/auth/password` — Change password (Protected)

### Dashboard & Reports (Protected)
- `GET /api/dashboard/summary` — Summary cards, monthly overview, recent transactions, and dashboard charts
- `GET /api/dashboard/reports` — Filtered financial reports (`period`, `year`, `month`, `startDate`, `endDate`)

### Transactions (Protected)
- `GET /api/transactions` — List transactions with search, type, category, payment method, date range, sort, and pagination
- `POST /api/transactions` — Create a new income or expense transaction
- `GET /api/transactions/:id` — Get a single transaction owned by the current user
- `PUT /api/transactions/:id` — Update a transaction owned by the current user
- `DELETE /api/transactions/:id` — Delete a transaction owned by the current user
