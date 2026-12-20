import { z } from 'zod';
import { EXPENSE_CATEGORIES } from '../constants/categories.js';

export const upsertBudgetSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES, {
    errorMap: () => ({ message: 'Budgets can only be set for expense categories' }),
  }),
  month: z
    .string({ required_error: 'Month is required' })
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format'),
  limit: z.coerce
    .number({ invalid_type_error: 'Budget limit must be a valid number' })
    .min(1, 'Budget limit must be at least 1')
    .max(100000000, 'Budget limit exceeds maximum allowed limit'),
});

export const listBudgetsQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format')
    .optional(),
});
