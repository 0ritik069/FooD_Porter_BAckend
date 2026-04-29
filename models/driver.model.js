const db = require('../config/db');
const baseUrl = `${process.env.BASE_URL}/uploads/drivers/`;


exports.createUser = async (userData) => {
    const [result] = await db.query(
        `INSERT INTO users (firstName, lastName, email, password, role, profile_Image, phone, countryCode, address) 
         VALUES (?, ?, ?, ?, 'driver', ?, ?, ?, ?)`,
        [
            userData.firstName,
            userData.lastName,
            userData.email,
            userData.password,
            userData.profile_Image,
            userData.phone,
            userData.countryCode,
            userData.address
        ]
    );
    return result.insertId;
};

exports.createDriver = async (driverData) => {
    const [result] = await db.query(
        `INSERT INTO drivers (userId, vehicleNumber, licenseNumber, licenseExpiry) 
         VALUES (?, ?, ?, ?)`,
        [
            driverData.userId,
            driverData.vehicleNumber,
            driverData.licenseNumber,
            driverData.licenseExpiry
        ]
    );
    return result.insertId;
};

exports.getDriverProfile = async (userId) => {
    const [rows] = await db.query(
        `SELECT u.id as userId, u.firstName, u.lastName, u.email, u.profile_Image, u.phone, u.countryCode, u.address,
        d.id as driverId, d.vehicleNumber, d.licenseNumber, DATE_FORMAT(d.licenseExpiry, '%Y-%m-%d') as licenseExpiry
        FROM users u
        JOIN drivers d ON u.id = d.userId
        WHERE u.id = ?`,
        [userId]
    );
    if (!rows[0]) return null;

    rows[0].profile_Image = rows[0].profile_Image
        ? baseUrl + rows[0].profile_Image
        : null;

    return rows[0];
};


exports.updateUser = async (userId, data) => {
    const fields = [];
    const values = [];

    for (const key in data) {
        fields.push(`${key} = ?`);
        values.push(data[key]);
    }

    values.push(userId);

    const query = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    await db.query(query, values);
};

exports.updateDriver = async (driverId, data) => {
    const fields = [];
    const values = [];

    for (const key in data) {
        fields.push(`${key} = ?`);
        values.push(data[key]);
    }

    values.push(driverId);

    const query = `UPDATE drivers SET ${fields.join(', ')} WHERE id = ?`;
    await db.query(query, values);
};

exports.getUserByEmail = async (email) => {
    const [rows] = await db.execute(
        `SELECT id FROM users WHERE email = ?`,
        [email]
    );
    return rows.length > 0 ? rows[0] : null;
};

exports.updateApprovalStatus = async (id, status) => {
    const [rows] = await db.execute(
        `UPDATE drivers SET isApproved = ? WHERE id = ?`,
        [status, id]
    );
    return rows;
};

exports.findDriverById = async (driverId) => {
    const [results] = await db.execute(
        `SELECT * FROM drivers WHERE id = ?`,
        [driverId]
    );
    return results[0];
};

exports.findOrderById = async (orderId) => {
    const results = await db.execute(
        `SELECT * FROM orders WHERE id = ?`,
        [orderId]
    );
    return results[0];
};

exports.assignDriverToOrder = async (orderId, driverId) => {
    const [result] = await db.execute(
        `UPDATE orders SET driver_id = ? WHERE id = ? AND deleted_by_user = 0`,
        [driverId, orderId]
    );
    if (result.affectedRows === 0) {
        throw new Error('Order not found or already assigned/deleted.');
    }
    return result;
};

exports.getAssignedOrdersByDriverId = async (driverId) => {
    const baseDishUrl = `${process.env.BASE_URL}/uploads/dishes/`;
    const baseRestaurantUrl = `${process.env.BASE_URL}/uploads/restaurants/`;

    const [rows] = await db.execute(`
        SELECT 
            o.id AS order_id,
            o.user_id,
            o.restaurant_id,
            o.total_amount,
            o.final_amount,
            o.address AS delivery_address,
            o.payment_method,
            o.created_at,
            o.driver_status,
            u.firstName AS customer_first_name,
            u.lastName AS customer_last_name,
            u.phone AS customer_phone,
            r.name AS restaurant_name,
            CONCAT(?, r.image) AS restaurant_image,
            r.address AS pickup_address,
            dsh.id AS dish_id,
            dsh.name AS dish_name,
            CONCAT(?, dsh.image) AS dish_image,
            oi.quantity,
            oi.price,
            oi.order_status  
        FROM orders o
        INNER JOIN users u ON o.user_id = u.id
        INNER JOIN restaurants r ON o.restaurant_id = r.id
        INNER JOIN drivers dr ON o.driver_id = dr.id
        INNER JOIN order_items oi ON o.id = oi.order_id
        INNER JOIN dishes dsh ON oi.dish_id = dsh.id
        WHERE dr.userId = ?
        ORDER BY o.created_at DESC
    `, [baseRestaurantUrl, baseDishUrl, driverId]);

    return rows;
};


