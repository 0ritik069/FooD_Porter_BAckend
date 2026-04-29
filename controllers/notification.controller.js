const Notification = require('../models/notification.model');

exports.createNotification = async (req, res) => {
    try {
        const { user_id, title, message, type } = req.body;

        if (!user_id || !title || !message || !type) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }

        const result = await Notification.create(user_id, title, message, type);

        return res.status(201).json({
            success: true,
            message: 'Notification sent successfully',
            id: result.insertId
        });

    } catch (error) {
        console.error('Error creating notification:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

exports.getUserNotification = async (req, res) => {
    const user_id = req.user.id;
    try {
        const notification = await Notification.getbyUserId(user_id);
        if (!notification || notification.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'No notification available',
                Data: notification
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Notification fetched successfully',
            Data: notification
        });

    } catch (error) {
        console.error('Error get notification', error);
        res.status(500).json({
            success: false,
            message: 'Internal Server Error'
        });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const user_id = req.user.id;
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'Notification ID is required'
            });
        }

        const result = await Notification.markAsRead(id, user_id);

        if (!result || result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found or already marked as read'
            });
        }

        // Fetch updated notification
        const updated = await Notification.findById(id, user_id);

        return res.status(200).json({
            success: true,
            message: 'Notification marked as read',
            data: updated
        });

    } catch (error) {
        console.error('Error marking notification as read:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal Server Error'
        });
    }
};

exports.deleteNotification = async (req, res) => {
    try {
        const user_id = req.user.id;
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'Notification ID is required'
            });
        }

        const result = await Notification.softDeleteNotification(id, user_id);

        if (!result || result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found or already deleted'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Notification deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting notification:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal Server Error'
        });
    }
};
