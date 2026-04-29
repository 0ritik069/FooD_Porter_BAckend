const express = require('express');
const router = express.Router();
const cartCtl = require('../controllers/cart.controller');
const { verifyToken } = require('../middleware/auth.middleware');

router.post('/add', verifyToken, cartCtl.addToCart);     // +1 / create
router.post('/update', verifyToken, cartCtl.updateQuantity); // absolute set
router.post('/increment', verifyToken, cartCtl.incrementItem);  // +1
router.post('/decrement', verifyToken, cartCtl.decrementItem);  // –1  (delete if 0)

router.post('/details', verifyToken, cartCtl.getCartByUser);
router.post('/removed/:dish_id', verifyToken, cartCtl.removeFromCart);

module.exports = router;
