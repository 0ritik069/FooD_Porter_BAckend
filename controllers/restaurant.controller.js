const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const Restaurant = require('../models/restaurant.model');
const User = require('../models/user.model');
const BASE_URL = process.env.BASE_URL;
const IMAGE_BASE_PATH = `${BASE_URL}/uploads/restaurants/`;
const DISH_IMAGE = `${BASE_URL}/uploads/dishes/`
const { Op } = require('sequelize');
const pool = require('../config/db');
const { body } = require('express-validator');

const fullUrl = (filename) => (filename ? IMAGE_BASE_PATH + filename : null);
const dishUrl = (filename) => (filename ? DISH_IMAGE + filename : null);


exports.createRestaurant = async (req, res) => {
  try {
    const { name, address, phone, ownerName, latitude, longitude } = req.body;

    const imageFilename = req.file ? req.file.filename : null;

    const id = await Restaurant.create({
      name,
      address,
      phone,
      image: imageFilename,
      ownerName,
      latitude,
      longitude
    });
    return res.status(201).json({
      success: true,
      message: 'Restaurant created successfully',
      data: {
        id,
        name,
        address,
        phone,
        image: fullUrl(imageFilename),
        ownerName,
        latitude,
        longitude
      }
    });
  } catch (err) {
    console.error('Error creating restaurant', err);
    res.status(500).json({
      success: false,
      message: 'Error creating restaurant',
      error: err.message
    });
  }
};

exports.getAllRestaurants = async (req, res) => {
  try {
    const user_id = req.user.id;
    const { search = '', type = '' } = req.body;

    let restaurants = await Restaurant.findAll(user_id, search.trim(), type.trim());

    // If no match, show no matching restaurants found
    if (!restaurants.length) {
      restaurants = await Restaurant.findAll(user_id, '', '');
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


exports.getRestaurantById = async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    restaurant.image = fullUrl(restaurant.image);

    res.status(200).json({
      success: true,
      message: 'Restaurant fetched successfully',
      data: restaurant
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Error fetching restaurant',
      error: err.message
    });
  }
};


exports.updateRestaurant = async (req, res) => {
  try {
    const { name, address, phone, ownerName, latitude, longitude } = req.body;
    const imageFilename = req.file ? req.file.filename : undefined;

    await Restaurant.update(req.params.id, {
      name,
      address,
      phone,
      image: imageFilename,
      ownerName,
      latitude,
      longitude
    });

    const updated = await Restaurant.findById(req.params.id);
    if (updated) updated.image = fullUrl(updated.image);

    res.status(200).json({
      success: true,
      message: 'Restaurant updated successfully',
    });
  } catch (err) {
    console.log('Error updating restaurant', err);
    res.status(500).json({
      success: false,
      message: 'Error updating restaurant',
      error: err.message
    });
  }
};

exports.deleteRestaurant = async (req, res) => {
  try {
    const id = req.params.id;
    const restaurant = await Restaurant.delete(id);

    if (restaurant.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Restaurant deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting restaurant', error);
    return res.status(500).json({
      success: false,
      message: 'Error deleting restaurant',
      Error: error.message
    });
  }
};

exports.getRestaurantDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurant = await Restaurant.getRestaurantDetails(id);

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant details not found"
      });
    }

    const ownerImageUrl = restaurant.ownerImage
      ? `${process.env.BASE_URL}/uploads/restaurants/${restaurant.ownerImage}`
      : null;

    return res.status(200).json({
      success: true,
      message: 'Restaurant details fetched successfully',
      data: {
        ...restaurant,
        ownerImage: ownerImageUrl
      }
    });

  } catch (err) {
    console.error("Error fetching restaurant details:", err);
    res.status(500).json({
      success: false,
      message: "Something went wrong",
      error: err.message
    });
  }
};

exports.assignOwner = async (req, res) => {
  try {
    const { ownerId, restaurantId } = req.body;

    if (!ownerId || !restaurantId) {
      return res.status(400).json({
        success: false,
        message: "ownerId and restaurantId are required"
      });
    }

    const alreadyAssigned = await Restaurant.checkOwnerAssigned(ownerId);
    if (alreadyAssigned) {
      return res.status(400).json({
        success: false,
        message: "Owner already assigned for a restaurant"
      });
    }

    const result = await Restaurant.assignOwner(ownerId, restaurantId);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found or owner not assigned"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Owner assigned successfully"
    });

  } catch (err) {
    console.error("Error assigning owner:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message
    });
  }
};

