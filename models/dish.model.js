const pool = require("../config/db");
require('dotenv').config();
const baseUrl = `${process.env.BASE_URL}/uploads/dishes/`;

const decorateImage = (row) => ({
  ...row,
  image: row.image ? baseUrl + row.image : null
});

const Dish = {
  create: async ({ name, description, price, image, category_id, restaurant_id }) => {
    const [result] = await pool.query(
      `INSERT INTO dishes
       (name, description, price, image, category_id, restaurant_id)
       VALUES (?,?,?,?,?,?)`,
      [name, description, price, image, category_id, restaurant_id]
    );
    return result.insertId;
  },

  findAll: async () => {
    const [rows] = await pool.query("SELECT * FROM dishes");
    return rows.map(decorateImage);
  },

  findById: async (id) => {
    const [[row]] = await pool.query("SELECT * FROM dishes WHERE id = ?", [id]);
    return row ? decorateImage(row) : null;
  },

  update: async (id, data) => {
    const { name, description, price, image, is_available, category_id } = data;
    await pool.query(
      `UPDATE dishes
       SET name=?, description=?, price=?, image=?, is_available=?, category_id=?
       WHERE id=?`,
      [name, description, price, image, is_available, category_id, id]
    );
  },

  deleteDishWithAddons: async (dishId) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Delete order_item_addons linked with addons of this dish
      await connection.query(`
      DELETE oia FROM order_item_addons oia
      JOIN addons a ON oia.addon_id = a.id
      JOIN addon_groups ag ON a.addon_group_id = ag.id
      WHERE ag.dish_id = ?;
    `, [dishId]);

      // 2. Delete addons linked to addon_groups of this dish
      await connection.query(`
      DELETE a FROM addons a
      JOIN addon_groups ag ON a.addon_group_id = ag.id
      WHERE ag.dish_id = ?;
    `, [dishId]);

      // 3. Delete addon_groups of this dish
      await connection.query(
        `DELETE FROM addon_groups WHERE dish_id = ?`,
        [dishId]
      );

      // 4. Delete the dish itself
      const [result] = await connection.query(
        `DELETE FROM dishes WHERE id = ?`,
        [dishId]
      );

      await connection.commit();
      return result;
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  },

  findByCategoryId: async (category_id) => {
    const [rows] = await pool.query(
      "SELECT * FROM dishes WHERE category_id = ?",
      [category_id]
    );
    return rows.map(decorateImage);
  },  // findByRestaurantId

  findByRestaurantId: async (restaurant_id, user_id) => {
    const [rows] = await pool.query(
      `SELECT 
       d.*, 
       r.rating, 
       r.discount AS offer,
       c.quantity
     FROM dishes d
     JOIN restaurants r ON d.restaurant_id = r.id
     LEFT JOIN carts c ON c.dish_id = d.id AND c.user_id = ?
     WHERE d.restaurant_id = ? and d.is_available = 1`,
      [user_id, restaurant_id]
    );

    return rows.map(row => {
      row.offer = row.offer ? `Flat ${row.offer} % off` : null;
      row.quantity = row.quantity || 0;
      return decorateImage(row);
    });
  },

  findByCategoryAndRestaurant: async (category_id, restaurant_id, user_id) => {
    const [rows] = await pool.query(
      `SELECT 
       d.*, 
       r.rating, 
       r.discount AS offer,
       c.quantity
     FROM dishes d
     JOIN restaurants r ON d.restaurant_id = r.id
     LEFT JOIN carts c ON c.dish_id = d.id AND c.user_id = ?
     WHERE d.category_id = ? AND d.restaurant_id = ?`,
      [user_id, category_id, restaurant_id]
    );

    return rows.map(row => {
      row.offer = row.offer ? `Flat ${row.offer} % off` : null;
      row.quantity = row.quantity || 0;
      return decorateImage(row);
    });
  },

  findRelatedDishes: async (dishId) => {
    const [[dish]] = await pool.query("SELECT * FROM dishes WHERE id = ?", [dishId]);
    if (!dish) return [];

    const [related] = await pool.query(
      "SELECT * FROM dishes WHERE category_id = ? AND id <> ? LIMIT 6",
      [dish.category_id, dishId]
    );
    return related.map(decorateImage);
  },

  findRelatedSections: async (dishId) => {
    const [[clicked]] = await pool.query(
      "SELECT category_id, restaurant_id FROM dishes WHERE id = ?",
      [dishId]
    );
    if (!clicked) return [];

    const [sameRest] = await pool.query(
      `SELECT * FROM dishes
       WHERE restaurant_id = ? AND category_id = ? AND id <> ?
       LIMIT 4`,
      [clicked.restaurant_id, clicked.category_id, dishId]
    );

    const [otherRest] = await pool.query(
      `SELECT * FROM dishes
       WHERE category_id = ? AND restaurant_id <> ? AND id <> ?
       LIMIT 4`,
      [clicked.category_id, clicked.restaurant_id, dishId]
    );

    const sections = [];
    if (sameRest.length) {
      sections.push({
        heading: "More From This Restaurant",
        dishes: sameRest.map(decorateImage)
      });
    }
    if (otherRest.length) {
      sections.push({
        heading: "Similar Dishes You May Like",
        dishes: otherRest.map(decorateImage)
      });
    }
    return sections;
  },

  getDishesUnder200: async () => {
    const [rows] = await pool.query(
      ` SELECT 
      d.id, d.name, d.description, d.price, d.image, d.isTrending, d.created_at,
      r.name AS restaurant_name, r.address AS restaurant_address, r.rating
    FROM dishes d
    JOIN restaurants r ON d.restaurant_id = r.id
    WHERE d.price < 200 AND d.is_available = 1
    ORDER BY d.price ASC`,
    );
    return rows;
  },

  getHighRatedDishes: async () => {
    const [rows] = await pool.query(
      `SELECT 
      d.id, d.name, d.description, d.price, d.image, d.isTrending, d.created_at,
      r.name AS restaurant_name, r.address AS restaurant_address, r.rating
    FROM dishes d
    JOIN restaurants r ON d.restaurant_id = r.id
    WHERE r.rating >= 4 AND d.is_available = 1
    ORDER BY r.rating DESC, d.price ASC`
    );
    return rows;
  },

  getFastDelivaryDishes: async () => {
    const [rows] = await pool.query(
      ` SELECT 
      d.id, d.name, d.description, d.price, d.image, d.isTrending, d.created_at,
      r.name AS restaurant_name, r.address AS restaurant_address, r.estimated_delivery_time
    FROM dishes d
    JOIN restaurants r ON d.restaurant_id = r.id
    WHERE r.estimated_delivery_time < 30 AND d.is_available = 1
    ORDER BY r.estimated_delivery_time ASC`
    );
    return rows;
  },

  getCategoriesList: async () => {
    const [rows] = await pool.query(
      `Select id, name from categories`
    );
    return rows;
  },

  updateDishAvailability: async (id, availability) => {
    const [result] = await pool.query(
      `UPDATE dishes SET is_available = ? WHERE id = ?`,
      [availability, id]
    );
    return result;
  }

};

module.exports = Dish;
