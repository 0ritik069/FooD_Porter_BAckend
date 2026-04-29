const db = require('../config/db');

exports.getAdminProfile = async (userId) => {
    const [rows] = await db.query(
        `SELECT id, firstName, lastName, email, role, profile_Image, phone, countryCode, address, created_at FROM users WHERE id = ? AND role = 'admin'`,
        [userId]
    );

    return rows.length > 0 ? rows[0] : null;
};

exports.updateAdminProfile = async (userId, profileData) => {
    // Dynamically build the SET clause to only update provided fields
    const fields = Object.keys(profileData);
    const values = Object.values(profileData);

    if (fields.length === 0) {
        return { affectedRows: 0 };
    }

    const setClause = fields.map(field => `${field} = ?`).join(', ');

    values.push(userId);

    const [result] = await db.query(
        `UPDATE users SET ${setClause} WHERE id = ? AND role = 'admin'`,
        values
    );

    return result;
};


exports.create = async ({ user_id, title, message, type }) => {
    const [result] = await db.execute(
        `INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)`,
        [user_id, title, message, type]
    );
    return result;
};

exports.getAll = async ({ user_id, type, is_read, limit = 50, offset = 0 }) => {
    let query = `
            SELECT id, user_id, title, message, type, is_read, created_at,
            TIMESTAMPDIFF(MINUTE, created_at, NOW()) AS minutesAgo,
            TIMESTAMPDIFF(HOUR, created_at, NOW()) AS hoursAgo,
            TIMESTAMPDIFF(DAY, created_at, NOW()) AS daysAgo
            FROM notifications
            WHERE deleted = 0 AND user_id = ?`;
    const params = [user_id];

    if (type) {
        query += ` AND type = ?`;
        params.push(type);
    }
    if (is_read !== undefined) {
        query += ` AND is_read = ?`;
        params.push(is_read);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const [rows] = await db.execute(query, params);
    return rows;
};

exports.markAsRead = async (id) => {
    const [result] = await db.execute(
        `UPDATE notifications SET is_read = 1 WHERE id = ?`,
        [id]
    );
    return result;
};

exports.markAllAsRead = async (user_id) => {
    const [result] = await db.execute(
        `UPDATE notifications SET is_read = 1 WHERE user_id = ? AND deleted = 0`,
        [user_id]
    );
    return result;
};

exports.delete = async (id) => {
    const [result] = await db.execute(
        `UPDATE notifications SET deleted = 1 WHERE id = ?`,
        [id]
    );
    return result;
};


exports.getAllComplaints = async ({ type, status, limit, offset }) => {
    let query = `
      SELECT id, type, name, email, message, status, created_at
      FROM complaints_contact
      WHERE 1=1
    `;
    let values = [];

    if (type) {
        query += " AND type = ?";
        values.push(type);
    }

    if (status) {
        query += " AND status = ?";
        values.push(status);
    }

    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    values.push(Number(limit), Number(offset));

    const [rows] = await db.query(query, values);
    return rows;
};

exports.updateComplaintStatus = async ({ id, status }) => {
    const [result] = await db.query(
        `UPDATE complaints_contact SET status = ? WHERE id = ?`,
        [status, id]
    );
    return result.affectedRows;
};

exports.getAllPolicies = async () => {
    const [rows] = await db.query(
        `SELECT id, title, description, effective_from, created_at 
       FROM policies ORDER BY effective_from DESC`
    );
    return rows;
};

exports.createPolicies = async ({ title, description, effective_from }) => {
    const [result] = await db.query(
        `INSERT INTO policies (title, description, effective_from) VALUES (?, ?, ?)`,
        [title, description, effective_from]
    );
    return result.insertId;
};

exports.updatePolicies = async ({ id, title, description, effective_from }) => {
    const [result] = await db.query(
        `UPDATE policies SET title = ?, description = ?, effective_from = ? WHERE id = ?`,
        [title, description, effective_from, id]
    );
    return result.affectedRows;
};

exports.deletePolicies = async (id) => {
    const [result] = await db.query(`DELETE FROM policies WHERE id = ?`, [id]);
    return result.affectedRows;
};

exports.addAdmin = async (data) => {
    const {
        firstName,
        lastName,
        email,
        hashedPassword,
        phone,
        countryCode,
        address,
        profile_Image
    } = data;

    const query = `
    INSERT INTO users 
      (firstName, lastName, email, password, role, phone, countryCode, address, profile_Image) 
    VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, ?)
  `;

    const [result] = await db.query(query, [
        firstName,
        lastName,
        email,
        hashedPassword,
        phone || null,
        countryCode || null,
        address || null,
        profile_Image || null
    ]);

    return result.insertId;
};

exports.getWithdrawList = async () => {
    const [rows] = await db.query(
        `SELECT w.id as withdrawId, w.amount, w.bank_name, w.account_number, w.status, w.created_at,
        CONCAT(u.firstName, ' ' ,u.lastName) as owner
        FROM withdraw_requests w 
        JOIN restaurants r on w.restaurant_id = r.owner_user_id
        JOIN users u on r.owner_user_id = u.id order by w.created_at desc`
    );
    return rows;
};

exports.getAllAdmins = async () => {
    const [rows] = await db.query(
        `SELECT id, CONCAT(firstName, ' ' ,lastName) as adminName, email, countryCode, phone, profile_Image, role, created_at 
     FROM users 
     WHERE role = 'admin'`
    );

    return rows.map(row => ({
        id: row.id,
        adminName: row.adminName,
        email: row.email,
        countryCode: row.countryCode,
        phone: row.phone,
        role: row.role,
        created_at: row.created_at,
        image_url: row.profile_Image
            ? `${process.env.BASE_URL}/uploads/admins/${row.profile_Image}`
            : null
    }));
};

exports.getAllRestaurantOwner = async () => {
    const [rows] = await db.query(
        `select id, CONCAT(firstName, ' ' ,lastName) as ownerName, email, countryCode, phone, profile_Image, role, created_at
        FROM users WHERE role = 'restaurant'`
    );

    return rows.map(row => ({
        id: row.id,
        ownerName: row.ownerName,
        email: row.email,
        countryCode: row.countryCode,
        phone: row.phone,
        role: row.role,
        created_at: row.created_at,
        image_url: row.profile_Image
            ? `${process.env.BASE_URL}/uploads/restaurants/${row.profile_Image}`
            : null
    }));
};

exports.findAllRest = async (user_id, search = '', type = '') => {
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
      WHERE d.price >= 200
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
      WHERE (r.name LIKE ? OR d.name LIKE ?)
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

    const [rows] = await db.query(query, params);
    return rows;
};
