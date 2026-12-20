# SpendFlow — Expense & Budget Analyzer

SpendFlow is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) application built to solve a practical everyday problem: tracking where money goes, staying within monthly category budgets, and catching overspending early through clear visual analytics.

---

## 1. Problem Statement & Overview

People often track expenses in scattered notes or spreadsheets without knowing how close they are to exceeding a monthly category limit until the end of the month. **SpendFlow** centralizes income and expense tracking into a clean dashboard that automatically:

- Aggregates monthly income, expenses, net balance, and savings rate.
- Compares current spending against the previous month.
- Computes category-level budget utilization and raises **Near Limit (≥80%)** and **Over Budget (≥100%)** alerts.
- Lets users search, filter, sort, paginate, and export filtered records as CSV.

---

## 2. Features & Functionality

- **Authentication & User Isolation**
  - Register, log in, and persist sessions using JWT bearer tokens (`bcryptjs` password hashing).
  - Protected backend endpoints and frontend routes.
  - Strict per-user ownership checks so users can only view, edit, or delete their own data.
  - Multi-currency display preference (`INR`, `USD`, `EUR`, `GBP`).
- **Interactive Analytics Dashboard**
  - Monthly KPI summary cards: Total Income, Total Expenses (with month-over-month % change), Net Balance (with savings rate), and Overall Budget Used.
  - 6-month Income vs. Expense bar chart (`Recharts`).
  - Category Spending Breakdown donut chart with share percentages.
  - Budget Alerts banner highlighting categories at or above 80% utilization.
  - Recent transactions feed with quick **Add Transaction** modal.
- **Transactions Management (CRUD + Search/Filter)**
  - Create, edit, and delete income or expense records with category/type compatibility validation.
  - Month selector, "Show all months" toggle, text search (title/notes/category), type filter, category filter, sorting (`date`, `amount`, `title`), and server-side pagination.
  - One-click **Export CSV** for the currently filtered view.
- **Monthly Category Budgets**
  - Create, update (upsert), and delete monthly limits for expense categories.
  - Visual progress bars with automatic **On Track**, **Near Limit (≥80%)**, and **Over Budget (≥100%)** statuses.
  - **Unbudgeted Spending** section surfacing categories with spend that do not yet have a limit, with one-click budget creation.
- **Validation, Error Handling & UX**
  - Request body and query validation with `Zod` returning structured field-level error maps.
  - Centralized Express error middleware handling Mongoose `CastError`, `ValidationError`, duplicate keys (`11000`), malformed JSON, and JWT expiration.
  - Client-side form validation, loading spinners, empty states, confirmation dialogs, and toast notifications.

---

## 3. Technologies Used

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, React Router 6, Tailwind CSS 3, Axios, Recharts, Lucide Icons |
| **Backend** | Node.js (ESM), Express.js 4, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Morgan |
| **Database** | MongoDB (Atlas or local), Mongoose 8 (with compound indexes & aggregation pipelines) |
| **Testing** | Node.js built-in test runner (`node:test`), `node:assert/strict`, Supertest, `mongodb-memory-server` |

---

## 4. Application Architecture

```mermaid
flowchart LR
  User["Browser (React + Vite)"] -->|"Axios + Bearer JWT"| API["Express REST API"]
  API --> Middleware["Helmet · CORS · Auth · Zod Validation"]
  Middleware --> Controllers["Controllers (Auth / Transactions / Budgets / Analytics)"]
  Controllers --> Models["Mongoose Models & Aggregations"]
  Models --> DB[("MongoDB Atlas / Local")]
  Controllers --> ErrorMW["Centralized Error Handler"]
```

### Project Structure

