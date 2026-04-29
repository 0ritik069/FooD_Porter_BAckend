const express = require('express');
const router = express.Router();
const checkoutController = require('../controllers/checkOut.controller');
const { verifyToken } = require('../middleware/auth.middleware');


router.post('/', verifyToken, checkoutController.checkout);

module.exports = router;
