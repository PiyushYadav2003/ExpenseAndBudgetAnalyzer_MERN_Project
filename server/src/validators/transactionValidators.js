import { z } from 'zod';
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  TRANSACTION_TYPES,
} from '../constants/categories.js';

function isValidDateString(value) {
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

const baseTransactionFields = {
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(100, 'Title must be at most 100 characters'),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a valid number' })
    .positive('Amount must be greater than 0')
    .max(100000000, 'Amount exceeds maximum allowed limit'),
  type: z.enum(TRANSACTION_TYPES, {
    errorMap: () => ({ message: 'Type must be either income or expense' }),
  }),
  category: z.enum(ALL_CATEGORIES, {
    errorMap: () => ({ message: 'Please choose a valid category' }),
  }),
  date: z
    .string({ required_error: 'Date is required' })
    .refine(isValidDateString, 'Please provide a valid date'),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('UPI'),
  notes: z.string().trim().max(300, 'Notes must be at most 300 characters').optional().default(''),
};

function matchesTypeCategory(data) {
  if (!data.type || !data.category) return true;
  if (data.type === 'expense') return EXPENSE_CATEGORIES.includes(data.category);
  return INCOME_CATEGORIES.includes(data.category);
}

export const createTransactionSchema = z
  .object(baseTransactionFields)
  .refine(matchesTypeCategory, {
    message: 'Selected category does not match the transaction type',
    path: ['category'],
  });

export const updateTransactionSchema = z
  .object({
    title: baseTransactionFields.title.optional(),
    amount: baseTransactionFields.amount.optional(),
    type: baseTransactionFields.type.optional(),
    category: baseTransactionFields.category.optional(),
    date: baseTransactionFields.date.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    notes: z.string().trim().max(300, 'Notes must be at most 300 characters').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listTransactionsQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format')
    .optional(),
  type: z.enum(TRANSACTION_TYPES).optional(),
  category: z.enum(ALL_CATEGORIES).optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(['date', 'amount', 'title', 'createdAt']).optional().default('date'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
