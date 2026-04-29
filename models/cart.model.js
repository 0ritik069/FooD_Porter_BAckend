const pool = require('../config/db');
require('dotenv').config();
const BASE_URL = process.env.BASE_URL;

const Cart = {

  addOrUpdate: async (user_id, dish_id, quantity, addon_ids = []) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [[row]] = await conn.query(
        'SELECT id FROM carts WHERE user_id = ? AND dish_id = ?',
        [user_id, dish_id]
      );

      let cartItemId;

      if (quantity === 0) {
        if (row) {
          cartItemId = row.id;
          await conn.query('DELETE FROM cart_item_addons WHERE cart_id = ?', [cartItemId]);
          await conn.query('DELETE FROM carts WHERE id = ?', [cartItemId]);
        }

        await conn.commit();
        conn.release();

        return {
          removed: true,
          message: `Dish with ID ${dish_id} removed from cart`
        };
      }

      if (row) {
        await conn.query(
          'UPDATE carts SET quantity = ? WHERE user_id = ? AND dish_id = ?',
          [quantity, user_id, dish_id]
        );
        cartItemId = row.id;
      } else {
        const [insertResult] = await conn.query(
          'INSERT INTO carts (user_id, dish_id, quantity) VALUES (?, ?, ?)',
          [user_id, dish_id, quantity]
        );
        cartItemId = insertResult.insertId;
      }

      // Remove old addons
      await conn.query('DELETE FROM cart_item_addons WHERE cart_id = ?', [cartItemId]);

      // Add new addon_ids
      for (const addon_id of addon_ids) {
        await conn.query(
          'INSERT INTO cart_item_addons (cart_id, addon_id) VALUES (?, ?)',
          [cartItemId, addon_id]
        );
      }

      const [[updated]] = await conn.query(
        'SELECT quantity FROM carts WHERE id = ?', [cartItemId]
      );

      await conn.commit();
      conn.release();

      return {
        cart_item_id: cartItemId,
        total_quantity: updated.quantity,
        addons_added: addon_ids
      };

    } catch (err) {
      await conn.rollback();
      conn.release();
      console.error('Transaction failed in addOrUpdate:', err);
      throw err;
    }
  },

  checkDishexists: async (id) => {
    const [rows] = await pool.query(
      `Select id from dishes where id = ?`, [id]
    );
    return rows.length > 0;
  },

  getCartDetailsByUserId: async (user_id) => {
    const [cartItems] = await pool.query(`
    SELECT 
      c.id AS cart_id,
      c.dish_id,
      d.name AS dish_name,
      d.price AS dish_price,
      d.image,
      c.quantity
    FROM carts c
    JOIN dishes d ON c.dish_id = d.id
    WHERE c.user_id = ?`,
      [user_id]);

    let subTotal = 0;

    for (const item of cartItems) {
      item.image_url = `${BASE_URL}/uploads/dishes/${item.image}`;
      delete item.image;

      const [addons] = await pool.query(`
      SELECT a.id, a.name, a.price
      FROM cart_item_addons cia
      JOIN addons a ON cia.addon_id = a.id
      WHERE cia.cart_id = ?
    `, [item.cart_id]);

      item.addons = addons;

      const addonTotal = addons.reduce((sum, addon) => sum + parseFloat(addon.price || 0), 0);
      item.total_price = item.quantity * (parseFloat(item.dish_price) + addonTotal);

      subTotal += item.total_price;
    }

    const standard_delivery = subTotal > 499 ? 0 : 40;
    const total_price = subTotal + standard_delivery;

    return {
      items: cartItems,
      subTotal,
      standard_delivery,
      total_price
    };
  },

  removeCartItem: async (user_id, dish_id) => {
    const [[row]] = await pool.query(
      'SELECT id FROM carts WHERE user_id = ? AND dish_id = ?',
      [user_id, dish_id]
    );

    if (!row) return null;

    const cart_id = row.id;

    await pool.query('DELETE FROM cart_item_addons WHERE cart_id = ?', [cart_id]);
    await pool.query('DELETE FROM carts WHERE id = ?', [cart_id]);

    return { cart_id, dish_id };
  },

  setQuantity: async (user_id, dish_id, qty) => {
    if (qty <= 0) {
      return pool.query(
        'DELETE FROM carts WHERE user_id = ? AND dish_id = ?',
        [user_id, dish_id]
      );
    }
    return pool.query(
      'UPDATE carts SET quantity = ? WHERE user_id = ? AND dish_id = ?',
      [qty, user_id, dish_id]
    );
  },


  increment: (user_id, dish_id, step = 1) =>
    pool.query(
      'UPDATE carts SET quantity = quantity + ? WHERE user_id = ? AND dish_id = ?',
      [step, user_id, dish_id]
    ),

  decrement: async (user_id, dish_id, step = 1) => {
    const [[row]] = await pool.query(
      'SELECT quantity FROM carts WHERE user_id = ? AND dish_id = ?',
      [user_id, dish_id]
    );
    if (!row) return;
    const newQty = row.quantity - step;
    if (newQty <= 0) {
      return pool.query(
        'DELETE FROM carts WHERE user_id = ? AND dish_id = ?',
        [user_id, dish_id]
      );
    }
    return pool.query(
      'UPDATE carts SET quantity = ? WHERE user_id = ? AND dish_id = ?',
      [newQty, user_id, dish_id]
    );
  },

  removeDish: (user_id, dish_id) =>
    pool.query('DELETE FROM carts WHERE user_id = ? AND dish_id = ?', [user_id, dish_id]),

  clearCart: (user_id) =>
    pool.query('DELETE FROM carts WHERE user_id = ?', [user_id]),

  //------------------------------ CHECK-OUT ---------------------------->

  getCartByUser: async (user_id) => {
    const [cartItems] = await pool.query(`
    SELECT c.id as cart_id, c.dish_id, c.quantity, d.price as dish_price
    FROM carts c
    JOIN dishes d ON c.dish_id = d.id
    WHERE c.user_id = ?
  `, [user_id]);
    return cartItems;
  },

  getAddonsByCartId: async (cart_id) => {
    const [addons] = await pool.query(`
    SELECT ca.addon_id, a.price
    FROM cart_item_addons ca
    JOIN addons a ON ca.addon_id = a.id
    WHERE ca.cart_id = ?
  `, [cart_id]);
    return addons;
  },

  clearUserCart: async (user_id) => {
    await pool.query(`DELETE FROM cart_item_addons WHERE cart_id IN (SELECT id FROM carts WHERE user_id = ?)`, [user_id]);
    await pool.query(`DELETE FROM carts WHERE user_id = ?`, [user_id]);
  },

  getCartWithDetails: async (user_id) => {
    const [rows] = await pool.query(`
    SELECT 
      c.id AS cart_id,
      c.dish_id,
      c.quantity,
      d.price AS dish_price,
      d.restaurant_id,
      r.discount AS restaurant_discount
    FROM carts c
    JOIN dishes d ON c.dish_id = d.id
    JOIN restaurants r ON d.restaurant_id = r.id
    WHERE c.user_id = ?
  `, [user_id]);
    return rows;
  }

};

module.exports = Cart;
