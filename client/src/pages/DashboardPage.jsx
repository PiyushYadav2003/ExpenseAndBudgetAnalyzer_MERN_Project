import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { MonthSelector } from '../components/MonthSelector.jsx';
import { TransactionModal } from '../components/TransactionModal.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { getCategoryColor } from '../utils/categories.js';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
  getCurrentMonthKey,
} from '../utils/format.js';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'INR';

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/analytics/summary', { params: { month } });
      setData(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard summary.'));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  async function handleAddTransaction(payload) {
    await apiClient.post('/transactions', payload);
    showToast('Transaction added successfully.');
    await fetchDashboard();
  }

  const summary = data?.summary;
  const expenseChangeText =
    summary?.expenseChangePct === null || summary?.expenseChangePct === undefined
      ? 'No prior month data'
      : `${summary.expenseChangePct > 0 ? '+' : ''}${summary.expenseChangePct}% vs last month`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of your cash flow, top spending categories, and budget alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthSelector value={month} onChange={setMonth} />
          <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Analyzing your monthly finances..." />
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Income"
              value={formatCurrency(summary?.totalIncome, currency)}
              subtitle={`${summary?.transactionCount || 0} transactions this month`}
              icon={TrendingUp}
              accent="green"
            />
            <StatCard
              title="Total Expenses"
              value={formatCurrency(summary?.totalExpenses, currency)}
              subtitle={expenseChangeText}
              icon={TrendingDown}
              accent="rose"
            />
            <StatCard
              title="Net Balance"
              value={formatCurrency(summary?.netBalance, currency)}
              subtitle={`Savings rate: ${summary?.savingsRate || 0}%`}
              icon={Wallet}
              accent={summary?.netBalance >= 0 ? 'blue' : 'rose'}
            />
            <StatCard
              title="Budget Used"
              value={summary?.totalBudget > 0 ? `${summary.budgetUtilizationPct}%` : 'Not set'}
              subtitle={
                summary?.totalBudget > 0
                  ? `${formatCurrency(summary.budgetedSpent ?? summary.totalExpenses, currency)} of ${formatCurrency(
                      summary.totalBudget,
                      currency
                    )}`
                  : 'Create monthly limits in Budgets'
              }
              icon={PiggyBank}
              accent={
                summary?.budgetUtilizationPct >= 100
                  ? 'rose'
                  : summary?.budgetUtilizationPct >= 80
                  ? 'amber'
                  : 'blue'
              }
            />
          </div>

          {/* Budget Alerts Banner */}
          {data?.budgetAlerts?.length > 0 && (
            <div className="card border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-amber-900">
                      Budget Alerts ({data.budgetAlerts.length})
                    </h2>
                    <Link
                      to="/budgets"
                      className="text-xs font-semibold text-amber-800 underline hover:text-amber-950"
                    >
                      Manage budgets
                    </Link>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {data.budgetAlerts.map((alert) => (
                      <span
                        key={alert.category}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                          alert.status === 'exceeded'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        <span>{alert.category}:</span>
                        <strong>{alert.utilizationPct}%</strong>
                        <span>
                          ({formatCurrency(alert.spent, currency)} /{' '}
                          {formatCurrency(alert.limit, currency)})
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="card p-5 lg:col-span-2">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">6-Month Cash Flow</h2>
                <p className="text-xs text-slate-500">Income vs. expenses trend over time</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data?.monthlyTrend || []}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      width={58}
                      tickFormatter={(val) =>
                        val >= 1000 ? `${Math.round(val / 1000)}k` : String(val)
                      }
                    />
                    <Tooltip
                      formatter={(val) => formatCurrency(val, currency)}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">Spending by Category</h2>
                <p className="text-xs text-slate-500">Expense share for selected month</p>
              </div>
              {data?.categoryBreakdown?.length > 0 ? (
                <>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.categoryBreakdown}
                          dataKey="amount"
                          nameKey="category"
                          innerRadius={52}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {data.categoryBreakdown.map((entry) => (
                            <Cell key={entry.category} fill={getCategoryColor(entry.category)} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                    {data.categoryBreakdown.map((item) => (
                      <div
                        key={item.category}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: getCategoryColor(item.category) }}
                          />
                          <span className="truncate text-slate-700">{item.category}</span>
                        </div>
                        <div className="ml-2 flex shrink-0 items-center gap-2">
                          <span className="text-slate-400">{item.sharePct}%</span>
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(item.amount, currency)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex h-60 items-center justify-center text-center text-sm text-slate-400">
                  No expenses recorded for this month.
                </div>
              )}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recent Transactions</h2>
                <p className="text-xs text-slate-500">Latest activity in the selected month</p>
              </div>
              <Link
                to="/transactions"
                className="text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                View all
              </Link>
            </div>

            {data?.recentTransactions?.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.recentTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  return (
                    <div key={tx._id} className="flex items-center justify-between gap-4 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isIncome
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {isIncome ? (
                            <ArrowUpRight className="h-4 w-4" />
                          ) : (
                            <ArrowDownRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {tx.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {tx.category} · {tx.paymentMethod} · {formatDate(tx.date)}
                          </p>
                        </div>
                      </div>
                      <p
                        className={`shrink-0 text-sm font-semibold ${
                          isIncome ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={Receipt}
                title="No transactions yet this month"
                description="Add your first income or expense entry to unlock charts and budget tracking."
                action={
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Transaction</span>
                  </button>
                }
              />
            )}
          </div>
        </>
      )}

      <TransactionModal
        open={modalOpen}
        defaultMonth={month}
        onClose={() => setModalOpen(false)}
        onSave={handleAddTransaction}
      />
    </div>
  );
}
