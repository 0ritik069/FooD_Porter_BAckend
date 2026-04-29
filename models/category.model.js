const pool = require('../config/db');

const Category = {
  create: async ({ name, restaurant_id, image }) => {
    const [result] = await pool.query(
      'INSERT INTO categories (name, restaurant_id, image) VALUES (?, ?, ?)',
      [name, restaurant_id, image]
    );
    return result.insertId;
  },

  findAll: async () => {
    const [rows] = await pool.query(`
    SELECT 
    c.id, 
    c.name, 
    c.image, 
    CONCAT(MIN(r.estimated_delivery_time), '-', MIN(r.estimated_delivery_time) + 5, ' mins') AS delivery_time_range
    FROM 
    categories c
    JOIN 
    dishes d ON d.category_id = c.id
    JOIN 
    restaurants r ON d.restaurant_id = r.id
    GROUP BY 
    c.id, c.name, c.image;`);
    return rows;
  },

  findByRestaurantId: async (restaurant_id) => {
    const [rows] = await pool.query('SELECT * FROM categories WHERE restaurant_id = ?', [restaurant_id]);
    return rows;
  },

  findByCategoryId: async (id) => {
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    return rows[0];
  },

  update: async (id, { name, image }) => {
    await pool.query(
      'UPDATE categories SET name = ?, image = ? WHERE id = ?',
      [name, image, id]
    );
  },

  delete: async (id) => {
    await pool.query('DELETE FROM categories WHERE id = ?', [id]);
  },

  findRestaurantsByCategoryName: async (categoryName, user_id) => {
    const [rows] = await pool.query(`
    SELECT 
      r.id,    
      r.name,
      r.image,
      r.address,
      r.rating,
      r.discount,
      CONCAT(CAST(r.estimated_delivery_time AS CHAR), '-', CAST(r.estimated_delivery_time + 5 AS CHAR)) AS estimated_delivery_time,
      MIN(d.price) AS starting_price,
      CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS isFavorite
    FROM categories c
    JOIN dishes d ON d.category_id = c.id
    JOIN restaurants r ON d.restaurant_id = r.id
    LEFT JOIN favorites f ON f.restaurant_id = r.id AND f.user_id = ? AND f.deleted = 0
    WHERE c.name = ?
    GROUP BY r.id, r.name, r.image, r.address, r.rating, r.discount, r.estimated_delivery_time, f.id;
  `, [user_id, categoryName]);

    return rows;
  }

};

module.exports = Category;
