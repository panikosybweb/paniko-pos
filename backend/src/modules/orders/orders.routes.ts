import { Router } from 'express';
import { authenticate, authorize } from '../../common/middleware/auth';
import { UserRole } from '../../common/utils/enums';
import * as ordersController from './orders.controller';

const router = Router();
router.use(authenticate);

router.get('/', ordersController.getOrders);
router.get('/active', ordersController.getActiveOrders);
router.get('/ready-to-pay', ordersController.getReadyToPayOrders);
router.get('/daily-close/current', ordersController.getDailyCloseCurrent);
router.get('/daily-close/summary', ordersController.getDailyCloseSummary);
router.get('/stats/today', ordersController.getTodayStats);
router.get('/stats/period', ordersController.getPeriodStats);
router.get('/:id', ordersController.getOrderById);

router.post('/', ordersController.createOrder);
router.put('/:id/status', ordersController.updateOrderStatus);
router.post('/:id/pay', ordersController.payOrder);
router.post('/daily-close/close', ordersController.closeDailyClose);

export default router;