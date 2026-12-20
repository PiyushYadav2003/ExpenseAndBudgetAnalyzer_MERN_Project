import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { User } from './models/User.js';
import { Transaction } from './models/Transaction.js';
import { Budget } from './models/Budget.js';
import { getCurrentMonthKey, shiftMonthKey } from './utils/monthUtils.js';

const DEMO_EMAIL = 'demo@spendflow.dev';
const DEMO_PASSWORD = 'DemoPassword123';

function dateInMonth(monthKey, day) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, Math.min(day, 28), 10, 0, 0));
}

async function seed() {
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB for seeding...');

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    user = await User.create({
      name: 'Demo User',
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      currency: 'INR',
    });
    console.log(`Created demo user: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else {
    console.log(`Refreshing demo data for existing user: ${DEMO_EMAIL}`);
  }

  await Promise.all([
    Transaction.deleteMany({ user: user._id }),
    Budget.deleteMany({ user: user._id }),
  ]);

  const currentMonth = getCurrentMonthKey();
  const months = [-3, -2, -1, 0].map((offset) => shiftMonthKey(currentMonth, offset));

  const transactions = [];

  for (const [idx, mKey] of months.entries()) {
    const variance = idx * 450;
    transactions.push(
      {
        user: user._id,
        title: 'Monthly Salary',
        amount: 65000,
        type: 'income',
        category: 'Salary',
        date: dateInMonth(mKey, 1),
        paymentMethod: 'Bank Transfer',
        notes: 'Primary salary credit',
      },
      {
        user: user._id,
        title: 'Freelance API Audit',
        amount: idx === 3 ? 12000 : 8000,
        type: 'income',
        category: 'Freelance',
        date: dateInMonth(mKey, 14),
        paymentMethod: 'UPI',
        notes: 'Side project consulting',
      },
      {
        user: user._id,
        title: 'Apartment Rent',
        amount: 18000,
        type: 'expense',
        category: 'Rent & Housing',
        date: dateInMonth(mKey, 2),
        paymentMethod: 'Bank Transfer',
        notes: 'Monthly rent payment',
      },
      {
        user: user._id,
        title: 'Supermarket Groceries',
        amount: 5200 + variance,
        type: 'expense',
        category: 'Groceries',
        date: dateInMonth(mKey, 6),
        paymentMethod: 'UPI',
        notes: 'Fresh produce and pantry essentials',
      },
      {
        user: user._id,
        title: 'Electricity & Fiber Internet',
        amount: 2650,
        type: 'expense',
        category: 'Utilities',
        date: dateInMonth(mKey, 9),
        paymentMethod: 'Credit Card',
        notes: 'Monthly utility bills',
      },
      {
        user: user._id,
        title: 'Metro Pass & Fuel',
        amount: 2900 + idx * 200,
        type: 'expense',
        category: 'Transportation',
        date: dateInMonth(mKey, 11),
        paymentMethod: 'UPI',
        notes: 'Daily commute expenses',
      },
      {
        user: user._id,
        title: 'Weekend Dinner Out',
        amount: idx === 3 ? 4600 : 2800,
        type: 'expense',
        category: 'Food & Dining',
        date: dateInMonth(mKey, 16),
        paymentMethod: 'Credit Card',
        notes: 'Dinner with friends',
      },
      {
        user: user._id,
        title: 'Cloud & Dev Subscriptions',
        amount: 1499,
        type: 'expense',
        category: 'Subscriptions',
        date: dateInMonth(mKey, 18),
        paymentMethod: 'Credit Card',
        notes: 'Hosting and productivity tools',
      },
      {
        user: user._id,
        title: 'Online Course & Books',
        amount: idx === 2 ? 3200 : 1200,
        type: 'expense',
        category: 'Education',
        date: dateInMonth(mKey, 19),
        paymentMethod: 'Debit Card',
        notes: 'Skill development resources',
      }
    );
  }

  // Extra current-month transaction to demonstrate budget alert states
  transactions.push({
    user: user._id,
    title: 'Coffee & Quick Lunches',
    amount: 2150,
    type: 'expense',
    category: 'Food & Dining',
    date: dateInMonth(currentMonth, 12),
    paymentMethod: 'UPI',
    notes: 'Weekday lunches',
  });

  transactions.push({
    user: user._id,
    title: 'Movie & Concert Tickets',
    amount: 2400,
    type: 'expense',
    category: 'Entertainment',
    date: dateInMonth(currentMonth, 15),
    paymentMethod: 'Credit Card',
    notes: 'Weekend outing',
  });

  await Transaction.insertMany(transactions);

  const budgets = [
    { user: user._id, category: 'Rent & Housing', month: currentMonth, limit: 18000 },
    { user: user._id, category: 'Groceries', month: currentMonth, limit: 8000 },
    { user: user._id, category: 'Food & Dining', month: currentMonth, limit: 6000 },
    { user: user._id, category: 'Utilities', month: currentMonth, limit: 3500 },
    { user: user._id, category: 'Transportation', month: currentMonth, limit: 4000 },
    { user: user._id, category: 'Entertainment', month: currentMonth, limit: 2000 },
    { user: user._id, category: 'Subscriptions', month: currentMonth, limit: 2000 },
    { user: user._id, category: 'Education', month: currentMonth, limit: 3000 },
  ];

  await Budget.insertMany(budgets);

  console.log(`Seeded ${transactions.length} transactions and ${budgets.length} budgets.`);
  console.log(`Demo login credentials -> Email: ${DEMO_EMAIL} | Password: ${DEMO_PASSWORD}`);
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
