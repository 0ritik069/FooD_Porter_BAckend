const db = require('../config/db');
const bcrypt = require('bcryptjs');
const driverModel = require('../models/driver.model');
const baseUrl = `${process.env.BASE_URL}/uploads/drivers/`;
const formatImage = (profile_Image) => profile_Image ? baseUrl + profile_Image : null;


exports.driverSignup = async (req, res) => {
    try {
        const {
            firstName, lastName, email, password, phone,
            countryCode, address, vehicleNumber, licenseNumber, licenseExpiry
        } = req.body;

        const userExists = await driverModel.getUserByEmail(email);
        if (userExists) {
            return res.status(400).json({
                success: false,
                message: 'Email already exists! please use another email'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const profile_Image = req.file ? req.file.filename : null;

        const userId = await driverModel.createUser({
            firstName, lastName, email, password: hashedPassword,
            phone, countryCode, address, profile_Image
        });

        const driver = await driverModel.createDriver({
            userId, vehicleNumber, licenseNumber, licenseExpiry
        });

        return res.status(201).json({
            success: true,
            message: 'Driver registered successfully',
            Image: formatImage(profile_Image)
        });

    } catch (err) {
        console.error('Signup error:', err);
        return res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};


exports.getDriverProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const profile = await driverModel.getDriverProfile(userId);

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: 'Driver not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Profile fetched successfully',
            data: profile
        });
    } catch (error) {
        console.error('Get Driver Profile Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Get Driver Profile Error',
            Error: error.message
        });
    }
};


exports.updateDriverProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const existingProfile = await driverModel.getDriverProfile(userId);

        if (!existingProfile) {
            return res.status(404).json({ success: false, message: 'Driver not found' });
        }

        const {
            firstName, lastName, phone, countryCode, address,
            vehicleNumber, licenseNumber, licenseExpiry
        } = req.body;

        const updatedUserData = {
            firstName: firstName ?? existingProfile.firstName,
            lastName: lastName ?? existingProfile.lastName,
            phone: phone ?? existingProfile.phone,
            countryCode: countryCode ?? existingProfile.countryCode,
            address: address ?? existingProfile.address,
        };

        if (req.file) {
            updatedUserData.profile_Image = req.file.filename;
        }

        const updatedDriverData = {
            vehicleNumber: vehicleNumber ?? existingProfile.vehicleNumber,
            licenseNumber: licenseNumber ?? existingProfile.licenseNumber,
            licenseExpiry: licenseExpiry ?? existingProfile.licenseExpiry,
        };

        await driverModel.updateUser(userId, updatedUserData);
        await driverModel.updateDriver(existingProfile.driverId, updatedDriverData);

        return res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
        });

    } catch (error) {
        console.error('Update Driver Profile Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};


exports.approvedDriver = async (req, res) => {
    try {
        const { id, status } = req.body;

        if (typeof status === 'undefined') {
            return res.status(400).json({
                success: false,
                message: "status (0 or 1) is required"
            });
        }

        const result = await driverModel.updateApprovalStatus(id, status);

        if (!result || result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Driver not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: status === 1
                ? 'Driver approved successfully'
                : 'Driver rejected successfully'
        });

    } catch (error) {
        console.error('Driver approval error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error updating driver approval',
            error: error.message
        });
    }
};


