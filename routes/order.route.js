const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

router.post('/place-order', verifyToken, orderController.placeOrder);

router.post('/confirm', verifyToken, requireRole('restaurant'), orderController.confirmOrderByRestaurant);

router.post('/', verifyToken, orderController.getMyOrders);
router.post('/cancel', verifyToken, orderController.cancelOrderItem);
router.post('/track', verifyToken, orderController.trackOrder);

router.post('/rate', verifyToken, orderController.rateOrderItem);
router.post('/details', verifyToken, orderController.getOrderDetails);
router.post('/delete', verifyToken, orderController.softDeleteOrder);
router.post('/pay-history', verifyToken, orderController.getPaymentHistory);
router.post('/download-invoice', verifyToken, orderController.downloadInvoice);
router.post('/reviews', verifyToken, orderController.getUserReviews);

router.post(
  '/update/:orderId',
  verifyToken,
  orderController.updateOrderStatus
);

// --------------------------------------- Admin ---------------------------------------------- //

router.post('/order-list', verifyToken, requireRole('admin'), orderController.getAllOrders);
router.delete('/:id', verifyToken, requireRole('admin'), orderController.deleteOrderByAdmin);
router.post('/status/:orderId', verifyToken, requireRole('admin'), orderController.updateOrderStatusByAdmin);
router.post('/total_earning', verifyToken, requireRole('admin'), orderController.getPaymentsAndEarningByAdmin);
router.post('/get_reports', verifyToken, requireRole('admin'), orderController.getReports);
router.post('/get_analytics', verifyToken, requireRole('admin'), orderController.getAnalytics);



// ----------------------------------------- Restaurant ----------------------------------------- //

router.post("/restaurant/list",
  verifyToken, requireRole('restaurant'),
  orderController.getRestaurantOrders
);
router.post("/restaurants/details",
  verifyToken, requireRole('restaurant'),
  orderController.getRestaurantOrderDetails
);
router.post('/list', verifyToken, requireRole('restaurant'), orderController.listOrders);
router.post('/cancel/item', verifyToken, requireRole('restaurant'), orderController.cancelItem);
router.post('/history', verifyToken, requireRole('restaurant'), orderController.getOrderHistory);
router.get('/restaurant/earnings', verifyToken, requireRole('restaurant'), orderController.getRestaurantEarnings);
router.post('/rest/update/status', verifyToken, requireRole('restaurant'), orderController.updateOrderStatusByRestaurant);
router.get('/rest/reviews/get', verifyToken, requireRole('restaurant'), orderController.getRestaurantReviews)
router.get('/rest/trans/history', verifyToken, requireRole('restaurant'), orderController.getTransactionHistory);

module.exports = router;
