import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-spendflow-automated-tests-only';

const { createApp } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { Transaction } = await import('../src/models/Transaction.js');
const { Budget } = await import('../src/models/Budget.js');

let mongoServer;
let app;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Transaction.deleteMany({}),
    Budget.deleteMany({}),
  ]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

async function registerUser(overrides = {}) {
  const payload = {
    name: 'Test User',
    email: 'test@example.com',
    password: 'Password123',
    currency: 'INR',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { res, token: res.body.data?.token, user: res.body.data?.user };
}

describe('SpendFlow REST API', () => {
  it('GET /api/health returns healthy status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.service, 'spendflow-api');
  });

  it('registers, prevents duplicate email, logs in, and fetches profile', async () => {
    const { res: regRes, token } = await registerUser({ email: 'piyush@example.com' });
    assert.equal(regRes.status, 201);
    assert.ok(token);
    assert.equal(regRes.body.data.user.password, undefined);

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'piyush@example.com',
      password: 'Password123',
    });
    assert.equal(dupRes.status, 409);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'piyush@example.com',
      password: 'WrongPassword',
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'piyush@example.com',
      password: 'Password123',
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.data.token);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${goodLogin.body.data.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'piyush@example.com');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/transactions');
    assert.equal(res.status, 401);

    const badTokenRes = await request(app)
      .get('/api/budgets')
      .set('Authorization', 'Bearer invalid.jwt.token');
    assert.equal(badTokenRes.status, 401);
  });

  it('validates transaction payloads and type/category compatibility', async () => {
    const { token } = await registerUser();

    const negativeRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Bad Expense',
        amount: -50,
        type: 'expense',
        category: 'Groceries',
        date: '2026-12-10',
      });
    assert.equal(negativeRes.status, 400);
    assert.ok(negativeRes.body.errors?.amount);

    const mismatchRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Salary mismatch',
        amount: 5000,
        type: 'expense',
        category: 'Salary',
        date: '2026-12-10',
      });
    assert.equal(mismatchRes.status, 400);
    assert.ok(mismatchRes.body.errors?.category);
  });

  it('performs CRUD, enforces ownership isolation, filters, and exports CSV', async () => {
    const userA = await registerUser({ email: 'a@example.com' });
    const userB = await registerUser({ email: 'b@example.com' });

    const createRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Weekly Groceries',
        amount: 1850,
        type: 'expense',
        category: 'Groceries',
        date: '2026-12-12',
        paymentMethod: 'UPI',
        notes: 'Vegetables and milk',
      });
    assert.equal(createRes.status, 201);
    const txId = createRes.body.data.transaction._id;

    // Ownership isolation check
    const crossRead = await request(app)
      .get(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    assert.equal(crossRead.status, 404);

    const crossDelete = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    assert.equal(crossDelete.status, 404);

    // Invalid ObjectId handling
    const invalidId = await request(app)
      .get('/api/transactions/not-a-valid-id')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(invalidId.status, 400);

    // Update
    const updateRes = await request(app)
      .put(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ amount: 2100, notes: 'Updated total' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.transaction.amount, 2100);

    // Prevent switching type to income while leaving expense category
    const badSwitch = await request(app)
      .put(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ type: 'income' });
    assert.equal(badSwitch.status, 400);

    // Search & filter
    const listRes = await request(app)
      .get('/api/transactions?month=2026-12&type=expense&search=Groceries')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.items.length, 1);

    // CSV export
    const csvRes = await request(app)
      .get('/api/transactions/export/csv?month=2026-12')
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.text, /Weekly Groceries/);

    // Delete
    const delRes = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    assert.equal(delRes.status, 200);
  });

  it('tracks budgets with utilization alerts and computes monthly analytics summary', async () => {
    const { token } = await registerUser({ email: 'analytics@example.com' });

    const txPayloads = [
      {
        title: 'December Salary',
        amount: 50000,
        type: 'income',
        category: 'Salary',
        date: '2026-12-01',
      },
      {
        title: 'Restaurant Dinner',
        amount: 4500,
        type: 'expense',
        category: 'Food & Dining',
        date: '2026-12-05',
      },
      {
        title: 'Concert Tickets',
        amount: 2500,
        type: 'expense',
        category: 'Entertainment',
        date: '2026-12-10',
      },
      {
        title: 'November Groceries',
        amount: 5000,
        type: 'expense',
        category: 'Groceries',
        date: '2026-11-12',
      },
    ];

    for (const payload of txPayloads) {
      const res = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      assert.equal(res.status, 201);
    }

    // Set budgets: Food warning (90%), Entertainment exceeded (125%)
    const b1 = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: 'Food & Dining', month: '2026-12', limit: 5000 });
    assert.equal(b1.status, 200);

    const b2 = await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: 'Entertainment', month: '2026-12', limit: 2000 });
    assert.equal(b2.status, 200);

    // Budget list
    const budgetsRes = await request(app)
      .get('/api/budgets?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(budgetsRes.status, 200);
    assert.equal(budgetsRes.body.data.summary.warningCount, 1);
    assert.equal(budgetsRes.body.data.summary.exceededCount, 1);

    // Analytics summary
    const summaryRes = await request(app)
      .get('/api/analytics/summary?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(summaryRes.status, 200);
    const { summary, categoryBreakdown, monthlyTrend, budgetAlerts } = summaryRes.body.data;
    assert.equal(summary.totalIncome, 50000);
    assert.equal(summary.totalExpenses, 7000);
    assert.equal(summary.netBalance, 43000);
    assert.equal(summary.savingsRate, 86);
    assert.equal(summary.expenseChangePct, 40); // 7000 vs 5000 in Nov
    assert.equal(categoryBreakdown.length, 2);
    assert.equal(monthlyTrend.length, 6);
    assert.equal(budgetAlerts.length, 2);
    assert.equal(budgetAlerts[0].category, 'Entertainment');
    assert.equal(budgetAlerts[0].status, 'exceeded');
  });

  it('handles zero income and missing prior-month expenses in analytics summary', async () => {
    const { token } = await registerUser({ email: 'zero-income@example.com' });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'December Dinner',
        amount: 1000,
        type: 'expense',
        category: 'Food & Dining',
        date: '2026-12-15',
      });

    const res = await request(app)
      .get('/api/analytics/summary?month=2026-12')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    const { summary } = res.body.data;
    assert.equal(summary.totalIncome, 0);
    assert.equal(summary.totalExpenses, 1000);
    assert.equal(summary.savingsRate, 0);
    assert.equal(summary.prevMonthExpenses, 0);
    assert.equal(summary.expenseChangePct, null);
  });

  it('attributes month-boundary transactions to the correct UTC month', async () => {
    const { token } = await registerUser({ email: 'utc-boundary@example.com' });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Nov 30 Purchase',
        amount: 700,
        type: 'expense',
        category: 'Groceries',
        date: '2026-11-30',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Dec 1 Purchase',
        amount: 900,
        type: 'expense',
        category: 'Groceries',
        date: '2026-12-01',
      });

    const res = await request(app)
      .get('/api/analytics/summary?month=2026-12')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    const { summary, monthlyTrend } = res.body.data;
    assert.equal(summary.totalExpenses, 900);
    const decEntry = monthlyTrend.find((m) => m.month === '2026-12');
    const novEntry = monthlyTrend.find((m) => m.month === '2026-11');
    assert.equal(decEntry.expense, 900);
    assert.equal(novEntry.expense, 700);
  });

  it('neutralizes CSV formula characters during export', async () => {
    const { token } = await registerUser({ email: 'csv@example.com' });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Formula Note Test',
        amount: 100,
        type: 'expense',
        category: 'Other Expense',
        date: '2026-12-10',
        notes: '=SUM(A1:A2)',
      });

    const csvRes = await request(app)
      .get('/api/transactions/export/csv?month=2026-12')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(csvRes.status, 200);
    assert.match(csvRes.text, /'=SUM\(A1:A2\)/);
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});
