const db = require('../config/db');

exports.createMessage = async ({ senderId, receiverId, orderId = null, message }) => {
  const [result] = await db.execute(
    `INSERT INTO chat_messages (sender_id, receiver_id, order_id, message)
     VALUES (?, ?, ?, ?)`,
    [senderId, receiverId, orderId, message]
  );
  const [rows] = await db.execute(
    `SELECT id, sender_id AS senderId, receiver_id AS receiverId, order_id AS orderId,
            message, is_read AS isRead, created_at AS createdAt
     FROM chat_messages WHERE id = ?`,
    [result.insertId]
  );
  return rows[0];
};

exports.userExists = async (userId) => {
  const [rows] = await db.execute(`SELECT id FROM users WHERE id = ?`, [userId]);
  return rows.length > 0;
};

exports.getHistory = async (receiver_id) => {
  const [rows] = await db.execute(
    `SELECT id,
            sender_id   AS senderId,
            receiver_id AS receiverId,
            order_id    AS orderId,
            message,
            is_read     AS isRead,
            DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt
     FROM chat_messages
     WHERE receiver_id = ?
     ORDER BY id ASC
     LIMIT ? OFFSET ?`,
    [receiver_id]
  );
  return rows;
};

exports.markRead = async ({ meId, otherId }) => {
  const [res] = await db.execute(
    `UPDATE chat_messages
     SET is_read = 1
     WHERE receiver_id = ? AND sender_id = ? AND is_read = 0`,
    [meId, otherId]
  );
  return res.affectedRows;
};

exports.countUnreadFrom = async ({ meId, otherId }) => {
  const [rows] = await db.execute(
    `SELECT COUNT(*) AS unread
     FROM chat_messages
     WHERE receiver_id = ? AND sender_id = ? AND is_read = 0`,
    [meId, otherId]
  );
  return rows[0].unread || 0;
};
