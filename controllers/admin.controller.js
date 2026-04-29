const adminModel = require('../models/admin.model');
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const BASE_URL = process.env.BASE_URL;
const IMAGE_BASE_PATH = `${BASE_URL}/uploads/restaurants/`;
const DISH_IMAGE = `${BASE_URL}/uploads/dishes/`

const fullUrl = (filename) => (filename ? IMAGE_BASE_PATH + filename : null);
const dishUrl = (filename) => (filename ? DISH_IMAGE + filename : null);


exports.getProfile = async (req, res) => {
    try {
        const id = req.user.id;
        const profile = await adminModel.getAdminProfile(id);

        if (!profile) {
            return res.status(404).json({ success: false, message: 'Admin profile not found.' });
        }

        const formattedProfile = {
            id: profile.id,
            firstName: profile.firstName,
            lastName: profile.lastName,
            email: profile.email,
            phone: profile.phone,
            countryCode: profile.countryCode,
            address: profile.address,
            role: profile.role,
            created_at: profile.created_at,
            image_url: profile.profile_Image ? `${process.env.BASE_URL}/uploads/admins/${profile.profile_Image}` : null
        };

        // Remove the original 'profile_Image' key
        delete formattedProfile.profile_Image;

        return res.status(200).json({ success: true, data: formattedProfile });

    } catch (error) {
        console.error('Error fetching admin profile:', error);
        return res.status(500).json({ success: false, message: 'Server error.' });
    }
};

// Controller to update the admin profile
exports.updateProfile = async (req, res) => {
    try {
        const id = req.user.id;
        const profileData = req.body;

        // Handle image upload logic
        if (req.file) {
            // Get the filename from the multer middleware
            profileData.profile_Image = req.file.filename;
        }

        // Prevent updating sensitive data
        delete profileData.id;
        delete profileData.email;
        delete profileData.role;

        const result = await adminModel.updateAdminProfile(id, profileData);

        if (result.affectedRows === 0) {
            // If no rows were affected, it means the admin was not found or no changes were made.
            return res.status(404).json({
                success: false,
                message: 'Admin profile not found or no changes made.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Profile updated successfully.'
        });

    } catch (error) {
        console.error('Error updating admin profile:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error.'
        });
    }
};


exports.createNotification = async (req, res) => {
    try {
        const { user_id, title, message, type } = req.body;
        const result = await adminModel.create({
            user_id,
            title,
            message,
            type
        });

        if (!result || result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                messages: 'Notification not created'
            });
        }

        return res.status(201).json({
            success: true,
            data: { id: result.insertId, user_id, title, message, type }
        });

    } catch (err) {
        console.error('Error creating notification', err);
        res.status(500).json({
            success: false,
            message: 'Error creating notification'
        });
    }
};

exports.getNotifications = async (req, res) => {
    try {
        const { user_id, type, is_read, limit, offset } = req.query;
        const notifications = await adminModel.getAll({ user_id, type, is_read, limit, offset });

        const formatted = notifications.map(n => {
            let timeAgo = '';
            if (n.daysAgo > 0) timeAgo = `${n.daysAgo} day's ago`;
            else if (n.hoursAgo > 0) timeAgo = `${n.hoursAgo} hour's ago`;
            else timeAgo = `${n.minutesAgo} minute's ago`;

            return { ...n, timeAgo };
        });

        return res.status(200).json({
            success: true,
            messages: 'Notification get successfully',
            data: formatted
        });

    } catch (err) {
        console.error('Error fetching notification', err);
        res.status(500).json({
            success: false,
            message: 'Server Error'
        });
    }
};

exports.markNotificationRead = async (req, res) => {
    try {
        const { id } = req.params;
        const marked = await adminModel.markAsRead(id);
        if (!marked || marked.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: 'Noatification marked as read'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'Notification marked as read'
        });

    } catch (err) {
        console.error('Error notification marked as read', err);
        res.status(500).json({
            success: false,
            message: 'Error notification marked as read'
        });
    }
};

exports.markAllNotificationsRead = async (req, res) => {
    try {
        const { user_id } = req.body;
        if (!user_id) {
            return res.status(404).json({
                success: false,
                message: 'userId is required'
            });
        }
        const marked = await adminModel.markAllAsRead(user_id);
        if (!marked || marked.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notifications not found'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'All notifications marked as read'
        });

    } catch (err) {
        console.error('Error marked as read all notifications', err);
        res.status(500).json({
            success: false,
            message: 'Error marked as read all notifications'
        });
    }
};

exports.deleteNotification = async (req, res) => {
    try {
        const { id } = req.params;
        await adminModel.delete(id);
        res.json({ success: true, message: 'Notification deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
};

exports.getAllComplaints = async (req, res) => {
    try {
        const { type, status, limit = 10, offset = 0 } = req.query;

        const complaints = await adminModel.getAllComplaints({ type, status, limit, offset });

        return res.status(200).json({
            success: true,
            total: complaints.length,
            complaints
        });

    } catch (error) {
        console.error("Get Complaints Error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching complaints"
        });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({
                success: false,
                message: "Status required"
            });
        }

        const updated = await adminModel.updateComplaintStatus({ id, status });

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Status updated successfully"
        });

    } catch (error) {
        console.error("Update Complain Status Error:", error);
        return res.status(500).json({
            success: false,
            message: "Error while updating complain status"
        });
    }
};

