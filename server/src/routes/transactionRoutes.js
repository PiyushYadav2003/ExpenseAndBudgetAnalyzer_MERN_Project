import { Router } from 'express';
import {
  createTransaction,
  deleteTransaction,
  exportTransactionsCsv,
  getTransactionById,
  listTransactions,
  updateTransaction,
} from '../controllers/transactionController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '../validators/transactionValidators.js';

const router = Router();

router.use(protect);

router.get('/export/csv', validate(listTransactionsQuerySchema, 'query'), exportTransactionsCsv);
router.get('/', validate(listTransactionsQuerySchema, 'query'), listTransactions);
router.post('/', validate(createTransactionSchema), createTransaction);
router.get('/:id', getTransactionById);
router.put('/:id', validate(updateTransactionSchema), updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
