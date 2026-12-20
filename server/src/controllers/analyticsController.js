import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  formatMonthShort,
  getCurrentMonthKey,
  getMonthDateRange,
  isValidMonthKey,
  roundMoney,
  shiftMonthKey,
} from '../utils/monthUtils.js';

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonthKey();
  if (!isValidMonthKey(month)) {
    throw new ApiError(400, 'Month query parameter must be in YYYY-MM format.');
  }

  const prevMonth = shiftMonthKey(month, -1);
  const { start, end } = getMonthDateRange(month);
  const prevRange = getMonthDateRange(prevMonth);
  const trendStartMonth = shiftMonthKey(month, -5);
  const { start: trendStart } = getMonthDateRange(trendStartMonth);

  const [
    currentTotals,
    prevTotals,
    categoryBreakdownRaw,
    monthlyTrendRaw,
    recentTransactions,
    budgets,
  ] = await Promise.all([
    Transaction.aggregate([
      { $match: { user: req.user._id, date: { $gte: start, $lt: end } } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: { user: req.user._id, date: { $gte: prevRange.start, $lt: prevRange.end } } },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
    Transaction.aggregate([
      { $match: { user: req.user._id, type: 'expense', date: { $gte: start, $lt: end } } },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
    Transaction.aggregate([
      { $match: { user: req.user._id, date: { $gte: trendStart, $lt: end } } },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.find({ user: req.user._id, date: { $gte: start, $lt: end } })
      .sort({ date: -1, createdAt: -1 })
      .limit(6)
      .lean(),
    Budget.find({ user: req.user._id, month }).lean(),
  ]);

  const totalIncome = roundMoney(currentTotals.find((t) => t._id === 'income')?.total || 0);
  const totalExpenses = roundMoney(currentTotals.find((t) => t._id === 'expense')?.total || 0);
  const transactionCount = currentTotals.reduce((sum, item) => sum + item.count, 0);
  const netBalance = roundMoney(totalIncome - totalExpenses);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0;

  const prevExpense = roundMoney(prevTotals.find((t) => t._id === 'expense')?.total || 0);
  const expenseChangePct =
    prevExpense > 0 ? Math.round(((totalExpenses - prevExpense) / prevExpense) * 100) : null;

  const categoryBreakdown = categoryBreakdownRaw.map((item) => ({
    category: item._id,
    amount: roundMoney(item.total),
    count: item.count,
    sharePct: totalExpenses > 0 ? Math.round((item.total / totalExpenses) * 100) : 0,
  }));

  const trendMap = new Map();
  for (let i = -5; i <= 0; i += 1) {
    const mKey = shiftMonthKey(month, i);
    trendMap.set(mKey, {
      month: mKey,
      label: formatMonthShort(mKey),
      income: 0,
      expense: 0,
    });
  }

  for (const row of monthlyTrendRaw) {
    const entry = trendMap.get(row._id.month);
    if (entry) {
      entry[row._id.type] = roundMoney(row.total);
    }
  }

  const spentMap = new Map(categoryBreakdown.map((item) => [item.category, item.amount]));
  const totalBudget = roundMoney(budgets.reduce((sum, b) => sum + b.limit, 0));
  const budgetedSpent = roundMoney(
    budgets.reduce((sum, b) => sum + (spentMap.get(b.category) || 0), 0)
  );
  const budgetAlerts = budgets
    .map((budget) => {
      const spent = spentMap.get(budget.category) || 0;
      const utilizationPct = budget.limit > 0 ? Math.round((spent / budget.limit) * 100) : 0;
      return {
        category: budget.category,
        limit: roundMoney(budget.limit),
        spent: roundMoney(spent),
        utilizationPct,
        status: utilizationPct >= 100 ? 'exceeded' : utilizationPct >= 80 ? 'warning' : 'safe',
      };
    })
    .filter((b) => b.status !== 'safe')
    .sort((a, b) => b.utilizationPct - a.utilizationPct);

  res.status(200).json({
    success: true,
    data: {
      month,
      summary: {
        totalIncome,
        totalExpenses,
        netBalance,
        savingsRate,
        transactionCount,
        totalBudget,
        budgetedSpent,
        budgetUtilizationPct: totalBudget > 0 ? Math.round((budgetedSpent / totalBudget) * 100) : 0,
        prevMonthExpenses: prevExpense,
        expenseChangePct,
      },
      categoryBreakdown,
      monthlyTrend: Array.from(trendMap.values()),
      budgetAlerts,
      recentTransactions,
    },
  });
});
