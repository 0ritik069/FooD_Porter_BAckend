const pool = require('../config/db');

module.exports = {
    searchDishes: async (keyword) => {
        const [rows] = await pool.query(`
      SELECT id, name, description, price, image, restaurant_id
      FROM dishes
      WHERE name LIKE ? AND is_available = 1
    `, [`%${keyword}%`]);
        return rows;
    },

    searchRestaurants: async (keyword) => {
        const [rows] = await pool.query(`
      SELECT id, name, address, rating, discount, image, status
      FROM restaurants
      WHERE name LIKE ? AND status = 'open'
    `, [`%${keyword}%`]);
        return rows;
    }
};