exports.getPolicies = async (req, res) => {
    try {
        const policies = await adminModel.getAllPolicies();
        return res.status(200).json({
            success: true,
            total: policies.length,
            policies
        });
    } catch (error) {
        console.error("Get Policies Error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching policies"
        });
    }
};

exports.createPolicy = async (req, res) => {
    try {
        const { title, description, effective_from } = req.body;
        if (!title || !description || !effective_from) {
            return res.status(400).json({
                success: false,
                message: "All fields required"
            });
        }

        const insertId = await adminModel.createPolicies({ title, description, effective_from });

        return res.status(200).json({
            success: true,
            id: insertId,
            message: "Policy created successfully"
        });

    } catch (error) {
        console.error("Create Policy Error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while creating policy"
        });
    }
};

exports.updatePolicy = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, effective_from } = req.body;

        const updated = await adminModel.updatePolicies({ id, title, description, effective_from });

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Policy not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Policy updated successfully"
        });
    } catch (error) {
        console.error("Update Policy Error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while updating policy"
        });
    }
};

exports.deletePolicy = async (req, res) => {
    try {
        const { id } = req.params;

        const deleted = await adminModel.deletePolicies(id);

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Policy not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Policy deleted successfully"
        });

    } catch (error) {
        console.error("Delete Policy Error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while deleting policy"
        });
    }
};


exports.getDashboardData = async (req, res) => {
    try {
        const { details } = req.query; // e.g. "orders", "customers", "restaurants", "revenue"

        const baseUrl = process.env.BASE_URL;

        const [newOrders] = await db.query(`
          SELECT COUNT(*) as total 
          FROM order_items
        `);

        const [newCustomers] = await db.query(`
          SELECT COUNT(*) as total 
          FROM users 
          WHERE role = 'customer'
        `);

        const [newRestaurants] = await db.query(`
          SELECT COUNT(*) as total 
          FROM restaurants
        `);

        const [revenue] = await db.query(`
          SELECT IFNULL(SUM(final_amount), 0) as total 
          FROM orders 
          WHERE id IN (
            SELECT order_id FROM order_items WHERE order_status = 'Delivered'
          )
        `);

        const [orderStatusDistribution] = await db.query(`
          SELECT order_status, COUNT(*) as total
          FROM order_items
          GROUP BY order_status
        `);

        const [monthlyOrders] = await db.query(`
          SELECT 
            MONTH(created_at) as month,
            COUNT(*) as total 
          FROM orders
          GROUP BY MONTH(created_at)
          ORDER BY month
        `);

        let detailsData = [];
        if (details === "orders") {
            [detailsData] = await db.query(`
              SELECT 
                oi.id as orderItemId,
                oi.order_status,
                oi.price,
                oi.quantity,
                oi.price * oi.quantity as total_price,
                o.id as orderId,
                o.created_at,
                CONCAT(u.firstName, ' ' ,u.lastName) as customerName, u.profile_Image as customerImage,
                r.name as restaurantName, r.image as restaurantImage
              FROM order_items oi
              JOIN orders o ON oi.order_id = o.id
              JOIN users u ON o.user_id = u.id
              JOIN restaurants r ON o.restaurant_id = r.id
              ORDER BY o.created_at DESC
              LIMIT 50
            `);

            detailsData = detailsData.map(d => ({
                ...d,
                customerImage: d.customerImage ? `${baseUrl}/uploads/customers/${d.customerImage}` : null,
                restaurantImage: d.restaurantImage ? `${baseUrl}/uploads/restaurants/${d.restaurantImage}` : null,
            }));

        } else if (details === "customers") {
            [detailsData] = await db.query(`
              SELECT 
                id, 
                CONCAT(firstName, ' ', lastName) as name, 
                email, 
                profile_Image, 
                created_at
              FROM users
              WHERE role = 'customer'
              ORDER BY created_at DESC
              LIMIT 50
            `);

            detailsData = detailsData.map(c => ({
                ...c,
                profile_Image: c.profile_Image ? `${baseUrl}/uploads/customers/${c.profile_Image}` : null,
            }));

        } else if (details === "restaurants") {
            [detailsData] = await db.query(`
              SELECT 
                r.id, 
                r.name, 
                r.image as restaurantImage, 
                r.ownerName, 
                r.created_at, 
                r.rating
              FROM restaurants r
              ORDER BY r.created_at DESC
              LIMIT 50
            `);

            detailsData = detailsData.map(r => ({
                ...r,
                restaurantImage: r.restaurantImage ? `${baseUrl}/uploads/restaurants/${r.restaurantImage}` : null,
            }));

        } else if (details === "revenue") {
            [detailsData] = await db.query(`
              SELECT 
                o.id as orderId,
                o.final_amount,
                o.created_at,
                CONCAT(u.firstName, ' ' ,u.lastName) as customerName, u.profile_Image as userImage,
                r.name as restaurantName, r.image as restaurantImage
              FROM orders o
              JOIN users u ON o.user_id = u.id
              JOIN restaurants r ON o.restaurant_id = r.id
              WHERE o.id IN (
                SELECT order_id FROM order_items WHERE order_status = 'Delivered'
              )
              ORDER BY o.created_at DESC
              LIMIT 50
            `);

            detailsData = detailsData.map(d => ({
                ...d,
                userImage: d.userImage ? `${baseUrl}/uploads/customers/${d.userImage}` : null,
                restaurantImage: d.restaurantImage ? `${baseUrl}/uploads/restaurants/${d.restaurantImage}` : null,
            }));
        }

        return res.status(200).json({
            success: true,
            message: "Dashboard data fetched successfully",
            data: {
                newOrders: newOrders[0].total,
                newCustomers: newCustomers[0].total,
                newRestaurants: newRestaurants[0].total,
                totalRevenue: revenue[0].total,
                pieChart: orderStatusDistribution,
                chartOrders: monthlyOrders,
                details: detailsData // Only when details param is passed
            }
        });

    } catch (error) {
        console.error("Dashboard fetching Error:", error);
        res.status(500).json({
            success: false,
            message: "Error to fetched dashboard data"
        });
    }
};

