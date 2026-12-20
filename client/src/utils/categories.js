export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Rent & Housing',
  'Utilities',
  'Transportation',
  'Healthcare',
  'Entertainment',
  'Shopping',
  'Education',
  'Travel',
  'Subscriptions',
  'Other Expense',
];

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investments',
  'Bonus',
  'Gift',
  'Other Income',
];

export const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export const PAYMENT_METHODS = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Bank Transfer',
  'Cash',
  'Other',
];

export const CURRENCIES = [
  { code: 'INR', label: 'INR (₹)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
];

export const CATEGORY_COLORS = {
  'Food & Dining': '#f97316',
  Groceries: '#10b981',
  'Rent & Housing': '#0f62fe',
  Utilities: '#eab308',
  Transportation: '#06b6d4',
  Healthcare: '#ef4444',
  Entertainment: '#a855f7',
  Shopping: '#ec4899',
  Education: '#3b82f6',
  Travel: '#14b8a6',
  Subscriptions: '#6366f1',
  'Other Expense': '#64748b',
  Salary: '#10b981',
  Freelance: '#0ea5e9',
  Investments: '#8b5cf6',
  Bonus: '#f59e0b',
  Gift: '#ec4899',
  'Other Income': '#64748b',
};

export function getCategoryColor(category) {
  return CATEGORY_COLORS[category] || '#64748b';
}
