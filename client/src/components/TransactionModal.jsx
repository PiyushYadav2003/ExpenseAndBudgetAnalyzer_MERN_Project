import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/categories.js';
import { extractErrorMessage, extractFieldErrors, getTodayInputValue } from '../utils/format.js';

export function TransactionModal({ open, initialData = null, defaultMonth, onClose, onSave }) {
  const isEdit = Boolean(initialData);
  const [form, setForm] = useState({
    title: '',
    amount: '',
    type: 'expense',
    category: EXPENSE_CATEGORIES[0],
    date: getTodayInputValue(),
    paymentMethod: PAYMENT_METHODS[0],
    notes: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setFormError('');

    if (initialData) {
      setForm({
        title: initialData.title || '',
        amount: String(initialData.amount ?? ''),
        type: initialData.type || 'expense',
        category: initialData.category || EXPENSE_CATEGORIES[0],
        date: initialData.date ? new Date(initialData.date).toISOString().slice(0, 10) : getTodayInputValue(),
        paymentMethod: initialData.paymentMethod || PAYMENT_METHODS[0],
        notes: initialData.notes || '',
      });
    } else {
      const today = getTodayInputValue();
      const defaultDate =
        defaultMonth && !today.startsWith(defaultMonth) ? `${defaultMonth}-01` : today;
      setForm({
        title: '',
        amount: '',
        type: 'expense',
        category: EXPENSE_CATEGORIES[0],
        date: defaultDate,
        paymentMethod: PAYMENT_METHODS[0],
        notes: '',
      });
    }
  }, [open, initialData, defaultMonth]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const categories = form.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  function handleTypeChange(nextType) {
    const nextCategories = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: nextCategories.includes(prev.category) ? prev.category : nextCategories[0],
    }));
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const errors = {};

    if (!form.title.trim() || form.title.trim().length < 2) {
      errors.title = 'Enter a title of at least 2 characters.';
    }
    const parsedAmount = Number(form.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      errors.amount = 'Enter an amount greater than 0.';
    }
    if (!form.date) {
      errors.date = 'Choose a transaction date.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        title: form.title.trim(),
        amount: parsedAmount,
        type: form.type,
        category: form.category,
        date: form.date,
        paymentMethod: form.paymentMethod,
        notes: form.notes.trim(),
      });
      onClose();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEdit ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
            <p className="text-sm text-slate-500">Record an income or expense entry.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {formError && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['expense', 'income'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleTypeChange(type)}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  form.type === type
                    ? type === 'expense'
                      ? 'bg-white text-rose-600 shadow-sm'
                      : 'bg-white text-emerald-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="tx-title" className="label">
              Title
            </label>
            <input
              id="tx-title"
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Monthly Groceries"
              className="input"
              maxLength={100}
            />
            {fieldErrors.title && <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-amount" className="label">
                Amount
              </label>
              <input
                id="tx-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={handleChange}
                placeholder="0.00"
                className="input"
              />
              {fieldErrors.amount && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.amount}</p>
              )}
            </div>
            <div>
              <label htmlFor="tx-date" className="label">
                Date
              </label>
              <input
                id="tx-date"
                name="date"
                type="date"
                value={form.date}
                onChange={handleChange}
                className="input"
              />
              {fieldErrors.date && <p className="mt-1 text-xs text-rose-600">{fieldErrors.date}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-category" className="label">
                Category
              </label>
              <select
                id="tx-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="input"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.category}</p>
              )}
            </div>
            <div>
              <label htmlFor="tx-method" className="label">
                Payment Method
              </label>
              <select
                id="tx-method"
                name="paymentMethod"
                value={form.paymentMethod}
                onChange={handleChange}
                className="input"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="label">
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="tx-notes"
              name="notes"
              rows={2}
              value={form.notes}
              onChange={handleChange}
              placeholder="Add any extra context..."
              className="input resize-none"
              maxLength={300}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
