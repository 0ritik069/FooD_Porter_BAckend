const pool = require('../config/db');
const Cart = require('../models/cart.model');
require('dotenv').config();

const DISH_IMG_PATH = process.env.BASE_URL + '/uploads/dishes/';


const fetchCoupon = async (code) => {
  const [[row]] = await pool.query(
    `SELECT * FROM coupons
     WHERE code = ? AND is_active = 1 AND expiry_date > NOW()`,
    [code]
  );
  return row || null;
};

const calcDiscount = (coupon, subtotal) => {
  if (!coupon || subtotal < coupon.min_order_amount) return 0;
  if (coupon.discount_percent === null) return 0;

  let disc = (subtotal * coupon.discount_percent) / 100;
  if (coupon.max_discount && disc > coupon.max_discount) disc = coupon.max_discount;
  return Math.round(disc);
};

exports.addToCart = async (req, res) => {
  try {
    const { dish_id, quantity, addons_ids = [] } = req.body;

    if (!dish_id || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: 'dish_id and quantity are required'
      });
    }

    const DishId = Cart.checkDishexists(dish_id);
    if (!DishId) {
      return res.status(400).json({
        success: false,
        message: `DishId: ${dish_id} not Exists`
      });
    }

    const result = await Cart.addOrUpdate(req.user.id, dish_id, quantity, addons_ids);
    return res.json({
      success: true,
      message: quantity === 0 ? result.message : 'Cart Added successfully',
      ...result
    });

  } catch (err) {
    console.error('Add to cart error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getCartByUser = async (req, res) => {
  try {
    const cart = await Cart.getCartDetailsByUserId(req.user.id);
    return res.json({
      success: true,
      message: 'Carts Detail fetched successfully',
      Total: cart.items.length,
      cart
    });
  } catch (err) {
    console.error('Error fetching cart:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateQuantity = async (req, res) => {
  try {
    const { dish_id, quantity } = req.body;
    await Cart.setQuantity(req.user.id, dish_id, quantity);
    return res.status(200).json({
      success: true,
      message: 'Cart updated'
    });
  } catch (err) {
    console.error('error', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
};

exports.incrementItem = async (req, res) => {
  try {
    await Cart.increment(req.user.id, req.body.dish_id, 1);
    return res.status(200).json({
      success: true,
      message: 'Quantity increased'
    });
  } catch (err) {
    console.error('error', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
};

exports.decrementItem = async (req, res) => {
  try {
    await Cart.decrement(req.user.id, req.body.dish_id, 1);
    return res.json({
      success: true,
      message: 'Quantity decreased'
    });

  } catch (err) {
    console.error('error', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
};

exports.removeFromCart = async (req, res) => {
  try {
    const user_id = req.user.id;
    const dish_id = req.params.dish_id;

    const result = await Cart.removeCartItem(user_id, dish_id);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart'
      });
    }

    return res.json({
      success: true,
      message: `Cart's item removed successfully`,
      data: result
    });
  } catch (err) {
    console.error('Remove cart error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
