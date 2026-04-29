const pool = require('../config/db');
require('dotenv').config();
const BASE_URL = process.env.BASE_URL;
const Order = {

  createOrder: async (orderData) => {
    const {
      user_id,
      restaurant_id,
      total_amount,
      discount,
      delivery_fee,
      final_amount,
      coupon_code,
      address,
      payment_method
    } = orderData;

    const [result] = await pool.query(
      `INSERT INTO orders (
        user_id, restaurant_id, total_amount, discount,
        delivery_fee, final_amount, coupon_code, address, payment_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        restaurant_id,
        total_amount,
        discount,
        delivery_fee,
        final_amount,
        coupon_code,
        address,
        payment_method
      ]
    );

    return result.insertId;
  },


  createOrderItems: async (order_id, items) => {
    const insertedItems = [];

    for (const item of items) {
      const [result] = await pool.query(
        `INSERT INTO order_items (order_id, dish_id, quantity, price)
         VALUES (?, ?, ?, ?)`,
        [order_id, item.dish_id, item.quantity, item.price]
      );

      insertedItems.push({
        order_item_id: result.insertId,
        dish_id: item.dish_id
      });
    }

    return insertedItems;
  },

  createOrderItemAddons: async (order_item_id, addonItems) => {
    for (const addon of addonItems) {
      await pool.query(
        `INSERT INTO order_item_addons (order_item_id, addon_id, quantity)
         VALUES (?, ?, ?)`,
        [order_item_id, addon.addon_id, addon.quantity || 1]
      );
    }
  },

  isOrderExists: async (order_id) => {
    const [rows] = await pool.query(
      `SELECT id FROM orders WHERE id = ?`,
      [order_id]
    );
    return rows.length > 0;
  },

  confirmOrderItems: async (order_id) => {
    const [result] = await pool.query(
      `UPDATE order_items 
     SET order_status = 'Confirmed' 
     WHERE order_id = ? AND order_status = 'Pending'`,
      [order_id]
    );
    return result.affectedRows;
  },

  getOrdersByUserId: async (user_id) => {
    const [orders] = await pool.query(`
    SELECT 
      o.id AS order_id,
      o.restaurant_id,
      o.driver_id,
      o.total_amount,
      o.discount,
      o.delivery_fee,
      o.final_amount,
      o.rating,
      DATE_FORMAT(o.created_at, '%Y-%m-%d') AS order_date,
      TIME(o.created_at) AS order_time,
      r.name AS restaurant_name,
      r.address,
      r.image as restaurant_image
    FROM orders o
    JOIN restaurants r ON o.restaurant_id = r.id
    WHERE o.user_id = ? AND o.deleted_by_user = 0
    ORDER BY o.created_at DESC
  `, [user_id]);

    for (const order of orders) {

      order.restaurant_image_url = order.restaurant_image
        ? `${BASE_URL}/uploads/restaurants/${order.restaurant_image}`
        : null;
      delete order.restaurant_image;

      const [items] = await pool.query(`
      SELECT 
        oi.id AS order_item_id,
        oi.dish_id,
        d.name AS dish_name,
        d.image,
        oi.quantity,
        oi.price,
        oi.order_status
      FROM order_items oi
      JOIN dishes d ON oi.dish_id = d.id
      WHERE oi.order_id = ?
    `, [order.order_id]);

      // For each item, get its addons
      for (const item of items) {
        const [addons] = await pool.query(`
        SELECT 
          oia.addon_id,
          a.name AS addon_name,
          a.price AS addon_price,
          oia.quantity
        FROM order_item_addons oia
        JOIN addons a ON oia.addon_id = a.id
        WHERE oia.order_item_id = ?
      `, [item.order_item_id]);

        item.image_url = `${BASE_URL}/uploads/dishes/${item.image}`;
        delete item.image;

        item.addons = addons;
      }

      order.items = items;
    }

    return orders;
  },

  cancelSingleOrderItem: async (order_item_id, user_id, cancel_reason) => {
    // Verify if order item belongs to the user
    const [rows] = await pool.query(`
    SELECT oi.id
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE oi.id = ? AND o.user_id = ?
  `, [order_item_id, user_id]);

    if (rows.length === 0) {
      return { valid: false };
    }

    // Check current status
    const [statusCheck] = await pool.query(`
    SELECT order_status 
    FROM order_items 
    WHERE id = ?
  `, [order_item_id]);

    const currentStatus = statusCheck[0]?.order_status;

    if (currentStatus === 'Cancelled') {
      return { valid: true, alreadyCancelled: true };
    }

    if (['Delivered', 'On the way'].includes(currentStatus)) {
      return { valid: true, alreadyProcessed: true };
    }

    // Perform cancellation
    await pool.query(`
    UPDATE order_items 
    SET order_status = 'Cancelled', cancel_by = 1, cancel_reason = ?
    WHERE id = ?
  `, [cancel_reason, order_item_id]);

    return { valid: true, alreadyProcessed: false };
  },

  createOrderWithItems: async (orderData, items) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [orderResult] = await connection.query(
        `INSERT INTO orders 
        (user_id, total_amount, discount, delivery_fee, final_amount, coupon_code, address, payment_method, order_status, restaurant_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
        [
          orderData.user_id,
          orderData.total_amount,
          orderData.discount,
          orderData.delivery_fee,
          orderData.final_amount,
          orderData.coupon_code,
          orderData.address,
          orderData.payment_method,
          orderData.restaurant_id
        ]
      );

      const orderId = orderResult.insertId;

      const itemValues = items.map(item => [orderId, item.dish_id, item.quantity, item.price]);
      await connection.query(
        'INSERT INTO order_items (order_id, dish_id, quantity, price) VALUES ?',
        [itemValues]
      );

      await connection.commit();
      return { order_id: orderId };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  getOrdersByUser: async (userId) => {
    const [orders] = await pool.query(
      `SELECT o.*, r.name AS restaurant_name
     FROM orders o
     LEFT JOIN restaurants r ON o.restaurant_id = r.id
     WHERE o.user_id = ?
     ORDER BY o.created_at DESC`, [userId]
    );

    for (let order of orders) {
      const [items] = await pool.query(
        `SELECT oi.*, d.name AS dish_name
       FROM order_items oi
       JOIN dishes d ON oi.dish_id = d.id
       WHERE oi.order_id = ?`, [order.id]
      );
      order.items = items;
    }

    return orders;
  },

  cancelOrder: async (userId, orderId) => {
    const [rows] = await pool.query(
      `SELECT * FROM orders WHERE id = ? AND user_id = ?`,
      [orderId, userId]
    );

    if (rows.length === 0) throw new Error("Order not found");

    const order = rows[0];
    if (['cancelled', 'delivered'].includes(order.order_status)) {
      throw new Error("Order cannot be cancelled");
    }

    await pool.query(
      `UPDATE orders SET order_status = 'cancelled' WHERE id = ?`,
      [orderId]
    );

    return true;
  },

  getAllOrders: async () => {
    const [orders] = await pool.query(`
    SELECT 
      o.id AS order_id,
      o.user_id,
      CONCAT(u.firstName, ' ', u.lastName) AS customer_name,
      o.restaurant_id,
      r.name AS restaurant_name,
      o.total_amount,
      o.discount,
      o.final_amount,
      o.payment_method,
      o.created_at
    FROM orders o
    JOIN users u ON o.user_id = u.id
    JOIN restaurants r ON o.restaurant_id = r.id
    ORDER BY o.created_at DESC
  `);

    for (const order of orders) {
      const [items] = await pool.query(`
      SELECT 
        oi.dish_id,
        d.name AS dish_name,
        oi.quantity,
        oi.price,
        oi.order_status,
        oi.cancel_by,
        oi.cancel_reason
      FROM order_items oi
      JOIN dishes d ON oi.dish_id = d.id
      WHERE oi.order_id = ?
    `, [order.order_id]);

      order.items = items;
    }

    return orders;
  },

  rateOrder: async (user_id, order_id, rating, review) => {
    const [rows] = await pool.query(`
    SELECT id, rating, payment_status
    FROM orders
    WHERE id = ? AND user_id = ?
  `, [order_id, user_id]);

    if (rows.length === 0) {
      throw new Error('Order not found or access denied.');
    }

    const order = rows[0];

    if (order.payment_status !== 'Success') {
      throw new Error('Only successfully paid orders can be rated.');
    }

    if (order.rating !== null) {
      throw new Error('This order has already been rated.');
    }

    await pool.query(`
    UPDATE orders
    SET rating = ?, review = ?
    WHERE id = ?
  `, [rating, review, order_id]);

    return true;
  },

  getOrderDetailsById: async (order_id, user_id) => {
    const [[order]] = await pool.query(`
    SELECT 
      o.id AS order_id,
      o.restaurant_id,
      o.total_amount,
      o.discount,
      o.final_amount,
      o.delivery_fee,
      (o.final_amount + o.delivery_fee) AS grand_total,
      o.payment_method,
      o.payment_status,
      o.address,
      DATE(o.created_at) AS order_date,
      TIME(o.created_at) AS order_time,
      r.name AS restaurant_name,
      r.address AS restaurant_address,
      r.image AS restaurant_image
    FROM orders o
    JOIN restaurants r ON o.restaurant_id = r.id
    WHERE o.id = ? AND o.user_id = ? AND o.deleted_by_user = 0
  `, [order_id, user_id]);

    if (!order) return null;

    // Set restaurant image URL
    order.restaurant_image_url = order.restaurant_image
      ? `${BASE_URL}/uploads/restaurants/${order.restaurant_image}`
      : null;
    delete order.restaurant_image;

    const [items] = await pool.query(`
    SELECT 
      oi.id AS order_item_id,
      oi.dish_id,
      d.name AS dish_name,
      d.image AS dish_image,
      oi.quantity,
      d.price,
      oi.order_status
    FROM order_items oi
    JOIN dishes d ON oi.dish_id = d.id
    WHERE oi.order_id = ? 
  `, [order_id]);

    if (items.length === 0) {
      return {
        ...order,
        items: [],
        message: "No delivered items found in this order"
      };
    }

    for (const item of items) {
      // Dish image URL
      item.dish_image_url = item.dish_image
        ? `${BASE_URL}/uploads/dishes/${item.dish_image}`
        : null;
      delete item.dish_image;

      // Fetch addons for each order item
      const [addons] = await pool.query(`
      SELECT 
        oia.addon_id,
        a.name AS addon_name,
        a.price AS addon_price,
        oia.quantity
      FROM order_item_addons oia
      JOIN addons a ON oia.addon_id = a.id
      WHERE oia.order_item_id = ?
    `, [item.order_item_id]);

      item.addons = addons;
    }

    order.items = items;

    return order;
  },

  getOrderDetails: async (orderId) => {
    const [rows] = await pool.query(
      `
    SELECT 
      o.id as orderId, 
      o.driver_status as status,
      o.address as delivery_address,
      o.created_at,

      u.firstName as customerName,
      u.phone as customerPhone,

      a.latitude as customerLat,
      a.longitude as customerLng,
      a.address_line as customerAddressLine,
      a.city as customerCity,
      a.state as customerState,
      a.pincode as customerPincode,

      r.name as restaurantName,
      r.image as restaurantImage,
      r.latitude as restaurantLat,
      r.longitude as restaurantLng,

      d.id as driverId,
      d.userId as driver_UserId,
      d.latitude as driverLat,
      d.longitude as driverLng,
      du.firstName as driverName,
      du.phone as driverPhone,
      du.profile_Image as driverImage
    FROM orders o
    JOIN users u ON o.user_id = u.id
    JOIN addresses a ON a.user_id = u.id
    JOIN restaurants r ON o.restaurant_id = r.id
    LEFT JOIN drivers d ON o.driver_id = d.id
    LEFT JOIN users du ON d.userId = du.id
    WHERE o.id = ?
    `,
      [orderId]
    );

    return rows.length ? rows[0] : null;
  },

  getOrderItems: async (orderId) => {
    const [rows] = await pool.query(
      `
    SELECT 
      oi.id,
      d.name as dishName,
      d.price,
      oi.quantity,
      d.image as dishImage
    FROM order_items oi
    JOIN dishes d ON oi.dish_id = d.id
    WHERE oi.order_id = ?
    `,
      [orderId]
    );

    return rows;
  },



  updateStatus: async (orderItemId, status) => {
    // 1. Update the order status of a single item
    await pool.query(
      `UPDATE order_items SET order_status = ? WHERE id = ?`,
      [status, orderItemId]
    );

    // 2. If the new status is 'Delivered', check the whole order
    if (status === 'Delivered') {
      // Get the order_id from the item
      const [[{ order_id }]] = await pool.query(
        `SELECT order_id FROM order_items WHERE id = ?`,
        [orderItemId]
      );

      // Check if all items in the order are now Delivered
      const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM order_items WHERE order_id = ?`,
        [order_id]
      );
      const [[{ delivered }]] = await pool.query(
        `SELECT COUNT(*) AS delivered FROM order_items WHERE order_id = ? AND order_status = 'Delivered'`,
        [order_id]
      );

      if (total === delivered) {
        // All items delivered -> update payment_status
        await pool.query(
          `UPDATE orders SET payment_status = 'Success' WHERE id = ?`,
          [order_id]
        );
      }
    }
  },

  getOrderByIdAndUser: async (order_id, user_id) => {
    const [rows] = await pool.query(
      `SELECT * FROM orders WHERE id = ? AND user_id = ?`, [order_id, user_id]
    );
    return rows[0];
  },

  checkIfAllItemsDelivered: async (order_id) => {
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS not_delivered 
     FROM order_items 
     WHERE order_id = ? AND order_status NOT IN ('Delivered', 'Cancelled', 'Pending')`,
      [order_id]
    );
    return rows[0].not_delivered === 0;
  },

  checkIfAlreadyDeleted: async (order_id) => {
    const [rows] = await pool.query(
      `SELECT deleted_by_user FROM orders WHERE id = ?`, [order_id]
    );
    return rows[0]?.deleted_by_user === 1;
  },

  softDelete: async (order_id) => {
    await pool.query(
      `UPDATE orders SET deleted_by_user = 1 WHERE id = ?`, [order_id]
    );
  },

  getPaymentHistory: async (user_id) => {
    const [rows] = await pool.query(`
      SELECT 
        o.id AS order_id,
        o.final_amount,
        o.payment_method,
        o.payment_status,
        DATE(o.created_at) AS order_date,
        TIME(o.created_at) AS order_time,
        r.name AS restaurant_name,
        r.image AS restaurant_image
      FROM orders o
      JOIN restaurants r ON o.restaurant_id = r.id
      WHERE o.user_id = ? AND o.deleted_by_user != 1
      ORDER BY o.created_at DESC
    `, [user_id]);

    return rows.map(row => ({
      order_id: row.order_id,
      amount_paid: parseFloat(row.final_amount),
      payment_method: row.payment_method,
      payment_status: row.payment_status || 'Success',
      order_date: row.order_date.toISOString().split("T")[0],
      order_time: row.order_time,
      restaurant_name: row.restaurant_name,
      restaurant_image_url: row.restaurant_image
        ? `${BASE_URL}/uploads/restaurants/${row.restaurant_image}`
        : null
    }));
  },


  getOrderInvoiceData: async (order_id, user_id) => {
    const [[order]] = await pool.query(`
    SELECT 
      o.id AS order_id,
      DATE(o.created_at) AS order_date,
      TIME(o.created_at) AS order_time,
      o.payment_method,
      o.payment_status,
      o.total_amount,
      o.discount,
      o.final_amount,
      o.delivery_fee,
      o.address,
      r.name AS restaurant_name,
      r.address AS restaurant_address,
      r.phone
    FROM orders o
    JOIN restaurants r ON o.restaurant_id = r.id
    WHERE o.id = ? AND o.user_id = ?
  `, [order_id, user_id]);

    if (!order) return null;

    // Check if all items are Delivered
    const [[{ undelivered }]] = await pool.query(`
    SELECT COUNT(*) AS undelivered 
    FROM order_items 
    WHERE order_id = ? AND order_status != 'Delivered'
  `, [order_id]);

    if (undelivered > 0) {
      return { notDelivered: true };
    }

    // Fetch ordered items
    const [items] = await pool.query(`
    SELECT 
      oi.id AS order_item_id,
      oi.dish_id,
      d.name AS dish_name,
      oi.quantity,
      oi.price
    FROM order_items oi
    JOIN dishes d ON oi.dish_id = d.id
    WHERE oi.order_id = ?
  `, [order_id]);

    for (const item of items) {
      const [addons] = await pool.query(`
      SELECT 
        oia.addon_id,
        a.name AS addon_name,
        oia.quantity,
        a.price AS addon_price
      FROM order_item_addons oia
      JOIN addons a ON oia.addon_id = a.id
      WHERE oia.order_item_id = ?
    `, [item.order_item_id]);

      item.addons = addons;
    }

    order.items = items;
    return order;
  },

  getUserRatings: async (user_id) => {
    const [rows] = await pool.query(
      `SELECT 
      o.id AS order_id,
      o.rating,
      o.review,
      o.created_at,
      r.name AS restaurant_name,
      u.profile_image AS user_image
    FROM orders o
    JOIN restaurants r ON o.restaurant_id = r.id
    JOIN users u ON o.user_id = u.id
    WHERE o.user_id = ? AND o.payment_status = 'success' AND o.rating IS NOT NULL
    ORDER BY o.created_at DESC`,
      [user_id]
    );
    return rows;
  },

  deleteOrderById: async (id) => {
    const [rows] = await pool.query(
      `DELETE FROM orders where id = ?`,
      [id]
    );
    return rows;
  },

  updateOrderStatus: async (orderId, status, cancel_reason) => {
    const [orderRows] = await pool.query(
      `SELECT id FROM orders WHERE id = ?`,
      [orderId]
    );

    if (orderRows.length === 0) return null;

    const [itemRows] = await pool.query(
      `SELECT order_status 
     FROM order_items 
     WHERE order_id = ?`,
      [orderId]
    );

    if (itemRows.length === 0) return null;

    const currentStatus = itemRows[0].order_status;

    if (currentStatus === "Delivered") {
      return { blocked: true };
    }

    let cancelBy = null;
    if (status === "Cancelled") {
      cancelBy = 3;
    }

    await pool.query(
      `UPDATE order_items 
     SET order_status = ?, cancel_reason = ?, cancel_by = ? 
     WHERE order_id = ?`,
      [status, cancel_reason || null, cancelBy, orderId]
    );

    if (status === "Refund") {
      await pool.query(
        `UPDATE orders 
       SET payment_status = 'Refunded' 
       WHERE id = ?`,
        [orderId]
      );
    }

    const [updated] = await pool.query(
      `SELECT 
       o.id AS order_id,
       o.user_id,
       o.restaurant_id,
       o.payment_method,
       o.payment_status,
       oi.order_status,
       oi.cancel_reason,
       oi.cancel_by
     FROM orders o
     JOIN order_items oi ON o.id = oi.order_id
     WHERE o.id = ?`,
      [orderId]
    );

    return updated[0];
  },


  getPaymentsAndEarnings: async ({ startDate, endDate, restaurantId, searchOrderId }) => {
    let whereClauses = [];
    let values = [];

    if (startDate && endDate) {
      whereClauses.push("o.created_at BETWEEN ? AND ?");
      values.push(startDate + " 00:00:00", endDate + " 23:59:59");
    }

    if (restaurantId) {
      whereClauses.push("o.restaurant_id = ?");
      values.push(restaurantId);
    }

    if (searchOrderId) {
      whereClauses.push("o.id LIKE ?");
      values.push(`%${searchOrderId}%`);
    }

    const where = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

    const [metricsRows] = await pool.query(`
    SELECT
      SUM(o.final_amount) AS total_earnings,
      SUM(o.final_amount * 0.10) AS total_commission
    FROM orders o
    ${where}`,
      values);

    const [orders] = await pool.query(`
    SELECT 
      o.id AS order_id,
      r.name AS restaurant_name,
      CONCAT(u.firstName, ' ', u.lastName) AS customer_name,
      DATE(o.created_at) AS date,
      o.final_amount AS amount,
      (o.final_amount * 0.10) AS commission,
      CASE 
        WHEN o.payment_status = 'Success' THEN 'Paid'
        ELSE 'Unpaid'
      END AS status
    FROM orders o
    JOIN users u ON o.user_id = u.id
    JOIN restaurants r ON o.restaurant_id = r.id
    ${where}
    ORDER BY o.created_at DESC`,
      values);

    return {
      metrics: metricsRows[0],
      orders
    };
  },

  getAnalytics: async (startDate, endDate) => {
    const [orders] = await pool.query(
      `SELECT 
          DATE_FORMAT(created_at, '%b') as month,
          COUNT(*) as total_orders,
          SUM(final_amount) as total_revenue
       FROM orders
       WHERE created_at BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY MIN(created_at) ASC`,
      [startDate, endDate]
    );

    return orders;
  },

  getReports: async (startDate, endDate) => {
    const [revenueOverTime] = await pool.query(
      `SELECT 
          DATE(created_at) as date,
          SUM(final_amount) as revenue
       FROM orders
       WHERE created_at BETWEEN ? AND ? AND payment_status = 'Success'
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [startDate, endDate]
    );

    const [topRestaurants] = await pool.query(
      `SELECT 
          r.id,
          r.name,
          SUM(o.final_amount) as revenue
       FROM orders o
       JOIN restaurants r ON o.restaurant_id = r.id
       WHERE o.created_at BETWEEN ? AND ? AND o.payment_status = 'Success'
       GROUP BY r.id, r.name
       ORDER BY revenue DESC
       LIMIT 10`,
      [startDate, endDate]
    );

    return { revenueOverTime, topRestaurants };
  },

  getOrdersByRestaurant: async (restaurantId, status) => {
    let query = `
      SELECT o.id, o.user_id, o.restaurant_id, o.driver_id, o.driver_status,
             o.total_amount, o.discount, o.delivery_fee, o.driver_earning, 
             o.final_amount, o.coupon_code, o.address, 
             o.payment_method, o.payment_status, 
             o.created_at, o.rating, o.review,
             u.firstName, u.lastName, u.phone
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN restaurants r ON o.restaurant_id = r.id
      WHERE r.owner_user_id = ? 
    `;
    const params = [restaurantId];

    if (status) {
      query += " AND o.payment_status = ?";
      params.push(status);
    }

    query += " ORDER BY o.created_at DESC";

    const [rows] = await pool.query(query, params);
    return rows;
  },

  getOrderById: async (orderId, restaurantId) => {
    const [rows] = await pool.query(
      `
      SELECT o.*, u.firstName, u.lastName, u.phone
      FROM orders o
      JOIN users u ON o.user_id = u.id
      WHERE o.id = ? AND o.restaurant_id = ?
      `,
      [orderId, restaurantId]
    );
    return rows[0];
  },

  getRestaurantOrderHistory: async (restaurantId) => {
    const [rows] = await pool.query(
      `
    SELECT 
      o.id AS order_id,
      CONCAT('ORDER', o.id, 'B', o.user_id) AS order_number,
      o.created_at,
      o.final_amount,
      oi.order_status
    FROM orders o
    JOIN order_items oi ON o.id = oi.order_id
    WHERE o.restaurant_id = ?
      AND oi.order_status IN ('Cancelled', 'Delivered', 'Refund')
    GROUP BY o.id
    ORDER BY o.created_at DESC
    `,
      [restaurantId]
    );
    return rows;
  },

  getEarningsByOwner: async (id) => {
    const [rows] = await pool.query(
      `SELECT DISTINCT
       o.id AS order_id,
       CONCAT(u.firstName, ' ', u.lastName) AS customer_name,
       o.payment_method,
       o.final_amount
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN restaurants r ON r.id = o.restaurant_id
      JOIN users u ON u.id = o.user_id
      WHERE r.owner_user_id = ?
        AND oi.order_status = 'Delivered'
        AND o.final_amount > 0
      ORDER BY o.created_at DESC;`,
      [id]
    );

    return rows;
  },

  getOrderByIdAndOwner: async (orderId, ownerId) => {
    const [rows] = await pool.query(
      `SELECT o.*, u.firstName, u.lastName, u.phone
     FROM orders o
     JOIN users u ON u.id = o.user_id
     JOIN restaurants r ON r.id = o.restaurant_id
     WHERE o.id = ? AND r.owner_user_id = ?`,
      [orderId, ownerId]
    );
    return rows;
  },

  getRestOrderItems: async (orderId) => {
    const [rows] = await pool.query(
      `SELECT 
       oi.id, 
       oi.dish_id, 
       d.name AS dish_name, 
       d.image, 
       oi.quantity, 
       oi.price, 
       oi.order_status
     FROM order_items oi
     LEFT JOIN dishes d ON d.id = oi.dish_id
     WHERE oi.order_id = ?`,
      [orderId]
    );
    return rows;
  },

  getOverallStatus: async (orderId) => {
    const [[row]] = await pool.query(
      `SELECT
       CASE
         WHEN SUM(CASE WHEN oi.order_status = 'Delivered' THEN 1 ELSE 0 END) = COUNT(*) THEN 'Delivered'
         WHEN SUM(CASE WHEN oi.order_status IN ('On the way', 'Pick up') THEN 1 ELSE 0 END) > 0 THEN 'On the way'
         WHEN SUM(CASE WHEN oi.order_status IN ('Preparing', 'Pending', 'Confirmed') THEN 1 ELSE 0 END) > 0 THEN 'Preparing'
         WHEN SUM(CASE WHEN oi.order_status = 'Cancelled' THEN 1 ELSE 0 END) = COUNT(*) THEN 'Cancelled'
         ELSE 'Pending'
       END AS overall_status
     FROM order_items oi
     WHERE oi.order_id = ?`,
      [orderId]
    );
    return row;
  }

};

module.exports = Order;
