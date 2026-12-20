import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../constants/categories.js';

const budgetSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      required: [true, 'Category is required'],
    },
    month: {
      type: String,
      required: [true, 'Month (YYYY-MM) is required'],
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format'],
    },
    limit: {
      type: Number,
      required: [true, 'Budget limit is required'],
      min: [1, 'Budget limit must be at least 1'],
      max: [100000000, 'Budget limit exceeds maximum allowed limit'],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate budgets for the same user, category, and month.
budgetSchema.index({ user: 1, category: 1, month: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
