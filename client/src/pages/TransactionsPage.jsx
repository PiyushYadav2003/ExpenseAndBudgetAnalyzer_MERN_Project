import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { MonthSelector } from '../components/MonthSelector.jsx';
import { TransactionModal } from '../components/TransactionModal.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getCategoryColor,
} from '../utils/categories.js';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
  getCurrentMonthKey,
} from '../utils/format.js';

export function TransactionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const currency = user?.currency || 'INR';

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [filterByMonth, setFilterByMonth] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 12 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildParams = useCallback(
    (includePaging = true) => {
      const params = { sortBy, sortOrder };
      if (filterByMonth) params.month = month;
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (searchQuery) params.search = searchQuery;
      if (includePaging) {
        params.page = page;
        params.limit = 12;
      }
      return params;
    },
    [filterByMonth, month, typeFilter, categoryFilter, searchQuery, sortBy, sortOrder, page]
  );

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/transactions', { params: buildParams(true) });
      const fetchedItems = res.data.data.items;
      const fetchedPagination = res.data.data.pagination;
      if (fetchedItems.length === 0 && page > 1 && fetchedPagination.totalPages < page) {
        setPage(Math.max(1, fetchedPagination.totalPages));
        return;
      }
      setItems(fetchedItems);
      setPagination(fetchedPagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch transactions.'));
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const categoryOptions =
    typeFilter === 'expense'
      ? EXPENSE_CATEGORIES
      : typeFilter === 'income'
      ? INCOME_CATEGORIES
      : ALL_CATEGORIES;

  async function handleSave(payload) {
    if (editingTx) {
      await apiClient.put(`/transactions/${editingTx._id}`, payload);
      showToast('Transaction updated.');
    } else {
      await apiClient.post('/transactions', payload);
      showToast('Transaction added.');
    }
    setEditingTx(null);
    await fetchTransactions();
  }

  async function handleConfirmDelete() {
    if (!deletingTx) return;
    setDeleteLoading(true);
    try {
      await apiClient.delete(`/transactions/${deletingTx._id}`);
      showToast('Transaction deleted.');
      setDeletingTx(null);
      await fetchTransactions();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete transaction.'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const res = await apiClient.get('/transactions/export/csv', {
        params: buildParams(false),
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filterByMonth
        ? `spendflow-transactions-${month}.csv`
        : 'spendflow-transactions.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CSV exported successfully.');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to export CSV.'), 'error');
    } finally {
      setExporting(false);
    }
  }

  function handleResetFilters() {
    setTypeFilter('');
    setCategoryFilter('');
    setSearchInput('');
    setSearchQuery('');
    setSortBy('date');
    setSortOrder('desc');
    setFilterByMonth(true);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Transactions</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, edit, delete, and export your financial records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting || pagination.total === 0}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <MonthSelector
              value={month}
              onChange={(nextMonth) => {
                setMonth(nextMonth);
                setFilterByMonth(true);
                setPage(1);
              }}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={!filterByMonth}
                onChange={(e) => {
                  setFilterByMonth(!e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Show all months
            </label>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            Reset filters
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, notes, category..."
              className="input pl-9"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCategoryFilter('');
              setPage(1);
            }}
            className="input"
          >
            <option value="">All types</option>
            <option value="expense">Expenses only</option>
            <option value="income">Income only</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="input"
          >
            <option value="">All categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(':');
              setSortBy(field);
              setSortOrder(order);
              setPage(1);
            }}
            className="input"
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="amount:desc">Highest amount</option>
            <option value="amount:asc">Lowest amount</option>
            <option value="title:asc">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading transactions..." />
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Receipt}
              title="No matching transactions"
              description="Try adjusting your filters or add a new income or expense record."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                  className="btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Transaction</span>
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Transaction</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5 text-right">Amount</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <tr key={tx._id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{tx.title}</p>
                          {tx.notes && (
                            <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                              {tx.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: getCategoryColor(tx.category) }}
                            />
                            {tx.category}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                          {formatDate(tx.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                          {tx.paymentMethod}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3.5 text-right font-semibold ${
                            isIncome ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTx(tx);
                                setModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-brand-600"
                              aria-label={`Edit ${tx.title}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTx(tx)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete ${tx.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-600">
              <p>
                Showing <span className="font-semibold">{items.length}</span> of{' '}
                <span className="font-semibold">{pagination.total}</span> records
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-1 font-medium">
                  Page {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <TransactionModal
        open={modalOpen}
        initialData={editingTx}
        defaultMonth={month}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete transaction?"
        description={
          deletingTx
            ? `This will permanently delete "${deletingTx.title}" (${formatCurrency(
                deletingTx.amount,
                currency
              )}).`
            : ''
        }
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
}