exports.addAdmin = async (req, res) => {
    try {
        const { firstName, lastName, email, password, phone, countryCode, address } = req.body;
        const profile_Image = req.file ? req.file.filename : null;

        if (!firstName || !lastName || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "First name, last name, email and password are required"
            });
        }

        const [existing] = await db.query("SELECT id FROM users WHERE email = ?", [email]);
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Email already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const adminId = await adminModel.addAdmin({
            firstName,
            lastName,
            email,
            hashedPassword,
            phone,
            countryCode,
            address,
            profile_Image
        });

        return res.status(201).json({
            message: "Admin created successfully",
            admin: {
                id: adminId,
                firstName,
                lastName,
                email,
                phone,
                countryCode,
                address,
                profile_Image,
                role: "admin"
            }
        });

    } catch (error) {
        console.error("Add Admin Error:", error);
        return res.status(500).json({
            success: false,
            message: "Add admin error",
            Error: error.message
        });
    }
};

exports.withdrawList = async (req, res) => {
    try {
        const list = await adminModel.getWithdrawList();
        if (!list || list.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Withdraw list not found'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'Withdraw list fetched successfully',
            List: list
        });

    } catch (error) {
        console.error('Error while fetching withdraw list', error);
        res.status(500).json({
            success: false,
            message: 'Error while fetching withdraw list',
            Error: error.message
        });
    }
};

exports.listAdmins = async (req, res) => {
    try {
        const admins = await adminModel.getAllAdmins();
        return res.status(200).json({
            success: true,
            message: "Admins fetched successfully",
            Total: admins.length,
            data: admins
        });
    } catch (err) {
        console.error("Error fetching admins:", err);
        res.status(500).json({
            success: false,
            message: "Error fetching admins",
            error: err.message
        });
    }
};

exports.restaurantOwnerList = async (req, res) => {
    try {
        const list = await adminModel.getAllRestaurantOwner();
        return res.status(200).json({
            success: true,
            message: 'Restaurant owner Fetched successfully',
            Total: list.length,
            data: list
        });
    } catch (error) {
        console.error('Error fetching list of restaurant owner', error);
        return res.status(500).json({
            success: false,
            message: 'Something went wrong',
            Error: error.message
        });
    }
};

exports.getAllRestaurantByAdmin = async (req, res) => {
    try {
        const user_id = req.user.id;
        const { search = '', type = '' } = req.body;

        let restaurants = await adminModel.findAllRest(user_id, search.trim(), type.trim());

        // If no match, show no matching restaurants found
        if (!restaurants.length) {
            restaurants = await adminModel.findAllRest(user_id, '', '');
            const list = restaurants;
            return res.status(404).json({
                success: false,
                message: 'No matching restaurants found.',
            });
        }

        const formatted = restaurants.map((r) => ({
            id: r.id,
            name: r.name,
            phone: r.phone,
            isFavorite: r.isFavorite ? 1 : 0,
            deliverey_time: `${r.estimated_delivery_time}-${r.estimated_delivery_time + 5} mins`,
            offer: r.discount ? `Flat ${r.discount}% off.` : null,
            rating: Number(r.avg_rating).toFixed(1),
            rating_count: r.rating_count,
            city: r.city || r.address?.split(',').pop()?.trim() || '',
            status: r.status,
            address: r.address,
            image: fullUrl(r.image)
        }));

        res.status(200).json({
            success: true,
            message: 'Restaurants Fetched Successfully',
            data: formatted
        });
    } catch (err) {
        console.error('Error fetching restaurants:', err);
        res.status(500).json({
            success: false,
            message: 'Error fetching restaurants',
            error: err.message
        });
    }
};
