const pool = require('../config/db');
const Order = require('../models/order.model');
const Restaurant = require('../models/restaurant.model');
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const BASE_URL = process.env.BASE_URL;
const fullUrl = `${BASE_URL}/uploads/customers/`

exports.placeOrder = async (req, res) => {
  try {
    const user_id = req.user.id;
    const {
      restaurant_id,
      items,
      payment_method = 'COD',
      address = '',
      coupon_code = null
    } = req.body;


    if (!restaurant_id || !Array.isArray(items) || !items.length) {
      return res.status(400).json({
        success: false,
        message: 'restaurant_id & at least one item are required'
      });
    }


    let total_amount = 0;
    items.forEach(i => (total_amount += i.price * i.quantity));


    let discount = 0;
    if (coupon_code) {
      const [rows] = await pool.query(
        `SELECT * FROM coupons
         WHERE code = ? AND is_active = 1 AND expiry_date > NOW()`,
        [coupon_code.toUpperCase()]
      );
      if (rows.length) {
        const c = rows[0];
        if (total_amount >= c.min_order_value) {
          discount =
            c.discount_type === 'flat'
              ? c.discount_value
              : Math.min((total_amount * c.discount_value) / 100, c.max_discount || Infinity);
          discount = Math.round(discount);
        }
      }
    }


    const delivery_fee = total_amount >= 499 ? 0 : 30;


    const final_amount = total_amount - discount + delivery_fee;


    const order_id = await Order.create({
      user_id,
      restaurant_id,
      total_amount,
      discount,
      delivery_fee,
      final_amount,
      coupon_code,
      address,
      payment_method
    });


    for (const it of items) {
      await Order.addItem({
        order_id,
        product_id: it.product_id,
        quantity: it.quantity,
        price: it.price
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: {
        order_id,
        total_amount,
        discount,
        delivery_fee,
        final_amount
      }
    });
  } catch (err) {
    console.error('Place Order Error:', err);
    return res
      .status(500)
      .json({ success: false, message: 'Internal server error', error: err.message });
  }
};

exports.confirmOrderByRestaurant = async (req, res) => {

  const { order_id } = req.body;

  if (!order_id) {
    return res.status(400).json({
      success: false,
      message: 'Order ID is required'
    });
  }

  try {
    const validOrder = await Order.isOrderExists(order_id);

    if (!validOrder) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const updatedCount = await Order.confirmOrderItems(order_id);

    if (updatedCount === 0) {
      return res.status(400).json({
        success: false,
        message: 'No pending items to confirm'
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Order confirmed successfully',
      order_id
    });

  } catch (error) {
    console.error('Error confirming order:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

exports.getMyOrders = async (req, res) => {
  const user_id = req.user.id;

  try {
    const orders = await Order.getOrdersByUserId(user_id);

    return res.status(200).json({
      success: true,
      message: 'Order fetched successfully',
      orders
    });

  } catch (error) {
    console.error('Error fetching user orders:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

exports.confirmOrder = async (req, res) => {
  try {
    const user_id = req.user.id;
    const {
      restaurant_id,
      total_amount,
      discount,
      delivery_fee,
      final_amount,
      coupon_code,
      address,
      payment_method,
      items
    } = req.body;

    if (!restaurant_id || !address || !payment_method || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: restaurant, address, payment method or items.'
      });
    }

    const result = await Order.createOrderWithItems(
      {
        user_id,
        restaurant_id,
        total_amount,
        discount,
        delivery_fee,
        final_amount,
        coupon_code,
        address,
        payment_method
      },
      items
    );

    return res.status(201).json({
      success: true,
      message: 'Order confirmed successfully',
      order_id: result.order_id
    });

  } catch (err) {
    console.error('Error confirming order:', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
};

exports.cancelOrderItem = async (req, res) => {
  const user_id = req.user.id;
  const { order_item_id, cancel_reason } = req.body;

  if (!order_item_id) {
    return res.status(400).json({
      success: false,
      message: 'order_item_id is required'
    });
  }

  if (!cancel_reason || cancel_reason.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Cancel reason is required'
    });
  }

  try {
    const result = await Order.cancelSingleOrderItem(order_item_id, user_id, cancel_reason.trim());

    if (!result.valid) {
      return res.status(404).json({
        success: false,
        message: 'Order item not found or not authorized'
      });
    }

    if (result.alreadyCancelled) {
      return res.status(400).json({
        success: false,
        message: 'This item is already cancelled'
      });
    }

    if (result.alreadyProcessed) {
      return res.status(400).json({
        success: false,
        message: 'Item cannot be cancelled at this stage'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Order item cancelled successfully',
      order_item_id
    });

  } catch (error) {
    console.error('Cancel Order Item Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    const allOrders = await Order.getAllOrders();
    if (!allOrders || allOrders.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Orders not found'
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Order fetched successfully',
      Orders: allOrders
    });

  } catch (error) {
    console.error('fetching all orders', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.trackOrder = async (req, res) => {
  try {
    const { orderId } = req.body;

    // Get order details
    const order = await Order.getOrderDetails(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }

    // Get order items
    const items = await Order.getOrderItems(orderId);

    // Format response
    const orderResponse = {
      orderId: order.orderId,
      status: order.status,
      delivery_address: order.delivery_address,
      created_at: order.created_at.toISOString().split("T")[0],

      customer: {
        name: order.customerName,
        phone: order.customerPhone,
        address: `${order.customerAddressLine}, ${order.customerCity}, ${order.customerState}, ${order.customerPincode}`,
        latitude: order.customerLat,
        longitude: order.customerLng,
      },

      restaurant: {
        name: order.restaurantName,
        image: order.restaurantImage
          ? `${BASE_URL}/uploads/restaurants/${order.restaurantImage}`
          : null,
        latitude: order.restaurantLat,
        longitude: order.restaurantLng,
      },

      driver: order.driverId
        ? {
          id: order.driverId,
          userId: order.driver_UserId,
          name: order.driverName,
          phone: order.driverPhone,
          latitude: order.driverLat,
          longitude: order.driverLng,
          image: order.driverImage
            ? `${BASE_URL}/uploads/drivers/${order.driverImage}`
            : null,
        }
        : null,

      items: items.map((item) => ({
        id: item.id,
        dishName: item.dishName,
        price: item.price,
        quantity: item.quantity,
        image: item.dishImage
          ? `${BASE_URL}/uploads/dishes/${item.dishImage}`
          : null,
      })),
    };

    return res.json({
      success: true,
      message: "Tracking orders fetched",
      order: orderResponse
    });

  } catch (error) {
    console.error("Error in trackOrder:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
};


exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const allowedStatuses = ['Pending', 'Preparing', 'Delivered', 'Cancelled', 'Confirmed', 'On the way'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status'
      });
    }

    // Check if order item exists
    const [[orderItem]] = await pool.query(
      `SELECT * FROM order_items WHERE id = ?`,
      [orderId]
    );

    if (!orderItem) {
      return res.status(404).json({
        success: false,
        message: 'Order item not found'
      });
    }

    await Order.updateStatus(orderId, status);

    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully'
    });

  } catch (err) {
    console.error('Error updating order status:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
};

exports.rateOrderItem = async (req, res) => {
  try {
    const user_id = req.user.id;
    const { order_id, rating, review = null } = req.body;

    if (!order_id || !rating) {
      return res.status(400).json({
        success: false,
        message: 'order_id and rating are required'
      });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }

    await Order.rateOrder(user_id, order_id, rating, review);
    return res.json({
      success: true,
      message: 'Order rated successfully'
    });

  } catch (err) {
    console.error('Rate order error:', err.message);
    return res.status(400).json({
      success: false,
      message: err.message || 'Something went wrong'
    });
  }
};

exports.getOrderDetails = async (req, res) => {
  const { order_id } = req.body;
  const user_id = req.user.id;

  try {
    const order = await Order.getOrderDetailsById(order_id, user_id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or access denied',
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Order details fetched successfully',
      order,
    });
  } catch (error) {
    console.error('Error fetching order details:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

exports.softDeleteOrder = async (req, res) => {
  const user_id = req.user.id;
  const { order_id } = req.body;

  try {
    // Check if the order belongs to user and is delivered
    const order = await Order.getOrderByIdAndUser(order_id, user_id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }

    const isAllDelivered = await Order.checkIfAllItemsDelivered(order_id);
    if (!isAllDelivered) {
      return res.status(400).json({
        success: false,
        message: "Only delivered and cancelled orders can be deleted"
      });
    }

    const alreadyDeleted = await Order.checkIfAlreadyDeleted(order_id);
    if (alreadyDeleted) {
      return res.status(400).json({
        success: false,
        message: "Order already deleted"
      });
    }

    await Order.softDelete(order_id);
    return res.json({
      success: true,
      message: "Order deleted successfully"
    });

  } catch (error) {
    console.error("Error soft deleting order:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

exports.getPaymentHistory = async (req, res) => {
  const user_id = req.user.id;

  try {
    const history = await Order.getPaymentHistory(user_id);

    return res.status(200).json({
      success: true,
      message: 'Payment history fetched successfully',
      history
    });

  } catch (error) {
    console.error('Error fetching payment history:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

exports.downloadInvoice = async (req, res) => {
  const user_id = req.user.id;
  const { order_id } = req.body;

  try {
    const order = await Order.getOrderInvoiceData(order_id, user_id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.notDelivered) {
      return res.status(400).json({ success: false, message: 'Invoice available only after delivery' });
    }

    // Generate file name and path
    const timestamp = Date.now();
    const fileName = `invoice_order_${order_id}_${timestamp}.pdf`;
    const filePath = path.join(__dirname, '../invoices', fileName);

    const doc = new PDFDocument();
    const writeStream = fs.createWriteStream(filePath);
    doc.pipe(writeStream);

    // Add invoice content
    doc.fontSize(22).text('FOOD PORTER', { align: 'center' }).moveDown();
    doc.fontSize(18).text('BILL INVOICE', { align: 'center' }).moveDown();
    doc.fontSize(12).text(`Order ID: ${order.order_id}`);
    doc.text(`Order Date: ${order.order_date}`);
    doc.text(`Order Time: ${order.order_time}`);
    doc.text(`Payment Mode: ${order.payment_method}`);
    doc.text(`Payment Status: ${order.payment_status}`);
    doc.text(`Address: ${order.address}`);
    doc.moveDown();

    // Restaurant Details
    doc.fontSize(14).text('Restaurant Details');
    doc.fontSize(12).text(`Name: ${order.restaurant_name}`);
    doc.text(`Address: ${order.restaurant_address}`);
    doc.text(`Phone: ${order.phone}`);
    doc.moveDown();


    doc.fontSize(12).text('Items:');
    order.items.forEach((item, index) => {
      doc.text(`${index + 1}. ${item.dish_name} x ${item.quantity} = Rs. ${item.price}`);
      if (item.addons?.length) {
        item.addons.forEach(addon => {
          doc.text(`    └ Addon: ${addon.addon_name} x ${addon.quantity} = Rs. ${addon.addon_price}`);
        });
      }
    });

    doc.moveDown().fontSize(12).text(`Total Amount = Rs. ${order.total_amount}`);
    doc.text(`Discount = Rs. ${order.discount}`);
    doc.text(`Final Amount = Rs. ${order.final_amount}`);
    doc.text(`Delivery Fee = Rs. ${order.delivery_fee}`);
    doc.text(`Grant Total = Rs. ${parseFloat(order.final_amount) + parseFloat(order.delivery_fee)}`)
    doc.end();

    // Wait for file to finish writing before responding
    writeStream.on('finish', () => {
      const invoice_url = `${process.env.BASE_URL}/invoices/${fileName}`;
      return res.status(200).json({
        success: true,
        message: 'Invoice generated successfully',
        invoice_url
      });
    });

    writeStream.on('error', (err) => {
      console.error('PDF write error:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to write PDF'
      });
    });

  } catch (error) {
    console.error('Download invoice error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

exports.getUserReviews = async (req, res) => {
  try {
    const user_id = req.user.id;

    const reviews = await Order.getUserRatings(user_id);

    if (!reviews.length) {
      return res.status(404).json({
        success: false,
        message: 'No reviews found.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Reviews fetched successfully.',
      data: reviews.map(r => ({
        order_id: r.order_id,
        rating: r.rating,
        review: r.review,
        restaurant_name: r.restaurant_name,
        date: r.created_at,
        user_image: fullUrl + r.user_image
      }))
    });

  } catch (err) {
    console.error('Error fetching user reviews:', err.message);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
};


exports.deleteOrderByAdmin = async (req, res) => {
  try {
    const id = req.params.id;
    const order = await Order.deleteOrderById(id);

    if (!order || order.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Order deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting order', error);
    return res.status(500).json({
      success: false,
      message: 'Error deleting order',
      Error: error.message
    });
  }
};

exports.updateOrderStatusByAdmin = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status, cancel_reason } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: "Status is required"
      });
    }

    const updatedOrder = await Order.updateOrderStatus(orderId, status, cancel_reason);

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }

    if (updatedOrder.blocked) {
      return res.status(400).json({
        success: false,
        message: "Order is already Delivered. Status cannot be changed."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: updatedOrder
    });

  } catch (error) {
    console.error("Error updating order status:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};


exports.getPaymentsAndEarningByAdmin = async (req, res) => {
  try {
    const { startDate, endDate, restaurantId, searchOrderId } = req.body;

    const data = await Order.getPaymentsAndEarnings({
      startDate,
      endDate,
      restaurantId,
      searchOrderId
    });

    return res.status(200).json({
      success: true,
      message: "Payments & earnings fetched successfully",
      data
    });

  } catch (error) {
    console.error("Error fetching payments & earnings:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};


exports.getReports = async (req, res) => {
  try {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "startDate and endDate are required"
      });
    }

    const data = await Order.getReports(startDate, endDate);

    return res.status(200).json({
      success: true,
      message: "Reports fetched successfully",
      data
    });
  } catch (error) {
    console.error("Error fetching reports:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching reports"
    });
  }
};


exports.getAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "startDate and endDate are required"
      });
    }

    const data = await Order.getAnalytics(startDate, endDate);

    return res.status(200).json({
      success: true,
      message: "Analytics fetched successfully",
      data
    });

  } catch (error) {
    console.error("Error fetching analytics:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching analytics",
      Error: error.message
    });
  }
};

exports.getRestaurantOrders = async (req, res) => {
  try {
    const restaurantId = req.user.id;
    const { status } = req.query;

    const orders = await Order.getOrdersByRestaurant(restaurantId, status);

    if (!orders.length) {
      return res.status(404).json({
        success: false,
        message: "No orders found for this restaurant"
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Orders fetched successfully',
      count: orders.length,
      data: orders
    });

  } catch (error) {
    console.error("Error fetching restaurant orders:", error);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

exports.getRestaurantOrderDetails = async (req, res) => {
  try {
    const ownerId = req.user?.id;
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({ success: false, message: 'Order ID is required' });
    }

    const orderRows = await Order.getOrderByIdAndOwner(orderId, ownerId);

    if (!orderRows || orderRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orderRows[0];

    const items = await Order.getRestOrderItems(orderId);

    const overall = await Order.getOverallStatus(orderId);

    return res.status(200).json({
      success: true,
      message: 'Order details fetched successfully',
      data: {
        ...order,
        overall_status: overall?.overall_status || 'Pending',
        items: items || []
      }
    });

  } catch (e) {
    console.error('Error fetching order details:', e.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch order detail'
    });
  }
};

exports.listOrders = async (req, res) => {
  try {
    const ownerUserId = req.user?.id;
    if (!ownerUserId) {
      return res.status(400).json({
        success: false,
        message: "Owner ID is missing"
      });
    }

    const [restaurantRows] = await pool.query(
      `SELECT id FROM restaurants WHERE owner_user_id = ?`,
      [ownerUserId]
    );

    if (!restaurantRows.length) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
    }

    const restaurantId = restaurantRows[0].id;

    const [orders] = await pool.query(
      `SELECT 
          o.id AS order_id,
          u.id as customerId,
          CONCAT(u.firstName, ' ', u.lastName) AS customer_name,
          CONCAT(u.countryCode, '-', u.phone) AS customer_phone,
          (
            SELECT CONCAT(street, ', ', landmark, ', ', city, ', ', state, ' - ', pincode)
            FROM addresses 
            WHERE user_id = u.id 
            ORDER BY id DESC, id DESC 
            LIMIT 1
          ) AS delivery_address,
          o.payment_method,
          o.final_amount AS total_amount,
          DATE_FORMAT(o.created_at, '%Y-%m-%d %H:%i:%s') AS ordered_at
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.restaurant_id = ?
         AND EXISTS (
            SELECT 1
            FROM order_items oi
            WHERE oi.order_id = o.id
              AND oi.order_status NOT IN ('Delivered', 'Cancelled')
         )
       ORDER BY o.created_at DESC`,
      [restaurantId]
    );

    if (!orders.length) {
      return res.status(200).json({
        success: true,
        message: "No orders found",
        Total: 0,
        data: []
      });
    }

    const orderIds = orders.map(o => o.order_id);
    const [orderItems] = await pool.query(
      `SELECT 
          oi.order_id,
          oi.id AS item_id,
          d.name AS item_name,
          oi.quantity,
          oi.price,
          oi.order_status
       FROM order_items oi
       JOIN dishes d ON d.id = oi.dish_id
       WHERE oi.order_id IN (?)`,
      [orderIds]
    );

    const itemsMap = {};
    orderItems.forEach(item => {
      if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
      itemsMap[item.order_id].push({
        item_id: item.item_id,
        item_name: item.item_name,
        quantity: item.quantity,
        price: item.price,
        status: item.order_status
      });
    });

    const formattedOrders = orders.map(order => ({
      ...order,
      order_items: itemsMap[order.order_id] || []
    }));

    return res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      Total: formattedOrders.length,
      data: formattedOrders
    });

  } catch (err) {
    console.error("Error fetching restaurant orders:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders"
    });
  }
};


exports.cancelItem = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.id;
    const { reason, orderId, itemId } = req.body;

    if (!orderId || !itemId) {
      return res.status(400).json({
        success: false,
        message: 'Missing orderId or itemId'
      });
    }

    await conn.beginTransaction();

    const [[itemExists]] = await conn.query(
      `
      SELECT 1
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN restaurants r ON r.id = o.restaurant_id
      WHERE oi.id = ? 
        AND oi.order_id = ? 
        AND r.owner_user_id = ?
      LIMIT 1
      `,
      [itemId, orderId, userId]
    );

    if (!itemExists) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        message: 'Item not found or does not belong to your restaurant'
      });
    }

    await conn.query(
      `
      UPDATE order_items 
      SET order_status = 'Cancelled', 
          cancel_by = 2, 
          cancel_reason = ? 
      WHERE id = ?
      `,
      [reason || 'Cancelled by restaurant', itemId]
    );

    await conn.commit();

    return res.status(200).json({
      success: true,
      message: 'Item cancelled successfully'
    });

  } catch (error) {
    console.error('Error cancelling item:', error);
    await conn.rollback();
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel item'
    });
  } finally {
    conn.release();
  }
};


exports.getOrderHistory = async (req, res) => {
  try {
    const { restaurant_id } = req.body;

    if (!restaurant_id) {
      return res.status(400).json({
        success: false,
        message: 'restaurant_id is required'
      });
    }

    const history = await Order.getRestaurantOrderHistory(restaurant_id);

    if (!history) {
      return res.status(404).json({
        success: false,
        message: 'Orders history not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Order history fetched',
      data: history
    });

  } catch (error) {
    console.error('Error in getOrderHistory:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};


exports.getRestaurantEarnings = async (req, res) => {
  try {
    const ownerId = req.user.id;
    if (!ownerId) {
      return res.status(400).json({
        success: false,
        message: 'Owner ID is missing'
      });

    } const earnings = await Order.getEarningsByOwner(ownerId);

    const balance = await Restaurant.getAvailableBalance(ownerId);
    return res.status(200).json({
      success: true,
      message: 'Earnings fetched successfully',
      data: {
        earnings: earnings.map(row => ({
          order_id: row.order_id,
          customer_name: row.customer_name,
          payment_method: row.payment_method,
          price: parseFloat(row.final_amount)
        })),
        total_balance: balance
      }
    });
  } catch (err) {
    console.error('Error fetching earnings:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch earnings'
    });
  }
};


exports.updateOrderStatusByRestaurant = async (req, res) => {
  try {
    const { status, orderId } = req.body;
    const ownerUserId = req.user.id;

    const validStatuses = ["Pending", "Preparing"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status"
      });
    }

    const [restaurant] = await pool.query(
      `SELECT id FROM restaurants WHERE owner_user_id = ? LIMIT 1`,
      [ownerUserId]
    );

    if (!restaurant.length) {
      return res.status(403).json({
        success: false,
        message: "Not authorized"
      });
    }

    const restaurantId = restaurant[0].id;

    const [order] = await pool.query(
      `SELECT 
        o.id, 
        oi.order_status
       FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       WHERE o.id = ? AND o.restaurant_id = ?
       LIMIT 1;`,
      [orderId, restaurantId]
    );

    if (!order.length) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }

    if (order[0].order_status === "Cancelled" && order[0].order_status === "Delivered") {
      return res.status(400).json({
        success: false,
        message: `Cannot update status of a ${order[0].order_status} order`
      });
    }

    await pool.query(
      `UPDATE order_items oi
       JOIN orders o ON oi.order_id = o.id
       SET oi.order_status = ?, 
           o.created_at = NOW()
       WHERE oi.order_id = ? AND o.restaurant_id = ?;`,
      [status, orderId, restaurantId]
    );

    return res.status(200).json({
      success: true,
      message: `Order status updated to ${status}`,
      data: { orderId, status }
    });

  } catch (error) {
    console.error("Update Order Status Error:", error);
    res.status(500).json({
      success: false,
      message: "Update Order Status Error"
    });
  }
};


exports.getRestaurantReviews = async (req, res) => {
  try {
    const ownerId = req.user.id;

    const [restaurants] = await pool.query(
      `SELECT id, name FROM restaurants WHERE owner_user_id = ?`,
      [ownerId]
    );

    if (restaurants.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No restaurant found for this owner"
      });
    }

    const restaurantId = restaurants[0].id;

    const [reviews] = await pool.query(
      `SELECT 
          CONCAT(u.firstName, ' ', u.lastName) AS userName,
          u.profile_image AS profileImage,
          o.rating,
          o.review,
          DATE(o.created_at) AS date
       FROM orders o
       JOIN users u ON o.user_id = u.id
       WHERE o.restaurant_id = ? AND o.rating IS NOT NULL
       ORDER BY o.created_at DESC`,
      [restaurantId]
    );

    if (reviews.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No reviews yet",
        averageRating: 0,
        totalRating: 0,
        ratingDistribution: {
          Star_5: 0,
          Star_4: 0,
          Star_3: 0,
          Star_2: 0,
          Star_1: 0,
        },
        reviews: []
      });
    }

    const avgRating =
      reviews.reduce((acc, r) => acc + parseFloat(r.rating), 0) / reviews.length;

    const ratingDistribution = {
      Star_5: 0,
      Star_4: 0,
      Star_3: 0,
      Star_2: 0,
      Star_1: 0,
    };

    reviews.forEach(r => {
      let star = Math.floor(parseFloat(r.rating));
      if (star < 1) star = 1;
      if (star > 5) star = 5;
      ratingDistribution[`Star_${star}`]++;
    });

    const formattedReviews = reviews.map(r => ({
      userName: r.userName,
      profileImage: r.profileImage
        ? `${process.env.BASE_URL}/uploads/customers/${r.profileImage}`
        : null,
      rating: parseFloat(r.rating),
      date: r.date,
      review: r.review || ""
    }));

    return res.status(200).json({
      success: true,
      message: "Reviews fetched successfully",
      averageRating: parseFloat(avgRating.toFixed(1)),
      totalRating: reviews.length,
      ratingDistribution,
      reviews: formattedReviews
    });

  } catch (error) {
    console.error("Error fetching restaurant reviews:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};


exports.getTransactionHistory = async (req, res) => {
  try {
    const ownerId = req.user.id;

    const [transactions] = await pool.query(`
      SELECT 
        oi.id, oi.order_id, oi.order_status, o.created_at,
        o.final_amount, o.payment_method,
        CONCAT(u.firstName, ' ' ,u.lastName) as customerName
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      JOIN restaurants r ON o.restaurant_id = r.id
      JOIN users u ON o.user_id = u.id
      WHERE r.owner_user_id = ?
      ORDER BY o.created_at DESC
    `, [ownerId]);

    return res.status(200).json({
      success: true,
      message: "Transaction history fetched",
      Total: transactions.length,
      data: transactions
    });
  } catch (err) {
    console.error("Transaction History Error:", err);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};
