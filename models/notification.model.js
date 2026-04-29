const pool = require('../config/db');

const Notification = {
    create: async (user_id, title, message, type = 'other') => {
        const [result] = await pool.query(
            `INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)`,
            [user_id, title, message, type]
        );
        return result;
    },

    getbyUserId: async (user_id) => {
        const [rows] = await pool.query(
            `SELECT 
            id,
            user_id,
            title,
            message,
            type,
            DATE(created_at) AS date,
            TIME(created_at) AS time
         FROM notifications 
         WHERE user_id = ? AND deleted = 0 
         ORDER BY created_at DESC`,
            [user_id]
        );
        return rows;
    },

    markAsRead: async (id, user_id) => {
        const [rows] = await pool.query(
            `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
            [id, user_id]
        );
        return rows;
    },

    findById: async (id, user_id) => {
        const [rows] = await pool.query(
            `SELECT * FROM notifications WHERE id = ? AND user_id = ?`,
            [id, user_id]
        );
        return rows[0] || null;
    },

    softDeleteNotification: async (id, user_id) => {
        const [result] = await pool.query(
            `UPDATE notifications SET deleted = 1 WHERE id = ? AND user_id = ?`,
            [id, user_id]
        );
        return result;
    }
};

module.exports = Notification;
