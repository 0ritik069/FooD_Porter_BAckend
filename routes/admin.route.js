const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');
const restController = require('../controllers/restaurant.controller');
const upload = require('../middleware/upload');


router.get('/dashboard', verifyToken, requireRole('admin'), adminController.getDashboardData);
router.post("/add", verifyToken, requireRole('admin'), upload.single("profile_Image"), adminController.addAdmin);

router.get('/profile', verifyToken, requireRole('admin'), adminController.getProfile);

router.post('/profile/',
    upload.single('profile_Image'),
    verifyToken, requireRole('admin'),
    adminController.updateProfile
);
router.post('/notifications/', verifyToken, requireRole('admin'), adminController.createNotification);
router.get('/notifications/', verifyToken, requireRole('admin'), adminController.getNotifications);
router.post('/notifications/:id', verifyToken, requireRole('admin'), adminController.markNotificationRead);
router.post('/notifications/read/all', verifyToken, requireRole('admin'), adminController.markAllNotificationsRead);
router.post('/notifications/delete/:id', verifyToken, requireRole('admin'), adminController.deleteNotification);

router.get('/complains/get', verifyToken, requireRole('admin'), adminController.getAllComplaints);
router.post('/complains/status/:id', verifyToken, requireRole('admin'), adminController.updateStatus);

router.post("/policies", verifyToken, requireRole('admin'), adminController.createPolicy);
router.get("/policies", verifyToken, adminController.getPolicies);
router.post("/policies/:id", verifyToken, requireRole('admin'), adminController.updatePolicy);
router.delete("/policies/:id", verifyToken, requireRole('admin'), adminController.deletePolicy);

router.get('/withdraw/list', verifyToken, requireRole('admin'), adminController.withdrawList);
router.get('/list', verifyToken, requireRole('admin'), adminController.listAdmins);

router.get('/driver_list', verifyToken, requireRole('admin'), restController.getDriverList);
router.get('/restaurant/owner_list', verifyToken, requireRole('admin'), adminController.restaurantOwnerList);
router.post('/restaurant/list', verifyToken, requireRole('admin'), adminController.getAllRestaurantByAdmin);

module.exports = router;