```text
├── package.json                 # Root scripts (dev, build, seed, test)
├── server/
│   ├── .env.example             # Environment variable template
│   ├── src/
│   │   ├── config/              # Environment parsing & MongoDB connection
│   │   ├── constants/           # Shared categories, types, payment methods
│   │   ├── models/              # User, Transaction, Budget Mongoose schemas
│   │   ├── middleware/          # JWT auth, Zod validator, error handler
│   │   ├── validators/          # Zod schemas for auth, transactions, budgets
│   │   ├── controllers/         # Business logic & MongoDB aggregations
│   │   ├── routes/              # REST route definitions
│   │   ├── utils/               # ApiError, asyncHandler, UTC month helpers
│   │   ├── app.js               # Express app factory (testable)
│   │   ├── server.js            # Server entrypoint + graceful shutdown
│   │   └── seed.js              # Seeds realistic 4-month demo dataset
│   └── tests/
│       └── api.test.js          # Automated integration tests
└── client/
    ├── .env.example
    ├── vite.config.js           # Dev proxy (/api -> http://localhost:5000)
    └── src/
        ├── api/                 # Axios client & JWT/401 interceptors
        ├── context/             # AuthContext & ToastContext
        ├── components/          # Layout, Modals, StatCard, MonthSelector, etc.
        ├── pages/               # Login, Register, Dashboard, Transactions, Budgets
        └── utils/               # Currency/date formatters & category colors
```

### REST API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service health check |
| `POST` | `/api/auth/register` | No | Register a new account |
| `POST` | `/api/auth/login` | No | Authenticate and receive JWT |
| `GET` | `/api/auth/me` | Yes | Fetch authenticated user profile |
| `PATCH` | `/api/auth/me` | Yes | Update name or preferred currency |
| `GET` | `/api/transactions` | Yes | List transactions (month/type/category/search/sort/page) |
| `POST` | `/api/transactions` | Yes | Create a new transaction |
| `GET` | `/api/transactions/:id` | Yes | Fetch single transaction |
| `PUT` | `/api/transactions/:id` | Yes | Update transaction |
| `DELETE` | `/api/transactions/:id` | Yes | Delete transaction |
| `GET` | `/api/transactions/export/csv` | Yes | Export filtered transactions as CSV |
| `GET` | `/api/budgets?month=YYYY-MM` | Yes | List monthly budgets with computed spend & status |
| `PUT` | `/api/budgets` | Yes | Create or update a category budget for a month |
| `DELETE` | `/api/budgets/:id` | Yes | Delete a budget |
| `GET` | `/api/analytics/summary?month=YYYY-MM` | Yes | Dashboard KPIs, 6-month trend, breakdown & alerts |

---

## 5. Setup & Installation

### Prerequisites

- **Node.js** 18+ (tested on Node v24)
- **npm** 9+
- A **MongoDB Atlas** cluster URI (recommended) or local MongoDB instance

### 1. Clone the repository & install dependencies

```bash
git clone <your-github-repo-url>
cd <repo-folder>
npm run install:all
```

### 2. Configure environment variables

Copy the example env files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

*(On Windows PowerShell, use `Copy-Item server\.env.example server\.env` and `Copy-Item client\.env.example client\.env`.)*

Update `server/.env` with your MongoDB Atlas URI and a strong random `JWT_SECRET`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/spendflow?retryWrites=true&w=majority
JWT_SECRET=your-long-random-secret-key-at-least-32-chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### 3. (Optional) Seed demo data

Populate 4 months of realistic income, expenses, and budgets (including active warning and exceeded budget alerts):

```bash
npm run seed
```

Demo credentials created by the seed script:
- **Email:** `demo@spendflow.dev`
- **Password:** `DemoPassword123`

---

## 6. Running & Testing the Application

### Development mode (runs API + React app together)

```bash
npm run dev
```

Or run them in separate terminals:

```bash
npm run dev:server   # API at http://localhost:5000
npm run dev:client   # UI  at http://localhost:5173
```

### Run automated backend API tests

The test suite uses `mongodb-memory-server`, so it runs without touching your Atlas database:

```bash
npm test
```

### Build frontend for production

```bash
npm run build
```

