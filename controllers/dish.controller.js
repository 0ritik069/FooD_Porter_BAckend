const Dish = require('../models/dish.model');
const pool = require('../config/db');
require('dotenv').config();
// const BASE_URL = process.env.BASE_URL;
const baseUrl = `${process.env.BASE_URL}/uploads/dishes/`;

// Helper function to format image URL
const formatImage = (image) => image ? baseUrl + image : null;

exports.createDish = async (req, res) => {
  try {
    const { name, description, price, category_id } = req.body;

    if (!name || !price || !category_id) {
      return res.status(400).json({
        success: false,
        message: 'Name, price, and category_id are required',
      });
    }

    const [[restaurant]] = await pool.query(
      'SELECT id FROM restaurants WHERE owner_user_id = ?',
      [req.user.id]
    );

    if (!restaurant) {
      return res.status(400).json({
        success: false,
        message: 'Restaurant not found for this user.',
      });
    }

    const image = req.file ? req.file.filename : null;

    const id = await Dish.create({
      name,
      description,
      price,
      image,
      category_id,
      restaurant_id: restaurant.id,
    });
    return res.status(201).json({
      success: true,
      message: 'Dish created successfully',
      data: {
        id,
        name,
        description,
        price,
        image: formatImage(image),
        category_id,
        restaurant_id: restaurant.id,
      },
    });

  } catch (error) {
    console.error('Error creating dishes', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

exports.getAllDishes = async (req, res) => {
  try {
    const dishes = await Dish.findAll();
    res.status(200).json({
      success: true,
      message: 'All dishes fetched successfully',
      data: dishes,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

exports.getDishById = async (req, res) => {
  try {
    const dish = await Dish.findById(req.params.id);
    if (!dish) {
      return res.status(404).json({
        success: false,
        message: 'Dish not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Dish fetched successfully',
      data: dish,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

exports.updateDish = async (req, res) => {
  try {
    const dishId = req.params.id;
    const { name, description, price, category_id, is_available } = req.body;
    const image = req.file ? req.file.filename : null;

    const updateData = {
      name,
      description,
      price,
      category_id,
      is_available: typeof is_available !== 'undefined' ? is_available : true,
      image
    };

    await Dish.update(dishId, updateData);

    res.status(200).json({
      success: true,
      message: 'Dish updated successfully',
      data: {
        id: dishId,
        ...updateData,
        image: formatImage(image),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
    });
  }
};

exports.deleteDish = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Dish ID is required"
      });
    }

    const result = await Dish.deleteDishWithAddons(id);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Dish not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dish and related addons deleted successfully"
    });
  } catch (err) {
    console.error("Error deleting dish", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message
    });
  }
};

exports.getDishesByCategoryId = async (req, res) => {
  try {
    const { category_id } = req.params;
    const dishes = await Dish.findByCategoryId(category_id);

    if (!dishes.length) {
      return res.status(404).json({
        success: false,
        message: "No dishes found in this category",
      });
    }

    res.status(200).json({
      success: true,
      message: "Dishes fetched successfully",
      data: dishes,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

exports.getDishesByRestaurantId = async (req, res) => {
  try {
    const { restaurant_id } = req.params;
    const user_id = req.user.id;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        message: 'User Id is required'
      });
    }

    const dishes = await Dish.findByRestaurantId(restaurant_id, user_id);

    return res.status(200).json({
      success: true,
      message: "Dishes fetched successfully",
      data: dishes,
    });
  } catch (error) {
    console.error('Error fetching dishes:', error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

exports.getDishesByCategoryAndRestaurant = async (req, res) => {
  try {
    const { category_id, restaurant_id } = req.params;
    const user_id = req.user?.id || 0;

    const dishes = await Dish.findByCategoryAndRestaurant(category_id, restaurant_id, user_id);

    // if (!dishes.length) {
    //   return res.status(404).json({
    //     success: false,
    //     message: "No dishes found for this category and restaurant",
    //   });
    // }

    return res.status(200).json({
      success: true,
      message: "Dishes fetched successfully",
      deal: 'Deal of the day starting Rs.149 only',
      data: dishes,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

exports.getRelatedDishes = async (req, res) => {
  try {
    const { id } = req.params;
    const sections = await Dish.findRelatedSections(id);

    if (!sections.length) {
      return res.status(404).json({
        success: false,
        message: "No related dishes found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Related dishes fetched successfully",
      data: sections,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message,
    });
  }
};

exports.getLowestDishes = async (req, res) => {
  try {
    const dishes = await Dish.getDishesUnder200();
    if (!dishes || dishes.affectedRows === 0) {
      return res.status(400).json({
        success: false,
        message: 'Dishes Not Available under 200'
      });
    }
    const updatedResults = dishes.map(dish => {
      return {
        ...dish,
        image: dish.image
          ? `${baseUrl}${dish.image}`
          : null
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Dishes Under 200',
      Data: updatedResults
    });

  } catch (error) {
    console.error('Filter Lowest Dishes Error', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.getHighRatedDishes = async (req, res) => {
  try {
    const ratings = await Dish.getHighRatedDishes();
    if (!ratings || ratings.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Dishes Not Found'
      });
    }
    const updatedResults = ratings.map(dish => {
      return {
        ...dish,
        image: dish.image
          ? `${baseUrl}${dish.image}`
          : null
      };
    });

    return res.status(200).json({
      success: true,
      message: 'High-Rated Dishes',
      Data: updatedResults
    });

  } catch (error) {
    console.error('Fetching High-Rated Dishes', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.getFastDelivaryDishes = async (req, res) => {
  try {
    const fastDelivary = await Dish.getFastDelivaryDishes();
    if (!fastDelivary || fastDelivary.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Dishes Not Found'
      });
    }

    const updatedResults = fastDelivary.map(dish => {
      return {
        ...dish,
        image: dish.image
          ? `${baseUrl}${dish.image}`
          : null
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Fast-Delivary Dishes',
      Data: updatedResults
    });

  } catch (error) {
    console.error('Fetching Fast-Delivary Dishes', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.getCategoryList = async (req, res) => {
  try {
    const list = await Dish.getCategoriesList();

    if (!list || list.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Categories not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Category fetched successfully',
      data: list
    });

  } catch (error) {
    console.error('Error fetching categories list', error);
    return res.status(500).json({
      success: false,
      message: 'Error Fetching categories list'
    });
  }
};

exports.updateDishAvailable = async (req, res) => {
  try {
    const { id, availability } = req.body;

    if (!id || availability === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Id and availability are required'
      });
    }

    const updated = await Dish.updateDishAvailability(id, availability);

    if (!updated || updated.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Dish not available'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Dish availability updated successfully'
    });

  } catch (error) {
    console.error('Error updating dish availability', error);
    return res.status(500).json({
      success: false,
      message: 'Error updating dish availability'
    });
  }
};

exports.getDishByIdForOwner = async (req, res) => {
  try {
    const { dishId } = req.params;
    const ownerId = req.user.id;

    const [dish] = await pool.query(`
            SELECT d.*, r.owner_user_id, r.name as restaurantName
            FROM dishes d
            JOIN restaurants r ON d.restaurant_id = r.id
            WHERE d.id = ? AND r.owner_user_id = ?
        `, [dishId, ownerId]);

    if (!dish.length) {
      return res.status(404).json({
        success: false,
        message: "Dish not exists or not linked with your restaurant"
      });
    }

    const dishData = dish[0];
    const imageUrls = dishData.image
      ? dishData.image.split(",").map(img => `${process.env.BASE_URL}/uploads/dishes/${img}`)
      : [];

    return res.status(200).json({
      success: true,
      message: "Dish fetched successfully",
      data: {
        id: dishData.id,
        name: dishData.name,
        price: dishData.price,
        description: dishData.description,
        restaurantId: dishData.restaurantId,
        restaurantName: dishData.restaurantName,
        images: imageUrls
      }
    });

  } catch (error) {
    console.error("Get Dish Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};