exports.getAssignedOrdersForDriver = async (req, res) => {
    try {
        const driverId = req.user?.id;

        if (!driverId) {
            return res.status(400).json({
                success: false,
                message: "Driver ID is required"
            });
        }

        const ordersData = await driverModel.getAssignedOrdersByDriverId(driverId);

        if (!ordersData.length) {
            return res.status(404).json({
                success: false,
                message: "No assigned orders found"
            });
        }

        const orderMap = {};
        const ASSIGNED = [];
        const ONGOING = [];
        const COMPLETED = [];

        ordersData.forEach(row => {
            if (!orderMap[row.order_id]) {
                orderMap[row.order_id] = {
                    order_id: row.order_id,
                    user_id: row.user_id,
                    restaurant_id: row.restaurant_id,
                    restaurant_name: row.restaurant_name,
                    restaurant_image: row.restaurant_image,
                    total_amount: row.total_amount,
                    final_amount: row.final_amount,
                    delivery_address: row.delivery_address,
                    payment_method: row.payment_method,
                    date: new Date(row.created_at).toISOString().split("T")[0],
                    customer_first_name: row.customer_first_name,
                    customer_last_name: row.customer_last_name,
                    customer_phone: row.customer_phone,
                    pickup_address: row.pickup_address,
                    driver_status: row.driver_status,
                    dishes: []
                };

                // Group by status
                if (
                    (row.driver_status === 'Accepted')
                    && row.order_status === 'Confirmed'
                ) {
                    ASSIGNED.push(orderMap[row.order_id]);
                } else if (
                    (row.driver_status === 'Assigned' || row.driver_status === 'Accepted')
                    && (row.order_status === "On the way" || row.order_status === "Pick up")
                ) {
                    ONGOING.push(orderMap[row.order_id]);
                } else if (
                    row.order_status === "Delivered" || row.driver_status === "Completed"
                ) {
                    COMPLETED.push(orderMap[row.order_id]);
                }
            }

            orderMap[row.order_id].dishes.push({
                dish_id: row.dish_id,
                dish_name: row.dish_name,
                dish_image: row.dish_image,
                quantity: row.quantity,
                price: row.price,
                order_status: row.order_status
            });
        });

        return res.status(200).json({
            success: true,
            message: "Assigned orders fetched successfully",
            ASSIGNED,
            ONGOING,
            COMPLETED
        });

    } catch (error) {
        console.error("Error fetching assigned orders:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

exports.updateOrderStatus = async (req, res) => {
    try {
        const { orderId, status } = req.body;
        const userId = req.user.id;

        const allowedStatuses = ["Pick up", "On the way", "Delivered"];
        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Allowed: ${allowedStatuses.join(', ')}`
            });
        }

        const result = await driverModel.updateOrderItemStatus(orderId, userId, status);

        if (!result.success) {
            return res.status(404).json({
                success: false,
                message: result.message
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Order status updated successfully',
            affectedRows: result.affectedRows
        });

    } catch (error) {
        console.error('Error updating order status:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

exports.addDriverReview = async (req, res) => {
    try {
        const { orderId, driverId, rating, review } = req.body;
        const userId = req.user.id;

        if (rating < 1.0 || rating > 5.0) {
            return res.status(400).json({
                success: false,
                message: "Rating must be between 1.0 and 5.0"
            });
        }

        const orderValid = await driverModel.verifyOrderDelivery(orderId, driverId, userId);
        if (!orderValid) {
            return res.status(403).json({
                success: false,
                message: "You cannot review this driver."
            });
        }

        const exists = await driverModel.checkReviewExists(orderId, driverId, userId);
        if (exists) {
            return res.status(400).json({
                success: false,
                message: "You have already reviewed this driver for this order."
            });
        }

        const reviewId = await driverModel.createDriverReview(orderId, driverId, userId, rating, review);

        if (!reviewId) {
            return res.status(400).json({
                success: false,
                message: `Review can't added`
            });
        }
        return res.status(201).json({
            success: true,
            message: "Review added successfully.",
            reviewId
        });

    } catch (error) {
        console.error('Error adding reviews', error);
        return res.status(500).json({
            success: false,
            message: "Error adding reviews",
            Error: error.message
        });
    }
};

