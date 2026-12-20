import mongoose from 'mongoose';
import { ALL_CATEGORIES, PAYMENT_METHODS, TRANSACTION_TYPES } from '../constants/categories.js';

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [100, 'Title must be at most 100 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [100000000, 'Amount exceeds maximum allowed limit'],
    },
    type: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: [true, 'Transaction type is required'],
    },
    category: {
      type: String,
      enum: ALL_CATEGORIES,
      required: [true, 'Category is required'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'UPI',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes must be at most 300 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Supports fast per-user monthly dashboard queries and filtered listing.
transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, category: 1, date: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
