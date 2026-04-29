const pool = require('../config/db');
const BASE_URL = process.env.BASE_URL;
const BASE_IMAGE_URL = `${BASE_URL}/uploads/restaurants/`;
const DISH_IMAGE = `${BASE_URL}/uploads/dishes/`
const dishUrl = (filename) => (filename ? DISH_IMAGE + filename : null);
const fullUrl = (filename) => (filename ? BASE_IMAGE_URL + filename : null);


const Restaurant = {
  create: async ({ name, address, phone, image, ownerName, latitude, longitude }) => {
    const [result] = await pool.query(
      `INSERT INTO restaurants (name, address, phone, image, ownerName, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, address, phone, image, ownerName, latitude, longitude]
    );
    return result.insertId;
  },

  findAll: async (user_id, search = '', type = '') => {
    let query = '';
    let params = [];

    const searchTerm = `%${search}%`;

    // Special case for price-based filters
    if (type === '5') {
      query = `
      SELECT 
        r.*, 
        CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS isFavorite,
        COALESCE(AVG(o.rating), 0) AS avg_rating,
        COUNT(o.rating) AS rating_count
      FROM restaurants r
      LEFT JOIN favorites f ON r.id = f.restaurant_id AND f.user_id = ? AND f.deleted = 0
      JOIN dishes d ON r.id = d.restaurant_id
      LEFT JOIN orders o ON r.id = o.restaurant_id AND o.rating IS NOT NULL
      WHERE d.price >= 200 AND r.status = 'open'
      GROUP BY r.id
    `;
      params = [user_id];
    } else if (search) {
      // Search both restaurants and dishes
      query = `
      SELECT 
        DISTINCT r.*, 
        CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS isFavorite,
        COALESCE(AVG(o.rating), 0) AS avg_rating,
        COUNT(o.rating) AS rating_count
      FROM restaurants r
      LEFT JOIN favorites f ON r.id = f.restaurant_id AND f.user_id = ? AND f.deleted = 0
      LEFT JOIN dishes d ON r.id = d.restaurant_id
      LEFT JOIN orders o ON r.id = o.restaurant_id AND o.rating IS NOT NULL
      WHERE (r.name LIKE ? OR d.name LIKE ?) AND r.status = 'open'
      GROUP BY r.id
    `;
      params = [user_id, searchTerm, searchTerm];
    } else {
      // Default open restaurants
      query = `
      SELECT 
        r.*, 
        CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS isFavorite,
        COALESCE(AVG(o.rating), 0) AS avg_rating,
        COUNT(o.rating) AS rating_count
      FROM restaurants r
      LEFT JOIN favorites f ON r.id = f.restaurant_id AND f.user_id = ? AND f.deleted = 0
      LEFT JOIN orders o ON r.id = o.restaurant_id AND o.rating IS NOT NULL
      WHERE r.status = 'open'
      GROUP BY r.id
    `;
      params = [user_id];

      switch (type) {
        case '3':
          query += ' ORDER BY avg_rating DESC LIMIT 10';
          break;
        case '4':
          query += ' ORDER BY r.created_at DESC LIMIT 10';
          break;
        case '1':
          query += ' AND r.is_pickup_available = 1';
          break;
        case '2':
          query += ' AND r.discount > 0 ORDER BY r.discount DESC LIMIT 10';
          break;
        case '7':
          query += ' HAVING r.discount >= 35 ORDER BY r.discount DESC LIMIT 10';
          break;
        case '8':
          query += ' HAVING avg_rating >= 4 ORDER BY avg_rating DESC LIMIT 10';
          break;
        case '10':
          query += ' HAVING r.estimated_delivery_time <= 30 ORDER BY r.estimated_delivery_time ASC LIMIT 10';
          break;
      }
    }

    const [rows] = await pool.query(query, params);
    return rows;
  },

  findById: async (id) => {
    const [rows] = await pool.query('SELECT * FROM restaurants WHERE id = ?', [id]);
    return rows[0];
  },

  update: async (id, { name, address, phone, image, ownerName, latitude, longitude }) => {
    await pool.query(
      `UPDATE restaurants SET name = ?, address = ?, phone = ?, image = ?, ownerName = ?,
      latitude = ?, longitude = ? WHERE id = ?`,
      [name, address, phone, image, ownerName, latitude, longitude, id]
    );
  },

  delete: async (id) => {
    const [result] = await pool.query(
      'DELETE FROM restaurants WHERE id = ?',
      [id]
    );
    return result;
  },

  assignOwner: async (ownerId, id) => {
    const [rows] = await pool.query(
      `UPDATE restaurants SET owner_user_id = ? WHERE id = ?`,
      [ownerId, id]
    );
    return rows;
  },

  checkOwnerAssigned: async (ownerId) => {
    const [rows] = await pool.query(
      `SELECT id FROM restaurants WHERE owner_user_id = ? LIMIT 1`,
      [ownerId]
    );
    return rows.length > 0;
  },

  getFilteredRestaurants: async (type) => {
    let query = `SELECT 
  id, 
  name, 
  address, 
  phone, 
  image, 
  status, 
  rating, 
  CONCAT('Flat ', discount, '% off') AS offer,
  estimated_delivery_time AS delivery_time
  FROM restaurants 
  WHERE status = 'open'`;

    switch (type) {
      case 'top':
        query += ` ORDER BY rating DESC LIMIT 10`;
        break;

      case 'new':
        query += ` ORDER BY created_at DESC LIMIT 10`;
        break;

      case 'pickup':
        query += ` AND is_pickup_available = 1`;
        break;

      case 'offer':
        query += ` AND discount > 0 ORDER BY discount DESC LIMIT 10`;
        break;

      case 'great-offer':
        query += ` AND discount >= 35 ORDER BY discount DESC LIMIT 10`;
        break;

      case 'high-rated':
        query += ` AND rating >=4 ORDER BY rating DESC LIMIT 10`;
        break;

      case 'under30-mins':
        query += ` AND estimated_delivery_time <= 30`;
        break;

      case 'above200':
        query = `
          SELECT 
          r.id, 
          r.name, 
          r.address, 
          r.phone, 
          r.image, 
          r.status, 
          r.rating, 
          CONCAT('Flat ', r.discount, '% off') AS offer,
          r.estimated_delivery_time AS delivery_time
        FROM restaurants r
        JOIN dishes d ON r.id = d.restaurant_id
        WHERE d.price >= 200 AND r.status = 'open'
        GROUP BY r.id;
        `;
        break;

      case 'under200':
        query = `
         SELECT 
         r.id, 
         r.name, 
         r.address, 
         r.phone, 
         r.image, 
         r.status, 
         r.rating, 
         CONCAT('Flat ', r.discount, '% off') AS offer,
         r.estimated_delivery_time AS delivery_time
       FROM restaurants r
       JOIN dishes d ON r.id = d.restaurant_id
       WHERE d.price <= 200 AND r.status = 'open'
       GROUP BY r.id
        `;
        break;

      default:

        query = `SELECT 
                id, 
                name, 
                address, 
                phone, 
                image, 
                status, 
                rating, 
                CONCAT('Flat ', discount, '% off') AS offer,
                estimated_delivery_time AS delivery_time
                FROM restaurants 
                WHERE status = 'open'`;
        break;
    }

    const [rows] = await pool.query(query);
    return rows;
  },

  updateRestStatus: async (id, status) => {
    const [result] = await pool.query(
      `UPDATE restaurants SET status = ? WHERE id = ?`,
      [status, id]
    );
    return result.affectedRows;
  },

  getFilterRestaurants: async (search = '', type = '') => {
    let query = '';
    let params = [];

    if (search.trim()) {
      query = 'SELECT * FROM restaurants WHERE name LIKE ?';
      params.push(`%${search}%`);
    } else {
      query = `SELECT * FROM restaurants WHERE status = 'open'`;

      switch (type) {
        case 'top':
          query += ` ORDER BY rating DESC LIMIT 10`;
          break;
        case 'new':
          query += ` ORDER BY created_at DESC LIMIT 10`;
          break;
        case 'pickup':
          query += ` AND is_pickup_available = 1`;
          break;
        case 'under30':
          query += ` AND estimated_delivery_time <= 30`;
          break;
        case 'above200':
          query = `
          SELECT DISTINCT r.* 
          FROM restaurants r
          JOIN dishes d ON r.id = d.restaurant_id
          WHERE d.price > 200 AND r.status = 'open'
        `;
          break;
        case 'under200':
          query = `
          SELECT DISTINCT r.* 
          FROM restaurants r
          JOIN dishes d ON r.id = d.restaurant_id
          WHERE d.price <= 200 AND r.status = 'open'
        `;
          break;
        default:
          // already handled by default query
          break;
      }
    }

    const [rows] = await pool.query(query, params);
    return rows;
  },

  filterNewRestaurants: async (filters) => {
    let query = `SELECT id, name, address, phone, image, status, email, ownerName, rating, discount,
               is_pickup_available, estimated_delivery_time, latitude, longitude, created_at
               FROM restaurants WHERE 1=1`;
    const params = [];

    if (filters.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }

    if (filters.min_rating) {
      query += ' AND rating >= ?';
      params.push(filters.min_rating);
    }

    if (filters.pickup_available) {
      query += ' AND is_pickup_available = 1';
    }

    if (filters.has_discount) {
      query += ' AND discount IS NOT NULL AND discount > 0';
    }

    if (filters.new_only) {
      query += ' ORDER BY created_at DESC';
    } else {
      query += ' ORDER BY rating DESC';
    }

    const [results] = await pool.query(query, params);
    return results;
  },

  getRestaurantsOnRatings: async () => {
    const [rows] = await pool.query(
      `SELECT * FROM restaurants where rating >= 4`,
    );
    return rows;
  },

  add: async (user_id, restaurant_id) => {
    // Check if a deleted favorite exists → restore it
    const [rows] = await pool.query(
      `SELECT * FROM favorites WHERE user_id = ? AND restaurant_id = ?`,
      [user_id, restaurant_id]
    );

    if (rows.length > 0) {
      // Restore favorite
      await pool.query(
        `UPDATE favorites SET deleted = 0 WHERE user_id = ? AND restaurant_id = ?`,
        [user_id, restaurant_id]
      );
      return;
    }

    // Otherwise, insert new favorite
    await pool.query(
      `INSERT INTO favorites (user_id, restaurant_id) VALUES (?, ?)`,
      [user_id, restaurant_id]
    );
  },

  softRemove: async (user_id, restaurant_id) => {
    await pool.query(
      `UPDATE favorites SET deleted = 1 WHERE user_id = ? AND restaurant_id = ?`,
      [user_id, restaurant_id]
    );
  },

  isFavorite: async (user_id, restaurant_id) => {
    const [rows] = await pool.query(
      `SELECT * FROM favorites WHERE user_id = ? AND restaurant_id = ? AND deleted = 0`,
      [user_id, restaurant_id]
    );
    return rows.length > 0;
  },

  getUserFavorites: async (user_id) => {
    const [rows] = await pool.query(
      `SELECT 
       r.id, r.name, r.address, r.rating, r.discount, r.image, r.status, r.phone, f.deleted as isFavorite,
       CONCAT('Flat ', r.discount, '% off') AS offer,
       r.estimated_delivery_time
     FROM favorites f
     JOIN restaurants r ON f.restaurant_id = r.id
     WHERE f.user_id = ? AND f.deleted = 0`,
      [user_id]
    );

    const f = { deleted: 1 };
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      isFavorite: f.deleted,
      deliverey_time: `${r.estimated_delivery_time}-${r.estimated_delivery_time + 5} mins`,
      offer: `Flat ${r.discount}% off.`,
      rating: r.rating,
      city: r.city || r.address?.split(',').pop()?.trim() || '',
      status: r.status,
      address: r.address,
      image_url: r.image ? `${BASE_IMAGE_URL}${r.image}` : null
    }));
  },

  searchRestaurantsAndDishes: async (user_id, filters) => {
    const like = `%${filters.keyword}%`;

    const result = [];

    // Search Restaurants
    let restaurantQuery = `
    SELECT 
      r.id, r.name, r.address, r.phone, r.image, r.status,
      r.discount, r.estimated_delivery_time,
      ROUND(AVG(o.rating), 1) AS rating,
      CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS isFavorite
    FROM restaurants r
    LEFT JOIN orders o ON o.restaurant_id = r.id AND o.payment_status = 'success' AND o.rating IS NOT NULL
    LEFT JOIN favorites f ON r.id = f.restaurant_id AND f.user_id = ? AND f.deleted = 0
    WHERE r.status = 'open' AND (r.name LIKE ? OR r.address LIKE ?)
  `;

    const restaurantParams = [user_id, like, like];

    if (!isNaN(filters.min_rating)) {
      restaurantQuery += ` AND ROUND(AVG(o.rating), 1) >= ?`;
      restaurantParams.push(filters.min_rating);
    }

    if (!isNaN(filters.delivery_time)) {
      restaurantQuery += ` AND r.estimated_delivery_time <= ?`;
      restaurantParams.push(filters.delivery_time);
    }

    restaurantQuery += ` GROUP BY r.id`;

    const [restaurants] = await pool.query(restaurantQuery, restaurantParams);

    for (const r of restaurants) {
      result.push({
        id: r.id,
        name: r.name,
        address: r.address,
        phone: r.phone,
        image: fullUrl(r.image),
        status: r.status,
        offer: `Flat ${r.discount}% off.`,
        rating: r.rating || 0,
        isFavorite: r.isFavorite ? 1 : 0,
        delivery_time: `${r.estimated_delivery_time}-${r.estimated_delivery_time + 5} mins`,
        type: 'restaurant'
      });
    }

    // Search Dishes
    let dishQuery = `
    SELECT 
      d.id, d.name, d.price, d.image, d.restaurant_id, r.name AS restaurant_name
    FROM dishes d
    JOIN restaurants r ON d.restaurant_id = r.id
    WHERE r.status = 'open' AND (d.name LIKE ? OR r.name LIKE ?)
  `;

    const dishParams = [like, like];

    if (!isNaN(filters.min_price)) {
      dishQuery += ` AND d.price >= ?`;
      dishParams.push(filters.min_price);
    }

    if (!isNaN(filters.max_price)) {
      dishQuery += ` AND d.price <= ?`;
      dishParams.push(filters.max_price);
    }

    const [dishes] = await pool.query(dishQuery, dishParams);

    for (const d of dishes) {
      result.push({
        id: d.id,
        name: d.name,
        price: d.price,
        image: dishUrl(d.image),
        restaurant_id: d.restaurant_id,
        restaurant_name: d.restaurant_name,
        type: 'dish'
      });
    }

    return result;
  },


  getRestaurantDetails: async (id) => {
    const [rows] = await pool.query(
      `SELECT 
        r.id as restaurantId,
        r.name, 
        r.address, 
        r.phone, 
        CONCAT(u.firstName, ' ', u.lastName) AS ownerName,
        u.email, 
        u.id as ownerUserId,
        u.profile_image AS ownerImage
     FROM restaurants r
     JOIN users u ON r.owner_user_id = u.id
     WHERE r.id = ?`,
      [id]
    );
    return rows[0];
  },

  getRestaurantProfile: async (userId) => {
    const [rows] = await pool.query(
      `SELECT id, firstName, lastName, email, role, profile_Image, phone, countryCode,
         address, created_at FROM users WHERE id = ? AND role = 'restaurant'`,
      [userId]
    );

    return rows.length > 0 ? rows[0] : null;
  },

  updateRestProfile: async (userId, profileData) => {
    const fields = Object.keys(profileData);
    const values = Object.values(profileData);

    if (fields.length === 0) {
      return { affectedRows: 0 };
    }

    const setClause = fields.map(field => `${field} = ?`).join(', ');

    values.push(userId);

    const [result] = await pool.query(
      `UPDATE users SET ${setClause} WHERE id = ? AND role = 'restaurant'`,
      values
    );

    return result;
  },


  getProductsByRestaurant: async ({ restaurantId, search, is_available, isTrending, limit, offset }) => {
    let query = `
      SELECT d.id, d.name, d.description, d.price, d.image, d.is_available, d.isTrending, 
             d.created_at, c.name AS category_name
      FROM dishes d
      JOIN restaurants r on d.restaurant_id = r.id
      LEFT JOIN categories c ON d.category_id = c.id
      WHERE r.owner_user_id = ?
    `;
    let values = [restaurantId];

    if (search) {
      query += " AND d.name LIKE ?";
      values.push(`%${search}%`);
    }

    if (is_available !== undefined) {
      query += " AND d.is_available = ?";
      values.push(is_available);
    }

    if (isTrending !== undefined) {
      query += " AND d.isTrending = ?";
      values.push(isTrending);
    }

    query += " ORDER BY d.created_at DESC LIMIT ? OFFSET ?";
    values.push(Number(limit), Number(offset));

    const [rows] = await pool.query(query, values);
    return rows;
  },

  getAvailableBalance: async (restaurantId) => {
    const [[row]] = await pool.query(
      `SELECT 
          IFNULL(SUM(o.final_amount), 0) -
          IFNULL((
              SELECT SUM(wr.amount) 
              FROM withdraw_requests wr
              WHERE wr.restaurant_id = r.owner_user_id 
                AND wr.status IN ('Pending', 'Approved')
          ), 0) AS available_balance
       FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
       JOIN restaurants r ON r.id = o.restaurant_id
       WHERE r.owner_user_id = ? 
         AND oi.order_status = 'Delivered'`,
      [restaurantId]
    );
    return row?.available_balance || 0;
  },

  createWithdrawRequest: async ({ restaurantId, amount, bankName, accountNumber }) => {
    const [result] = await pool.query(
      `INSERT INTO withdraw_requests (restaurant_id, amount, bank_name, account_number, status)
     VALUES (?, ?, ?, ?, 'Pending')`,
      [restaurantId, amount, bankName, accountNumber]
    );
    return result.insertId;
  },

  getRequestsByRestaurant: async (restaurantId) => {
    const [rows] = await pool.query(
      `SELECT * FROM withdraw_requests WHERE restaurant_id=? ORDER BY created_at DESC`,
      [restaurantId]
    );
    return rows;
  },

  updateStatus: async (id, status) => {
    await pool.query(`UPDATE withdraw_requests SET status=? WHERE id=?`, [status, id]);
  },

  driverList: async () => {
    const [rows] = await pool.query(
      `SELECT 
        d.id AS driverId,
        d.userId AS Driver_UserId,
        CONCAT(u.firstName, ' ', u.lastName) AS driverName,
        u.profile_image AS driverImage,
        u.phone
     FROM users u
     JOIN drivers d ON d.userId = u.id`
    );

    const formattedDrivers = rows.map(driver => ({
      driverId: driver.driverId,
      Driver_UserId: driver.Driver_UserId,
      driverName: driver.driverName,
      phone: driver.phone,
      driverImageUrl: driver.driverImage
        ? `${process.env.BASE_URL}/uploads/drivers/${driver.driverImage}`
        : null
    }));

    return formattedDrivers;
  },

  getDashboardData: async (ownerId, type = null) => {
    const [restaurantRows] = await pool.query(
      `SELECT id FROM restaurants WHERE owner_user_id = ?`,
      [ownerId]
    );
    if (!restaurantRows.length) return null;

    const restaurantId = restaurantRows[0].id;

    const [orderStats] = await pool.query(
      `SELECT 
        COUNT(*) AS totalOrders,
        IFNULL(SUM(final_amount), 0) AS revenue
     FROM orders
     WHERE restaurant_id = ?`,
      [restaurantId]
    );

    const [dishStats] = await pool.query(
      `SELECT COUNT(*) AS totalItems
     FROM dishes
     WHERE restaurant_id = ?`,
      [restaurantId]
    );

    const [weeklyOrders] = await pool.query(
      `SELECT 
        DAYNAME(created_at) AS day,
        COUNT(*) AS total
     FROM orders
     WHERE restaurant_id = ?
       AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY DAYNAME(created_at), DAYOFWEEK(created_at)
     ORDER BY DAYOFWEEK(created_at)`,
      [restaurantId]
    );

    const weekDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const weeklyData = weekDays.map(day => {
      const found = weeklyOrders.find(d => d.day === day);
      return { day, total: found ? found.total : 0 };
    });

    let details = [];
    if (type === "orders") {
      const [rows] = await pool.query(
        `SELECT o.id, o.final_amount, o.payment_method, o.created_at,
        CONCAT(u.firstName, ' ', u.lastName) AS customer,
            CASE 
              WHEN u.profile_image IS NOT NULL 
              THEN CONCAT(?, '/uploads/customers/', u.profile_image) 
              ELSE NULL 
            END AS image
     FROM orders o
     JOIN users u ON u.id = o.user_id
     WHERE o.restaurant_id = ?
     ORDER BY o.created_at DESC LIMIT 20`,
        [process.env.BASE_URL, restaurantId]
      );
      details = rows;
    } else if (type === "revenue") {
      const [rows] = await pool.query(
        `SELECT DATE(created_at) AS date, SUM(final_amount) AS dailyRevenue
       FROM orders
       WHERE restaurant_id = ?
       GROUP BY DATE(created_at)
       ORDER BY date DESC LIMIT 7`,
        [restaurantId]
      );
      details = rows;
    } else if (type === "items") {
      const [rows] = await pool.query(
        `SELECT id, name, price, image
       FROM dishes
       WHERE restaurant_id = ?`,
        [restaurantId]
      );
      details = rows.map(d => ({
        ...d,
        image: d.image ? `${process.env.BASE_URL}/uploads/dishes/${d.image}` : null
      }));
    }

    return {
      summary: {
        restaurantId,
        totalOrders: orderStats[0].totalOrders || 0,
        revenue: orderStats[0].revenue || 0,
        totalItems: dishStats[0].totalItems || 0
      },
      weeklyGraph: weeklyData,
      details
    };
  }

};

module.exports = Restaurant;