exports.getDriverReviews = async (req, res) => {
    try {
        const driverUserId = req.user.id;

        const reviews = await driverModel.getDriverReviews(driverUserId);

        if (!reviews || reviews.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Reviews not found'
            });
        }

        // Total ratings
        const totalRatings = reviews.length;

        // Average rating
        const averageRating = parseFloat(
            (reviews.reduce((sum, r) => sum + parseFloat(r.rating), 0) / totalRatings).toFixed(1)
        );

        // Rating distribution
        const ratingDistribution = {
            "Star_5": reviews.filter(r => Math.floor(r.rating) === 5).length,
            "Star_4": reviews.filter(r => Math.floor(r.rating) === 4).length,
            "Star_3": reviews.filter(r => Math.floor(r.rating) === 3).length,
            "Star_2": reviews.filter(r => Math.floor(r.rating) === 2).length,
            "Star_1": reviews.filter(r => Math.floor(r.rating) === 1).length
        };

        const formattedReviews = reviews.map(r => ({
            userName: `${r.firstName} ${r.lastName}`,
            profileImage: r.profile_Image ? `${process.env.BASE_URL}/uploads/customers/${r.profile_Image}` : null,
            rating: parseFloat(r.rating),
            date: r.created_at.toISOString().split('T')[0],
            review: r.review
        }));

        return res.status(200).json({
            success: true,
            message: 'Reviews fetched successfully',
            averageRating,
            totalRating: totalRatings,
            ratingDistribution,
            reviews: formattedReviews
        });

    } catch (error) {
        console.error('Error fetching reviews', error);
        return res.status(500).json({
            success: false,
            message: "Error fetching reviews"
        });
    }
};

exports.getDriverEarnings = async (req, res) => {
    try {
        const { filterType, startDate, endDate } = req.body; // 'today', 'week', 'month' or custom(with date)
        const driverUserId = req.user.id; // from token

        let dateCondition = "";

        // Filter Type Conditions
        if (filterType === "today") {
            dateCondition = "DATE(o.created_at) = CURDATE()";
        } else if (filterType === "week") {
            dateCondition = "YEARWEEK(o.created_at, 1) = YEARWEEK(CURDATE(), 1)";
        } else if (filterType === "month") {
            dateCondition = "YEAR(o.created_at) = YEAR(CURDATE()) AND MONTH(o.created_at) = MONTH(CURDATE())";
        } else if (filterType === "custom" && startDate && endDate) {
            dateCondition = `DATE(o.created_at) BETWEEN '${startDate}' AND '${endDate}'`;
        }

        // 1. Summary earnings (today/week/month/year)
        const [summary] = await db.query(`
            SELECT 
                SUM(CASE WHEN DATE(o.created_at) = CURDATE() THEN o.driver_earning ELSE 0 END) AS todayEarnings,
                SUM(CASE WHEN YEARWEEK(o.created_at, 1) = YEARWEEK(CURDATE(), 1) THEN o.driver_earning ELSE 0 END) AS weekEarnings,
                SUM(CASE WHEN YEAR(o.created_at) = YEAR(CURDATE()) AND MONTH(o.created_at) = MONTH(CURDATE()) THEN o.driver_earning ELSE 0 END) AS monthEarnings,
                SUM(CASE WHEN YEAR(o.created_at) = YEAR(CURDATE()) THEN o.driver_earning ELSE 0 END) AS yearEarnings
            FROM orders o
            JOIN drivers d ON o.driver_id = d.id
            WHERE d.userId = ?
        `, [driverUserId]);

        // 2. Filtered data (based on filterType or custom range)
        const [filterData] = await db.query(`
            SELECT COUNT(*) AS totalOrders, COALESCE(SUM(o.driver_earning), 0) AS totalEarnings
            FROM orders o
            JOIN drivers d ON o.driver_id = d.id
            WHERE d.userId = ? ${dateCondition ? `AND ${dateCondition}` : ""}
        `, [driverUserId]);

        // 3. Orders list (based on filterType or custom range)
        const [orders] = await db.query(`
            SELECT 
            o.id AS orderId,
            DATE_FORMAT(o.created_at, '%Y-%m-%d') AS date,
            o.driver_earning AS amount,
            'Delivered' AS status
            FROM orders o
            JOIN drivers d ON o.driver_id = d.id
            WHERE d.userId = ? 
            ${dateCondition ? `AND ${dateCondition}` : ""}
            AND NOT EXISTS (
            SELECT 1 
            FROM order_items oi 
            WHERE oi.order_id = o.id 
            AND oi.order_status <> 'Delivered'
            )
            ORDER BY o.created_at DESC;
        `, [driverUserId]);

        return res.status(200).json({
            success: true,
            message: 'Earnings fetched successfully',
            summary: summary[0],
            filterData: filterData[0],
            orders
        });

    } catch (err) {
        console.error('Error fetching earnings', err);
        res.status(500).json({
            success: false,
            message: "Error fetching earnings",
            Error: err.message
        });
    }
};


