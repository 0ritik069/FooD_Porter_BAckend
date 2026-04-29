// routes/user.routes.js
const express = require('express');
const router = express.Router();
const userCtl = require('../controllers/customer.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload');

router.get('/:id', verifyToken, userCtl.getOne);
router.get('/', verifyToken, userCtl.getAll);
router.post('/', upload.single('profile_image'), verifyToken, userCtl.add);
router.post('/:id', upload.single('profile_image'), verifyToken, userCtl.update);
router.delete('/:id', verifyToken, userCtl.remove);

router.post('/profile/get', verifyToken, requireRole('customer'), userCtl.customerProfile);
router.post('/update/profile',
    verifyToken, requireRole('customer'),
    upload.single('profile_image'),
    userCtl.updateCustomerProfile
);

router.post('/complaints/add', verifyToken, userCtl.createComplaints);

router.post('/nearby', userCtl.getNearbyRestaurants);

module.exports = router;
