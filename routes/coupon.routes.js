const express = require('express');
const router = express.Router();
const couponController = require('../controllers/coupon.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');



router.post('/create', verifyToken, requireRole('restaurant'), couponController.createCoupon);
router.post('/list', couponController.getAll);
router.post("/:id", couponController.getById);
router.post("/active", couponController.getActive);
router.post('/apply', couponController.applyCoupon);
router.get('/restaurant/:restaurant_id', verifyToken, requireRole('restaurant'), couponController.getCouponsByRestaurant);

module.exports = router;
