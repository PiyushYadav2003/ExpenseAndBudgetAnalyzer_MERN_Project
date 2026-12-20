import { Budget } from '../models/Budget.js';
import { Transaction } from '../models/Transaction.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getCurrentMonthKey, getMonthDateRange, roundMoney } from '../utils/monthUtils.js';

function getBudgetStatus(utilizationPct) {
  if (utilizationPct >= 100) return 'exceeded';
  if (utilizationPct >= 80) return 'warning';
  return 'safe';
}

export const listBudgets = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonthKey();
  const { start, end } = getMonthDateRange(month);

  const [budgets, spentByCategory] = await Promise.all([
    Budget.find({ user: req.user._id, month }).sort({ category: 1 }).lean(),
    Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
          type: 'expense',
          date: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: '$category',
          spent: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const spentMap = new Map(spentByCategory.map((item) => [item._id, item]));

  let totalBudget = 0;
  let totalSpent = 0;

  const items = budgets.map((budget) => {
    const agg = spentMap.get(budget.category);
    const spent = roundMoney(agg?.spent || 0);
    const limit = roundMoney(budget.limit);
    const remaining = roundMoney(limit - spent);
    const utilizationPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;

    totalBudget += limit;
    totalSpent += spent;

    return {
      _id: budget._id,
      category: budget.category,
      month: budget.month,
      limit,
      spent,
      remaining,
      transactionCount: agg?.count || 0,
      utilizationPct,
      status: getBudgetStatus(utilizationPct),
    };
  });

  const unbudgetedCategories = spentByCategory
    .filter((item) => !budgets.some((b) => b.category === item._id))
    .map((item) => ({
      category: item._id,
      spent: roundMoney(item.spent),
      transactionCount: item.count,
    }))
    .sort((a, b) => b.spent - a.spent);

  res.status(200).json({
    success: true,
    data: {
      month,
      summary: {
        totalBudget: roundMoney(totalBudget),
        totalSpent: roundMoney(totalSpent),
        totalRemaining: roundMoney(totalBudget - totalSpent),
        overallUtilizationPct: totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0,
        exceededCount: items.filter((b) => b.status === 'exceeded').length,
        warningCount: items.filter((b) => b.status === 'warning').length,
      },
      items,
      unbudgetedCategories,
    },
  });
});

export const upsertBudget = asyncHandler(async (req, res) => {
  const { category, month, limit } = req.body;

  const budget = await Budget.findOneAndUpdate(
    { user: req.user._id, category, month },
    { $set: { limit } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  res.status(200).json({
    success: true,
    message: `Budget saved for ${category}.`,
    data: { budget },
  });
});

export const deleteBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!budget) {
    throw new ApiError(404, 'Budget not found.');
  }

  res.status(200).json({
    success: true,
    message: 'Budget deleted successfully.',
  });
});
