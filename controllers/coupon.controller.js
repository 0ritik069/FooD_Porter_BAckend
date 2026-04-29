const Coupon = require("../models/coupons.model");

exports.createCoupon = async (req, res) => {
  try {
    const id = await Coupon.create(req.body);
    return res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      id
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: "Error creating coupons",
      Error: err.message
    });
  }
};

exports.getAll = async (req, res) => {
  try {
    const coupons = await Coupon.getAll();
    return res.json({
      success: true,
      message: 'Coupons lists',
      data: coupons
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error fetching coupons",
      error: err.message
    });
  }
};


exports.getById = async (req, res) => {
  try {
    const coupon = await Coupon.getById(req.params.id);
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found"
      });
    }
    res.json({ success: true, data: coupon });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error fetching coupon",
      error: err.message
    });
  }
};

exports.update = async (req, res) => {
  try {
    await Coupon.update(req.params.id, req.body);
    res.json({ success: true, message: "Coupon updated successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error updating coupon", error: err.message });
  }
};

exports.remove = async (req, res) => {
  try {
    await Coupon.remove(req.params.id);
    res.json({ success: true, message: "Coupon deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error deleting coupon", error: err.message });
  }
};

exports.getActive = async (req, res) => {
  try {
    const coupons = await Coupon.getActive();
    res.json({ success: true, data: coupons });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error fetching active coupons",
      error: err.message
    });
  }
};

exports.applyCoupon = async (req, res) => {
  try {
    const { code, orderAmount } = req.body;

    if (!code || !orderAmount) {
      return res.status(400).json({
        success: false,
        message: "Code and orderAmount are required"
      });
    }

    const result = await Coupon.applyCoupon(code, orderAmount);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error applying coupon",
      error: err.message
    });
  }
};


exports.getCouponsByRestaurant = async (req, res) => {
  try {
    const { restaurant_id } = req.params;
    const coupons = await Coupon.getByRestaurantId(restaurant_id);
    return res.json({ success: true, data: coupons });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
