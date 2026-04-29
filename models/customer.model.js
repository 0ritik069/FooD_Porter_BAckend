// models/user.model.js
const pool = require('../config/db');
require('dotenv').config();
const baseUrl = process.env.BASE_URL;
const imagePath = 'uploads/customers';

const User = {

  getAll: async () => {
    const [rows] = await pool.query(
      `SELECT id, firstName, lastName, email, role, phone, countryCode, address, profile_image
       FROM users
       WHERE role = 'customer'`
    );
    return rows;
  },


  getById: async (id) => {
    const [[row]] = await pool.query(
      `SELECT firstName, lastName, email, role, profile_image, phone, countryCode, address
       FROM users WHERE id = ? AND role = "customer"`,
      [id]
    );
    return row;
  },


  create: async ({
    firstName,
    lastName,
    email,
    passwordHash,
    phone,
    countryCode,
    address,
    profile_image
  }) => {
    const [res] = await pool.query(
      `INSERT INTO users
        (firstName, lastName, email, password, role, phone, countryCode, address, profile_image)
       VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, ?)`,
      [firstName, lastName, email, passwordHash, phone, countryCode, address, profile_image]
    );
    return res;
  },

  findById: async (id) => {
    const [rows] = await pool.query(
      "SELECT * FROM users WHERE id = ? AND role = 'customer'",
      [id]
    );
    return rows[0];
  },

  update: async (
    id,
    { firstName, lastName, email, phone, countryCode, address, profile_image }
  ) => {
    await pool.query(
      `UPDATE users
         SET firstName = ?, lastName = ?, email = ?, phone = ?, countryCode = ?, address = ?, profile_image = ?
       WHERE id = ? AND role = 'customer'`,
      [firstName, lastName, email, phone, countryCode, address, profile_image, id]
    );
  },

  delete: async (id) => {
    await pool.query('DELETE FROM users WHERE id = ? AND role = "customer"', [id]);
  },

  checkExistingEmail: async (email) => {
    const [rows] = await pool.query(
      `SELECT id FROM users WHERE email = ?`,
      [email]
    );
    return rows.length > 0;
  },

  checkExistingUser: async (id) => {
    const [rows] = await pool.query(
      `SELECT * FROM users WHERE id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  customerProfile: async (id) => {
    const [rows] = await pool.query(`
    SELECT firstName, lastName, email, profile_image, phone, countryCode, address 
    FROM users 
    WHERE id = ?`,
      [id]);

    if (rows.length === 0) return null;

    const user = rows[0];

    user.profile_image = user.profile_image
      ? `${baseUrl}/${imagePath}/${user.profile_image}`
      : null;

    return user;
  },

  customerUpdateProfile: async ({ id, firstName, lastName, email, phone, countryCode, address, profile_image }) => {
    const [result] = await pool.query(
      `UPDATE users 
         SET firstName = ?, lastName = ?, email = ?, phone = ?, countryCode = ?, address = ?, profile_image = ?
       WHERE id = ? AND role = 'customer'`,
      [firstName, lastName, email, phone, countryCode, address, profile_image, id]
    );
    return result;
  },

  getNearbyRestaurants: async ({ lat, lng, radiusInKm }) => {
    const [rows] = await pool.query(`
    SELECT id, name, address, image as image_url, rating, status, discount, owner_user_id, latitude, longitude
    FROM restaurants
  `,
      [lat, lng, radiusInKm]
    );
    return rows;
  },

  createComplaint: async ({ type, name, email, message }) => {
    const [result] = await pool.query(
      `INSERT INTO complaints_contact (type, name, email, message) VALUES (?, ?, ?, ?)`,
      [type, name, email, message]
    );
    return result.insertId;
  }

};

module.exports = User;