---

## 7. Screenshots & Demo

> *Before submitting, add screenshots saved in `docs/screenshots/` (e.g., Login, Dashboard with charts & alerts, Transactions table with filters, Budgets page) and/or a short Loom/Drive walkthrough video link.*

- **Live Demo (optional):** `[Add deployed URL if hosted]`
- **Demo Video (optional):** `[Add screen recording link]`

| Screen | Preview |
| --- | --- |
| Dashboard | `![Dashboard](docs/screenshots/dashboard.png)` |
| Transactions | `![Transactions](docs/screenshots/transactions.png)` |
| Budgets | `![Budgets](docs/screenshots/budgets.png)` |

---

## 8. AI Development Experience (Code0 VS Code Extension)

> **Important:** Complete these tasks yourself using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) and replace the bracketed notes below with your real observations, commands, and verification steps.

During development, Code0 can assist with architecture understanding, review, debugging, testing, and refactoring. Below are **5 concrete tasks** to document after executing them with Code0 in VS Code:

1. **Task 1 — Review MongoDB Aggregation Pipelines (`server/src/controllers/analyticsController.js`)**
   - *How Code0 helped:* [Describe the prompt you gave Code0 and any performance/edge-case suggestions it produced, such as UTC month boundaries or handling zero-expense months.]
   - *What I independently verified:* [Explain how you checked the pipeline output using `npm test` or MongoDB Atlas.]
   - *Final outcome:* [Summarize what you kept, changed, or confirmed.]

2. **Task 2 — Audit Transaction Type & Category Validation (`server/src/controllers/transactionController.js` & `server/src/validators/transactionValidators.js`)**
   - *How Code0 helped:* [Describe how Code0 reviewed partial `PUT` updates when only `type` or `category` changes.]
   - *What I independently verified:* [Note the test case in `server/tests/api.test.js` that rejects mismatched updates.]
   - *Final outcome:* [Summarize the validation guarantee.]

3. **Task 3 — Expand Automated API Tests (`server/tests/api.test.js`)**
   - *How Code0 helped:* [Describe any additional edge-case tests you asked Code0 to generate (e.g., pagination bounds, invalid month query strings, CSV escaping).]
   - *What I independently verified:* [Confirm you ran `npm test` and verified each assertion failed/passed as expected.]
   - *Final outcome:* [Summarize total tests passing and bugs caught.]

4. **Task 4 — Review React Auth & Token Expiry Flow (`client/src/context/AuthContext.jsx` & `client/src/api/client.js`)**
   - *How Code0 helped:* [Describe how Code0 explained or audited the Axios 401 interceptor and initial session hydration.]
   - *What I independently verified:* [Explain how you tested invalid/expired token handling in the browser.]
   - *Final outcome:* [Summarize any refactor or improvement.]

5. **Task 5 — Polish Error Handling & Accessibility (`client/src/components/TransactionModal.jsx`)**
   - *How Code0 helped:* [Describe how Code0 helped review form errors, keyboard/ARIA accessibility, or edge cases.]
   - *What I independently verified:* [Explain how you tested submitting invalid inputs and verified UI feedback.]
   - *Final outcome:* [Summarize the UX result.]

---

## 9. Known Limitations & Future Improvements

- **Single currency arithmetic:** Changing the user's currency updates formatting symbols/locale rather than performing live FX conversion on existing historical amounts.
- **Token storage:** JWT is currently stored in `localStorage` for simplicity; a production deployment should prefer `HttpOnly`, `Secure`, `SameSite` cookies with CSRF protection.
- **Recurring transactions:** Monthly income/expenses (e.g., salary, rent) are entered manually or seeded; scheduled recurring entries are a planned enhancement.
- **No password reset email flow:** Forgot-password/email verification requires an SMTP or transactional email provider.
- **Rate limiting:** Adding `express-rate-limit` on `/api/auth/*` endpoints is recommended before public production deployment.
