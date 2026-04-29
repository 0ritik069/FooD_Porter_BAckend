const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');
const driverController = require('../controllers/driver.controller');
const driverValidation = require('../validations/driverValidator');
const { validate } = require('../middleware/validationResultHandler');

router.post('/signup',
    upload.single('profile_Image'),
    driverValidation.driverSignupValidator,
    validate,
    driverController.driverSignup
);
router.post('/profile', verifyToken, requireRole('driver'), driverController.getDriverProfile);

router.post('/profile/update',
    verifyToken, requireRole('driver'),
    upload.single('profile_Image'),
    driverValidation.driverUpdateValidator,
    validate,
    driverController.updateDriverProfile
);

router.post('/admin/approve', verifyToken, requireRole('admin'), driverController.approvedDriver);

router.post('/assign', verifyToken, requireRole('restaurant'), driverController.assignOrder);
router.post('/order_response', verifyToken, requireRole('driver'), driverController.driverRespond);
router.post('/order/request', verifyToken, requireRole('driver'), driverController.getOrderRequest);
router.post('/assign/orders', verifyToken, requireRole('driver'), driverController.getAssignedOrdersForDriver);
router.post('/order/status', verifyToken, requireRole('driver'), driverController.updateOrderStatus);

// --------------------------------------------- Rating & Reviews -------------------------------- //

router.post('/rating/add', verifyToken, requireRole('customer'), driverController.addDriverReview);
router.post('/reviews/get', verifyToken, requireRole('driver'), driverController.getDriverReviews);

router.post('/earnings', verifyToken, requireRole('driver'), driverController.getDriverEarnings);
router.post('/update_location', verifyToken, requireRole('driver'), driverController.updateLocation);

module.exports = router;
