import { Transaction } from '../models/Transaction.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/categories.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getMonthDateRange } from '../utils/monthUtils.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFilterQuery(userId, query) {
  const filter = { user: userId };

  if (query.month) {
    const { start, end } = getMonthDateRange(query.month);
    filter.date = { $gte: start, $lt: end };
  }

  if (query.type) {
    filter.type = query.type;
  }

  if (query.category) {
    filter.category = query.category;
  }

  if (query.search) {
    const safeRegex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: safeRegex }, { notes: safeRegex }, { category: safeRegex }];
  }

  return filter;
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Guard against spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const listTransactions = asyncHandler(async (req, res) => {
  const { sortBy, sortOrder, page, limit } = req.query;
  const filter = buildFilterQuery(req.user._id, req.query);
  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ [sortBy]: sortDirection, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getTransactionById = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findOne({
    _id: req.params.id,
    user: req.user._id,
  }).lean();

  if (!transaction) {
    throw new ApiError(404, 'Transaction not found.');
  }

  res.status(200).json({
    success: true,
    data: { transaction },
  });
});

export const createTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.create({
    ...req.body,
    user: req.user._id,
    date: new Date(req.body.date),
  });

  res.status(201).json({
    success: true,
    message: 'Transaction added successfully.',
    data: { transaction },
  });
});

export const updateTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findOne({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!transaction) {
    throw new ApiError(404, 'Transaction not found.');
  }

  const nextType = req.body.type ?? transaction.type;
  const nextCategory = req.body.category ?? transaction.category;
  const validCategories = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  if (!validCategories.includes(nextCategory)) {
    throw new ApiError(400, 'Selected category does not match the transaction type.', {
      category: `Choose a valid ${nextType} category.`,
    });
  }

  const editableFields = ['title', 'amount', 'type', 'category', 'paymentMethod', 'notes'];
  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      transaction[field] = req.body[field];
    }
  }
  if (req.body.date !== undefined) {
    transaction.date = new Date(req.body.date);
  }

  await transaction.save();

  res.status(200).json({
    success: true,
    message: 'Transaction updated successfully.',
    data: { transaction },
  });
});

export const deleteTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!transaction) {
    throw new ApiError(404, 'Transaction not found.');
  }

  res.status(200).json({
    success: true,
    message: 'Transaction deleted successfully.',
  });
});

export const exportTransactionsCsv = asyncHandler(async (req, res) => {
  const filter = buildFilterQuery(req.user._id, req.query);
  const items = await Transaction.find(filter).sort({ date: -1 }).lean();

  const header = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Payment Method', 'Notes'];
  const rows = items.map((tx) => [
    new Date(tx.date).toISOString().slice(0, 10),
    tx.title,
    tx.type,
    tx.category,
    tx.amount.toFixed(2),
    tx.paymentMethod,
    tx.notes || '',
  ]);

  const csvLines = [header, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  const filename = req.query.month
    ? `spendflow-transactions-${req.query.month}.csv`
    : 'spendflow-transactions.csv';

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csvLines.join('\n'));
});
