const express = require('express');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');
const notiCntl = require('../controllers/notification.controller');
const router = express.Router();


router.post('/send', verifyToken, notiCntl.createNotification);
router.post('/get', verifyToken, notiCntl.getUserNotification);
router.post('/read', verifyToken, notiCntl.markAsRead);
router.post('/delete', verifyToken, notiCntl.deleteNotification);


module.exports = router;
