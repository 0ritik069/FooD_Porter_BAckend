const Chat = require('../models/chat.model');
const pool = require('../config/db');

exports.sendMessage = async (req, res) => {
    try {
        const senderId = req.user.id;
        const { receiverId, message, orderId } = req.body;

        if (!receiverId || !message?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'receiverId and message are required'
            });
        }

        if (senderId === receiverId) {
            return res.status(400).json({
                success: false,
                message: `Can't send message YourSelf`
            })
        }

        const exists = await Chat.userExists(receiverId);
        if (!exists) {
            return res.status(404).json({
                success: false,
                message: 'Receiver user not found'
            });
        }

        const saved = await Chat.createMessage({
            senderId,
            receiverId,
            orderId,
            message: message.trim()
        });

        return res.status(201).json({
            success: true,
            message: 'Message sent successfully',
            data: saved
        });
    } catch (err) {
        console.error('sendMessage error:', err);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

exports.getMessages = async (req, res) => {
    try {
        const meId = req.user.id;
        const { otherUserId, orderId } = req.body;

        if (!otherUserId) {
            return res.status(400).json({
                success: false,
                message: "otherUserId is required"
            });
        }

        await pool.query(
            `UPDATE chat_messages 
       SET is_read = 1 
       WHERE sender_id = ? AND receiver_id = ? 
         ${orderId ? "AND order_id = ?" : ""} 
         AND is_read = 0`,
            orderId ? [otherUserId, meId, orderId] : [otherUserId, meId]
        );

        const [rows] = await pool.query(
            `SELECT id,
              sender_id AS senderId,
              receiver_id AS receiverId,
              order_id AS orderId,
              message,
              is_read AS isRead,
              DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt
       FROM chat_messages
       WHERE ((sender_id = ? AND receiver_id = ?)
           OR (sender_id = ? AND receiver_id = ?))
         ${orderId ? "AND order_id = ?" : ""}
       ORDER BY id ASC`,
            orderId
                ? [meId, otherUserId, otherUserId, meId, orderId]
                : [meId, otherUserId, otherUserId, meId]
        );

        return res.status(200).json({
            success: true,
            message: "Messages fetched successfully",
            data: rows
        });
    } catch (err) {
        console.error("getMessages error:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch messages"
        });
    }
};
