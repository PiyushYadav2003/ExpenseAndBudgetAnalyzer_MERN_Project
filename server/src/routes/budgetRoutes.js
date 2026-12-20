import { Router } from 'express';
import { deleteBudget, listBudgets, upsertBudget } from '../controllers/budgetController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listBudgetsQuerySchema, upsertBudgetSchema } from '../validators/budgetValidators.js';

const router = Router();

router.use(protect);

router.get('/', validate(listBudgetsQuerySchema, 'query'), listBudgets);
router.put('/', validate(upsertBudgetSchema), upsertBudget);
router.delete('/:id', deleteBudget);

export default router;
