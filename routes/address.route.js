const express = require('express');
const router = express.Router();
const addressCtrl = require('../controllers/address.controller');
const { verifyToken } = require('../middleware/auth.middleware');

router.post('/add', verifyToken, addressCtrl.addAddress);
router.post('/', verifyToken, addressCtrl.getAddresses);
router.post('/change-address/:id', verifyToken, addressCtrl.updateAddress);
router.post('/delete/:id', verifyToken, addressCtrl.deleteAddress);
router.post('/set-default', verifyToken, addressCtrl.setDefaultAddress);
router.post('/confirm', verifyToken, addressCtrl.confirmLocation);

module.exports = router;
