const express = require('express');
const router = express.Router();
// const upload = require('../upload');

const { loginCustomer, loginDriver, loginRestaurant, loginAdmin } = require('../controllers/login.controller');
const signup = require("../controllers/signup.controller");
const authController = require('../controllers/auth.controller');
const socialLoginController = require('../controllers/socialLogin.controller');
const { verifyToken } = require('../middleware/auth.middleware');

router.post('/signup', signup);

router.post('/login/customer', loginCustomer);
router.post('/login/driver', loginDriver);
router.post('/login/restaurant', loginRestaurant);
router.post('/login/admin', loginAdmin);

router.post('/forgot-password', authController.forgotPassword);
router.post('/verify-otp', verifyToken, authController.verifyEmailWithOTP);
router.post('/change-password', verifyToken, authController.changePassword);
router.post('/reset-password', verifyToken, authController.resetPassword);
router.post('/logout', verifyToken, authController.logoutUser);

router.post('/social-login', socialLoginController.socialLogin);

module.exports = router;
