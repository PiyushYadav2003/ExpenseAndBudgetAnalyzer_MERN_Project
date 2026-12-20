import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { apiClient } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { MonthSelector } from '../components/MonthSelector.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { BudgetModal } from '../components/BudgetModal.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { getCategoryColor } from '../utils/categories.js';
import { extractErrorMessage, formatCurrency, getCurrentMonthKey } from '../utils/format.js';

const STATUS_BADGE = {
  safe: {
    label: 'On track',
    classes: 'bg-emerald-50 text-emerald-700',
    bar: 'bg-emerald-500',
  },
  warning: {
    label: 'Near limit',
    classes: 'bg-amber-50 text-amber-700',
    bar: 'bg-amber-500',
  },
  exceeded: {
    label: 'Over budget',
    classes: 'bg-rose-50 text-rose-700',
    bar: 'bg-rose-500',
  },
};

export function BudgetsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'INR';

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/budgets', { params: { month } });
      setData(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load budgets.'));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchBudgets();
  }, [fetchBudgets]);

  async function handleSaveBudget(payload) {
    await apiClient.put('/budgets', payload);
    showToast(`Budget saved for ${payload.category}.`);
    setEditingBudget(null);
    await fetchBudgets();
  }

  async function handleConfirmDelete() {
    if (!deletingBudget) return;
    setDeleteLoading(true);
    try {
      await apiClient.delete(`/budgets/${deletingBudget._id}`);
      showToast('Budget removed.');
      setDeletingBudget(null);
      await fetchBudgets();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete budget.'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  }

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Monthly Budgets</h1>
          <p className="mt-1 text-sm text-slate-500">
            Set category spending limits and get alerted before you overspend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthSelector value={month} onChange={setMonth} />
          <button
            type="button"
            onClick={() => {
              setEditingBudget(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Set Budget</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Calculating budget utilization..." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Total Budgeted"
              value={formatCurrency(summary?.totalBudget, currency)}
              subtitle={`${data?.items?.length || 0} active categories`}
              icon={PiggyBank}
              accent="blue"
            />
            <StatCard
              title="Budgeted Spend"
              value={formatCurrency(summary?.totalSpent, currency)}
              subtitle={`${summary?.overallUtilizationPct || 0}% of total limit`}
              icon={Wallet}
              accent={
                summary?.overallUtilizationPct >= 100
                  ? 'rose'
                  : summary?.overallUtilizationPct >= 80
                  ? 'amber'
                  : 'green'
              }
            />
            <StatCard
              title="Alerts Active"
              value={String((summary?.exceededCount || 0) + (summary?.warningCount || 0))}
              subtitle={`${summary?.exceededCount || 0} exceeded · ${summary?.warningCount || 0} near limit`}
              icon={(summary?.exceededCount || 0) > 0 ? AlertTriangle : CheckCircle2}
              accent={
                (summary?.exceededCount || 0) > 0
                  ? 'rose'
                  : (summary?.warningCount || 0) > 0
                  ? 'amber'
                  : 'green'
              }
            />
          </div>

          {data?.items?.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {data.items.map((budget) => {
                const badge = STATUS_BADGE[budget.status] || STATUS_BADGE.safe;
                const progressWidth = Math.min(100, budget.utilizationPct);

                return (
                  <div key={budget._id} className="card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: getCategoryColor(budget.category) }}
                        />
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">
                            {budget.category}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {budget.transactionCount} expense
                            {budget.transactionCount === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudget(budget);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"
                          aria-label={`Edit budget for ${budget.category}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBudget(budget)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete budget for ${budget.category}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-baseline justify-between text-sm">
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(budget.spent, currency)}{' '}
                          <span className="font-normal text-slate-500">
                            of {formatCurrency(budget.limit, currency)}
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {budget.utilizationPct}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${badge.bar}`}
                          style={{ width: `${progressWidth}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        {budget.remaining >= 0
                          ? `${formatCurrency(budget.remaining, currency)} remaining`
                          : `${formatCurrency(Math.abs(budget.remaining), currency)} over budget`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={PiggyBank}
              title="No budgets configured for this month"
              description="Assign monthly spending limits to expense categories to track your utilization automatically."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setEditingBudget(null);
                    setModalOpen(true);
                  }}
                  className="btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  <span>Set First Budget</span>
                </button>
              }
            />
          )}

          {data?.unbudgetedCategories?.length > 0 && (
            <div className="card p-5">
              <h2 className="text-base font-semibold text-slate-900">Unbudgeted Spending</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Categories with expenses this month but no assigned budget yet.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.unbudgetedCategories.map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{cat.category}</p>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(cat.spent, currency)} spent
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBudget({
                          category: cat.category,
                          limit: Math.ceil(cat.spent / 500) * 500 || 1000,
                        });
                        setModalOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-50"
                    >
                      Add limit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <BudgetModal
        open={modalOpen}
        month={month}
        initialData={editingBudget}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
        }}
        onSave={handleSaveBudget}
      />

      <ConfirmDialog
        open={Boolean(deletingBudget)}
        title="Delete budget?"
        description={
          deletingBudget
            ? `Remove the ${formatCurrency(deletingBudget.limit, currency)} limit for "${
                deletingBudget.category
              }"?`
            : ''
        }
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
}