exports.updateOrderItemStatus = async (orderId, userId, status) => {
    const [rows] = await db.execute(
        `
        SELECT oi.id AS orderItemId, oi.order_status, o.driver_id
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN drivers d ON o.driver_id = d.id
        WHERE oi.order_id = ? AND d.userId = ? AND oi.order_status != "cancelled"
        `,
        [orderId, userId]
    );

    if (rows.length === 0) {
        return { success: false, message: 'Order not found/cancelled or not assigned to you.' };
    }

    const [result] = await db.execute(
        `
        UPDATE order_items 
        SET order_status = ? 
        WHERE order_id = ? AND order_status != "cancelled"
        `,
        [status, orderId]
    );

    if (status === "Delivered" && rows[0].driver_id) {
        await db.execute(
            `
            UPDATE orders
            SET driver_earning = 40, payment_status = "Success", driver_status = "Completed"
            WHERE id = ? AND driver_id IS NOT NULL
            `,
            [orderId]
        );
    }

    return { success: true, affectedRows: result.affectedRows };
};

exports.createDriverReview = async (orderId, driverId, userId, rating, review) => {
    const [result] = await db.execute(
        `INSERT INTO driver_reviews (order_id, driver_id, user_id, rating, review)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, driverId, userId, rating, review]
    );
    return result.insertId;
};

exports.checkReviewExists = async (orderId, driverId, userId) => {
    const [rows] = await db.execute(
        `SELECT id FROM driver_reviews 
         WHERE order_id = ? AND driver_id = ? AND user_id = ?`,
        [orderId, driverId, userId]
    );
    return rows.length > 0;
};

exports.verifyOrderDelivery = async (orderId, driverId, userId) => {
    const [rows] = await db.execute(
        `SELECT o.id 
         FROM orders AS o
         JOIN order_items AS oi ON o.id = oi.order_id
         WHERE o.id = ? 
         AND o.driver_id = ? 
         AND o.user_id = ?
         AND oi.order_status = 'delivered'`,
        [orderId, driverId, userId]
    );
    return rows.length > 0;
};


exports.getDriverReviews = async (driverUserId) => {
    const [rows] = await db.execute(
        `SELECT dr.id, dr.rating, dr.review, dr.created_at,
                u.firstName, u.lastName, u.profile_Image
         FROM driver_reviews dr
         JOIN users u ON u.id = dr.user_id
         JOIN drivers d ON d.id = dr.driver_id 
         WHERE d.userId = ?
         ORDER BY dr.created_at DESC`,
        [driverUserId]
    );
    return rows;
};


exports.createMessage = async (driverId, type, subject, message) => {
    const [result] = await db.execute(
        `INSERT INTO driver_messages (driver_id, type, subject, message)
         VALUES (?, ?, ?, ?)`,
        [driverId, type, subject, message]
    );
    return result.insertId;
};

exports.getAssignedOrder = async (driverId) => {
    const [rows] = await db.query(
        `SELECT 
            o.id as orderId, 
            o.user_id, 
            o.restaurant_id, 
            o.driver_earning,
            o.created_at, 
            r.name as restaurantName, 
            r.address as restaurantAddress,
            r.latitude as restLat, 
            r.longitude as restLng
        FROM orders o
        JOIN drivers d ON o.driver_id = d.id
        JOIN restaurants r ON o.restaurant_id = r.id
        WHERE d.userId = ?
        AND EXISTS (
            SELECT 1 
            FROM order_items oi 
             WHERE oi.order_id = o.id 
                AND o.driver_status = 'Assigned'
        )
        ORDER BY o.created_at DESC 
        LIMIT 1;`,
        [driverId]
    );
    return rows.length ? rows[0] : null;
};

exports.getCustomerDefaultAddress = async (userId) => {
    const [rows] = await db.query(
        `SELECT address_line, city, state, pincode, latitude, longitude
     FROM addresses
     WHERE user_id = ? AND is_default = 1
     LIMIT 1`,
        [userId]
    );
    return rows.length ? rows[0] : null;
};

exports.assignOrderToDriver = async (orderId, driverId) => {
    const [result] = await db.query(
        `UPDATE orders 
     SET driver_id = ?, driver_status = 'Assigned' 
     WHERE id = ?`,
        [driverId, orderId]
    );
    return result;
};

exports.updateDriverResponse = async (orderId, status) => {
    const [result] = await db.query(
        `UPDATE orders 
     SET driver_status = ? 
     WHERE id = ?`,
        [status, orderId]
    );
    return result;
};

exports.autoCancelOrder = async (orderId) => {
    const [result] = await db.query(
        `UPDATE orders 
     SET driver_status = 'Cancelled', driver_id = NULL 
     WHERE id = ? AND driver_status = 'Assigned'`,
        [orderId]
    );
    return result;
};

exports.updateLocation = async (userId, latitude, longitude) => {
    const [result] = await db.query(
        `UPDATE drivers 
     SET latitude = ?, longitude = ?, updatedAt = CURRENT_TIMESTAMP 
     WHERE userId = ?`,
        [latitude, longitude, userId]
    );

    return result.affectedRows > 0;
};
