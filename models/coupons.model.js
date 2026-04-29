const db = require("../config/db");

exports.create = async (data = {}) => {
  const [result] = await db.query(
    `INSERT INTO coupons 
      (restaurant_id, code, discount_percent, min_order_amount, max_discount, expiry_date, is_active, type, image, heading, terms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.restaurant_id || null,
      data.code,
      data.discount_percent,
      data.min_order_amount,
      data.max_discount,
      data.expiry_date,
      data.is_active ?? 1,
      data.type || "restaurant",
      data.image || null,
      data.heading || null,
      data.terms || null,
    ]
  );
  return result.insertId;
};

exports.getAll = async () => {
  const [rows] = await db.query("SELECT * FROM coupons");
  return rows;
};

exports.getById = async (id) => {
  const [rows] = await db.query("SELECT * FROM coupons WHERE id = ?", [id]);
  return rows[0];
};

exports.getByRestaurantId = async (restaurant_id) => {
  const [rows] = await db.query(
    `SELECT * FROM coupons WHERE restaurant_id = ? AND is_active = 1 ORDER BY created_at DESC`,
    [restaurant_id]
  );
  return rows;
};

exports.getByCode = async (code) => {
  const [rows] = await db.query("SELECT * FROM coupons WHERE code = ?", [code]);
  return rows[0];
};

exports.update = async (id, couponData) => {
  const [result] = await db.query(
    `UPDATE coupons 
     SET restaurant_id=?, code=?, discount_percent=?, min_order_amount=?, max_discount=?, expiry_date=?, is_active=?, type=?, image=?, heading=?, terms=? 
     WHERE id=?`,
    [
      couponData.restaurant_id,
      couponData.code,
      couponData.discount_percent,
      couponData.min_order_amount,
      couponData.max_discount,
      couponData.expiry_date,
      couponData.is_active,
      couponData.type,
      couponData.image,
      couponData.heading,
      couponData.terms,
      id
    ]
  );
  return result;
};

exports.remove = async (id) => {
  const [result] = await db.query("DELETE FROM coupons WHERE id = ?", [id]);
  return result;
};

exports.getActive = async () => {
  const today = new Date().toISOString().split("T")[0];
  const [rows] = await db.query(
    `SELECT * FROM coupons 
     WHERE is_active = 1 AND expiry_date >= ?`,
    [today]
  );
  return rows;
};

exports.applyCoupon = async (code, orderAmount) => {
  const today = new Date().toISOString().split("T")[0];

  const [rows] = await db.query(
    `SELECT * FROM coupons 
     WHERE code = ? AND is_active = 1 AND expiry_date >= ? 
     LIMIT 1`,
    [code, today]
  );

  if (rows.length === 0) {
    return { success: false, message: "Invalid or expired coupon" };
  }

  const coupon = rows[0];

  if (orderAmount < coupon.min_order_amount) {
    return { success: false, message: `Order amount should be at least ₹${coupon.min_order_amount}` };
  }

  let discount = (orderAmount * coupon.discount_percent) / 100;

  if (discount > coupon.max_discount) {
    discount = coupon.max_discount;
  }

  const finalAmount = orderAmount - discount;

  return {
    success: true,
    message: "Coupon applied successfully",
    coupon,
    discount,
    finalAmount
  };
};