const { calculateDistance, calculateETA } = require("../utils/helper");

exports.getOrderRequest = async (req, res) => {
    try {
        const driverId = req.user.id;

        const order = await driverModel.getAssignedOrder(driverId);

        if (!order) {
            return res.status(200).json({
                success: true,
                hasNewOrder: false,
                message: 'No orders assigned yet'
            });
        }

        const customerAddress = await driverModel.getCustomerDefaultAddress(order.user_id);
        if (!customerAddress) {
            return res.status(404).json({
                success: false,
                message: "Customer default address not found"
            });
        }

        const distanceKm = calculateDistance(
            order.restLat,
            order.restLng,
            customerAddress.latitude,
            customerAddress.longitude
        );
        const etaMin = calculateETA(distanceKm);

        // Expire time (order created_at + 1 minutes for example)
        const expiresAt = new Date(new Date(order.created_at).getTime() + 1 * 60000);

        return res.status(200).json({
            success: true,
            message: 'Order request get successfully',
            hasNewOrder: true,
            request: {
                requestId: order.orderId.toString(36),
                orderId: order.orderId,
                earning: order.driver_earning,
                pickup: {
                    name: order.restaurantName,
                    address: order.restaurantAddress,
                    lat: order.restLat,
                    lng: order.restLng,
                },
                drop: {
                    address: `${customerAddress.address_line}, ${customerAddress.city}, ${customerAddress.state}, ${customerAddress.pincode}`,
                    lat: customerAddress.latitude,
                    lng: customerAddress.longitude,
                },
                distanceKm,
                etaMin,
                expireIn: expiresAt.toISOString(),
            },
        });
    } catch (error) {
        console.error("getOrderRequest Error:", error);
        return res.status(500).json({
            success: false,
            message: "Server Error",
        });
    }
};

exports.assignOrder = async (req, res) => {
    try {
        const { orderId, driverId } = req.body;

        if (!orderId || !driverId) {
            return res.status(400).json({
                success: false,
                message: "orderId and driverId are required"
            });
        }

        const driver = await driverModel.findDriverById(driverId);
        if (!driver) {
            return res.status(404).json({
                success: false,
                message: "Driver not found"
            });
        }
        if (driver.isApproved !== 1) {
            return res.status(400).json({
                success: false,
                message: "Driver is not approved"
            });
        }

        const order = await driverModel.findOrderById(orderId);
        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        await driverModel.assignOrderToDriver(orderId, driverId);

        setTimeout(async () => {
            await driverModel.autoCancelOrder(orderId);
        }, 60000);

        return res.status(200).json({
            success: true,
            message: "Order assigned to driver"
        });
    } catch (error) {
        console.error('Error while assigning to driver', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

exports.driverRespond = async (req, res) => {
    try {
        const { orderId, response } = req.body;

        if (!["Accepted", "Declined"].includes(response)) {
            return res.status(400).json({
                success: false,
                message: "Invalid response"
            });
        }

        await driverModel.updateDriverResponse(orderId, response);

        return res.status(200).json({
            success: true,
            message: `Order ${response}`
        });
    } catch (error) {
        console.error('Error while responding order', error);
        res.status(500).json({
            success: false,
            message: 'Error while responding order',
            error: error.message
        });
    }
};

exports.updateLocation = async (req, res) => {
    try {
        const userId = req.user.id;
        const { latitude, longitude } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({
                success: false,
                message: "latitude and longitude are required"
            });
        }

        const updated = await driverModel.updateLocation(userId, latitude, longitude);

        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Driver not found"
            });
        }

        return res.json({
            success: true,
            message: "Driver location updated successfully"
        });

    } catch (error) {
        console.error("Error in updateLocation:", error);
        return res.status(500).json({
            success: false,
            message: "Server Error"
        });
    }
};