exports.getFilteredRestaurants = async (req, res) => {
  try {
    const { type } = req.body;
    const list = await Restaurant.getFilteredRestaurants(type);

    const formatted = list.map((r) => ({
      ...r,
      image: fullUrl(r.image)
    }));

    res.status(200).json({
      success: true,
      message: `Filtered restaurants by type: ${type || 'all'}`,
      data: formatted
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
};

exports.createRestaurantByAdmin = async (req, res) => {
  try {
    const { name, ownerName, email, password, phone, address } = req.body;

    const exists = await User.findOne({ where: { email } });
    if (exists) return res.status(400).json({ message: 'Email already exists' });

    const hashed = await bcrypt.hash(password, 10);


    const newUser = await User.create({
      email,
      password: hashed,
      role: 'restaurant'
    });


    const imageFilename = req.file ? req.file.filename : null;

    const newRestaurant = await Restaurant.create({
      name,
      ownerName,
      phone,
      address,
      status: 'pending',
      userId: newUser.id,
      image: imageFilename
    });

    res.status(201).json({
      success: true,
      message: 'Restaurant created successfully',
      data: {
        ...newRestaurant.dataValues,
        image: fullUrl(imageFilename)
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};



exports.updateRestaurantStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    // validate
    if (!["open", "closed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be "open" or "closed".',
      });
    }

    const updated = await Restaurant.updateRestStatus(id, status);

    if (updated === 0) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found or status not changed',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Restaurant status updated successfully',
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Error updating restaurant status',
      error: err.message,
    });
  }
};

exports.getRestaurants = async (req, res) => {
  try {
    const { search = '' } = req.body;
    const { type = '' } = req.query;

    const restaurants = await Restaurant.getFilterRestaurants(search, type);

    if (search.trim() && restaurants.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant Not Found',
        data: []
      });
    }

    const formatted = restaurants.map((r) => ({
      id: r.id,
      name: r.name,
      ownerName: r.ownerName,
      phone: r.phone,
      city: r.city || r.address?.split(',').pop()?.trim() || '',
      status: r.status,
      image: fullUrl(r.image)
    }));

    res.status(200).json({
      success: true,
      message: `Restaurants fetched successfully${type ? ` (type: ${type})` : ''}`,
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

exports.filterRestaurants = async (req, res) => {
  try {
    const {
      status,
      min_rating,
      pickup_available,
      has_discount,
      new_only
    } = req.query;

    const filters = {
      status,
      min_rating: parseFloat(min_rating) || 0,
      pickup_available: pickup_available === '1',
      has_discount: has_discount === '1',
      new_only: new_only === '1'
    };

    const results = await Restaurant.filterNewRestaurants(filters);

    if (!results || results.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Restaurants Not Found'
      });
    }

    const updatedResults = results.map(restaurant => {
      return {
        ...restaurant,
        image: restaurant.image
          ? `${IMAGE_BASE_PATH}${restaurant.image}`
          : null
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Restaurants Filter Successfully',
      data: updatedResults
    });
  } catch (error) {
    console.error('Filter Restaurant Error', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.filterRestaurantsOnRatings = async (req, res) => {
  try {
    const ratings = await Restaurant.getRestaurantsOnRatings();
    if (!ratings) {
      return res.status(404).json({
        success: false,
        message: 'Restaurants Not Found'
      });
    }

    const updatedResults = ratings.map(restaurant => {
      return {
        ...restaurant,
        image: restaurant.image
          ? `${IMAGE_BASE_PATH}${restaurant.image}`
          : null
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Restaurants with Ratings 4+',
      Data: updatedResults
    });

  } catch (error) {
    console.error('Fetching Restaurants Error', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.toggleFavorite = async (req, res) => {
  try {
    const user_id = req.user.id;
    const { restaurant_id } = req.body;

    if (!restaurant_id) {
      return res.status(400).json({
        success: false,
        message: "restaurant_id is required"
      });
    }

    const isFavorite = await Restaurant.isFavorite(user_id, restaurant_id);

    if (isFavorite) {
      await Restaurant.softRemove(user_id, restaurant_id);
      return res.json({
        success: true,
        message: "Restaurant removed from favorites"
      });
    } else {
      await Restaurant.add(user_id, restaurant_id);
      return res.json({
        success: true,
        message: "Restaurant added to favorites"
      });
    }

  } catch (error) {
    console.error("Error toggling favorite:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

exports.getFavorites = async (req, res) => {
  try {
    const user_id = req.user.id;
    const favorites = await Restaurant.getUserFavorites(user_id);

    return res.json({
      success: true,
      message: "Favorites fetched successfully",
      Total: favorites.length,
      data: favorites
    });
  } catch (error) {
    console.error("Error fetching favorites:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

exports.search = async (req, res) => {
  try {
    const user_id = req.user.id;
    const {
      keyword = '',
      min_price,
      max_price,
      min_rating,
      delivery_time
    } = req.body;

    const filters = {
      keyword: keyword.trim(),
      min_price: parseFloat(min_price),
      max_price: parseFloat(max_price),
      min_rating: parseFloat(min_rating),
      delivery_time: parseInt(delivery_time)
    };

    const combinedResults = await Restaurant.searchRestaurantsAndDishes(user_id, filters);

    return res.status(200).json({
      success: true,
      message: 'Search results fetched successfully.',
      data: combinedResults
    });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({
      success: false,
      message: 'Error searching result',
      error: err.message
    });
  }
};


exports.getSearchDetails = async (req, res) => {
  try {
    const { id, type } = req.body;

    if (!id || !type) {
      return res.status(400).json({ success: false, message: "id and type are required" });
    }

    let data;

    if (type === "restaurant") {
      const [restaurant] = await pool.query(
        `SELECT id, name, address, phone, image, CONCAT('Flat ', discount, '% off') as offer, estimated_delivery_time as delivery_time
         FROM restaurants WHERE id = ? AND status = 'open'`,
        [id]
      );

      if (!restaurant.length) {
        return res.status(404).json({ success: false, message: "Restaurant not found" });
      }

      const [dishes] = await pool.query(
        `SELECT id, name, price, image 
         FROM dishes WHERE restaurant_id = ?`,
        [id]
      );

      data = {
        ...restaurant[0],
        image: fullUrl(restaurant[0].image),
        delivery_time: `${restaurant[0].delivery_time}-${restaurant[0].delivery_time + 5} mins`,
        dishes: dishes.map(d => ({
          id: d.id,
          name: d.name,
          price: d.price,
          image: dishUrl(d.image)
        }))
      };

    } else if (type === "dish") {
      const [dish] = await pool.query(
        `SELECT d.id, d.name, d.price, d.image, 
                r.id AS restaurant_id, r.name AS restaurant_name, r.image AS restaurant_image,
                r.address as restaurant_address, r.phone as restaurantPhone,
                r.estimated_delivery_time as delivery_time,
                CONCAT('Flat ', r.discount, '% off') as discount
         FROM dishes d
         JOIN restaurants r ON d.restaurant_id = r.id
         WHERE d.id = ?`,
        [id]
      );

      if (!dish.length) {
        return res.status(404).json({ success: false, message: "Dish not found" });
      }

      data = {
        id: dish[0].id,
        name: dish[0].name,
        price: dish[0].price,
        image: dishUrl(dish[0].image),
        restaurant: {
          id: dish[0].restaurant_id,
          name: dish[0].restaurant_name,
          address: dish[0].restaurant_address,
          phone: dish[0].restaurantPhone,
          offer: dish[0].discount,
          delivery_time: `${dish[0].delivery_time}-${dish[0].delivery_time + 5} mins`,
          image: fullUrl(dish[0].restaurant_image)
        }
      };
    } else {
      return res.status(400).json({ success: false, message: "Invalid type" });
    }

    return res.status(200).json({
      success: true,
      message: "Details fetched successfully",
      data
    });

  } catch (err) {
    console.error("Search details error:", err);
    res.status(500).json({
      success: false,
      message: "Error fetching details",
      error: err.message
    });
  }
};


exports.getRestProfile = async (req, res) => {
  try {
    const id = req.user.id;
    const profile = await Restaurant.getRestaurantProfile(id);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant profile not found.'
      });
    }

    // Format the profile data and create the image URL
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
      image_url: profile.profile_Image ? `${process.env.BASE_URL}/uploads/restaurants/${profile.profile_Image}` : null
    };

    // Remove the original 'profile_Image' key
    delete formattedProfile.profile_Image;

    return res.status(200).json({
      success: true,
      message: 'Restaurant profile fetched',
      data: formattedProfile
    });

  } catch (error) {
    console.error('Error fetching restaurant profile:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching restaurant profile:'
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const id = req.user.id;
    const profileData = req.body || {};

    // Handle image upload
    if (req.file) {
      const [rows] = await pool.execute(
        `SELECT profile_Image FROM users WHERE id = ? AND role = 'restaurant'`,
        [id]
      );

      if (rows.length > 0 && rows[0].profile_Image) {
        const oldImagePath = path.join(__dirname, '..', 'uploads', 'restaurants', rows[0].profile_Image);

        fs.unlink(oldImagePath, (err) => {
          if (err) {
            console.warn('Old image not found or already deleted:', err.message);
          } else {
            console.log('Old image deleted:', rows[0].profile_Image);
          }
        });
      }

      profileData.profile_Image = req.file.filename;
    }

    // Prevent updating sensitive data
    delete profileData.id;
    delete profileData.email;
    delete profileData.role;

    const result = await Restaurant.updateRestProfile(id, profileData);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant profile not found or no changes made.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.'
    });

  } catch (error) {
    console.error('Error updating restaurant profile', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating restaurant profile'
    });
  }
};


exports.getProductsByRestaurant = async (req, res) => {
  try {
    const id = req.user.id;
    const { search } = req.body;
    const { is_available, isTrending, limit = 20, offset = 0 } = req.query;

    const products = await Restaurant.getProductsByRestaurant({
      restaurantId: id,
      search,
      is_available,
      isTrending,
      limit,
      offset
    });

    const formattedProducts = products.map(row => ({
      ...row,
      image_url: row.image ? `${process.env.BASE_URL}/uploads/dishes/${row.image}` : null
    }));

    return res.json({
      success: true,
      total: formattedProducts.length,
      products: formattedProducts
    });
  } catch (error) {
    console.error("Get Products Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching products"
    });
  }
};


exports.requestWithdraw = async (req, res) => {
  try {
    const restaurantId = req.user?.id;
    const { amount, bankName, accountNumber } = req.body;

    if (!amount || !bankName || !accountNumber) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const balance = await Restaurant.getAvailableBalance(restaurantId);

    if (amount < 500) {
      return res.status(400).json({ success: false, message: "Minimum withdrawal is ₹500" });
    }
    if (amount > 20000) {
      return res.status(400).json({ success: false, message: "Maximum withdrawal is ₹20,000" });
    }
    if (amount > balance) {
      return res.status(400).json({ success: false, message: "Insufficient balance" });
    }

    const requestId = await Restaurant.createWithdrawRequest({ restaurantId, amount, bankName, accountNumber });

    return res.status(201).json({
      success: true,
      message: "Withdrawal request submitted successfully",
      data: { requestId, amount, status: "Pending" }
    });
  } catch (err) {
    console.error("Error in requestWithdraw:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.getMyWithdrawRequests = async (req, res) => {
  try {
    const restaurantId = req.user?.id;
    const requests = await Restaurant.getRequestsByRestaurant(restaurantId);

    return res.status(200).json({
      success: true,
      message: 'Withdraw request fetched successfully',
      data: requests
    });

  } catch (err) {
    console.error("Error fetching withdraw requests:", err);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

exports.getBalance = async (req, res) => {
  try {
    const restaurantId = req.user?.id;
    const balance = await Restaurant.getAvailableBalance(restaurantId);

    return res.status(200).json({
      success: true,
      message: 'Balance fetched successfully',
      available_balance: balance
    });

  } catch (err) {
    console.error("Error fetching balance:", err);
    return res.status(500).json({
      success: false,
      message: "Error fetching balance:"
    });
  }
};

exports.updateWithdrawStatus = async (req, res) => {
  try {
    const { id, status } = req.body;

    if (!id || !status) {
      return res.status(400).json({
        success: false,
        message: 'ID and Status is required'
      });
    }

    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status"
      });
    }

    await Restaurant.updateStatus(id, status);

    return res.status(200).json({
      success: true,
      message: `Withdrawal request ${status}`
    });

  } catch (err) {
    console.error("Error updating withdraw status:", err);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

exports.getDriverList = async (req, res) => {
  try {
    const drivers = await Restaurant.driverList();

    return res.status(200).json({
      success: true,
      message: 'Driver list fetched successfully',
      Total: drivers.length,
      data: drivers
    });

  } catch (error) {
    console.error('Error fetching driver list', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching driver list'
    });
  }
};

exports.getRestaurantDashboard = async (req, res) => {
  try {
    const ownerId = req.user?.id;
    const { type } = req.query;

    if (!ownerId) {
      return res.status(400).json({
        success: false,
        message: "Owner ID is missing"
      });
    }

    const dashboardData = await Restaurant.getDashboardData(ownerId, type);

    if (!dashboardData) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully",
      data: dashboardData
    });

  } catch (error) {
    console.error("Dashboard API Error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching dashboard data",
      error: error.message
    });
  }
};
