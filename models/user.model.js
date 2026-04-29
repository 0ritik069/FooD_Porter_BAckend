const { pool } = require("../config/db");

// Get user by email (for login)
const getUserByEmail = (email, callback) => {
  const sql = 'SELECT * FROM users WHERE email = ?';
  pool.query(sql, [email], callback);
};

// Create new user (for signup)
const createUser = (userData, callback) => {
  const { firstName, lastName, email, password, role, phone, countryCode } = userData;
  const sql = 'INSERT INTO users (firstName, lastName, email, password, role, phone, countryCode) VALUES (?, ?, ?, ?, ?, ?, ?)';

  pool.query(sql, [firstName, lastName, email, password, role, phone, countryCode], (err, result) => {
    if (err) return callback(err);
    callback(null, result);
  });
};


const saveOtp = (phone, otp, expiry, callback) => {
  const sql = `
    update users set otp = ? where phone = ?
    `;
  pool.query(sql, [phone, otp, expiry], callback);
};

const getUserByPhoneAndOtp = (phone, otp, callback) => {
  const sql = `Select * from users where phone =? And otp=?`;
  pool.query(sql, [phone, otp], callback);
};

const createRestaurantUser = (userData, callback) => {
  const {
    firstName, lastName, email, password, phone,
    countryCode, address, restaurantName, image
  } = userData;

  const fullName = `${firstName} ${lastName}`;

  const userSql = `
    INSERT INTO users (firstName, lastName ,email, password, role, phone, countryCode, address, profile_Image)
    VALUES (?, ?, ?, ?,'restaurant', ?, ?, ?, ?)
  `;

  const userValues = [firstName, lastName, email, password, phone, countryCode, address, image || null];

  pool.query(userSql, userValues, (err, result) => {
    if (err) return callback(err);

    const restaurantSql = `
      INSERT INTO restaurants (
        name,
        address,
        phone,
        image,
        status,
        email,
        ownerName,
        rating,
        discount,
        owner_user_id
      ) VALUES (?, ?, ?, ?, 'open', ?, ?, 0, 0, ?)
    `;

    const restaurantValues = [
      restaurantName || fullName,
      address,
      phone,
      image || null,
      email,
      fullName,
      result.insertId
    ];

    pool.query(restaurantSql, restaurantValues, (restaurantErr) => {
      if (restaurantErr) return callback(restaurantErr);
      return callback(null, result);
    });
  });
};

const getRestaurantByOwnerUserId = (ownerUserId, callback) => {
  const sql = 'SELECT * FROM restaurants WHERE owner_user_id = ?';
  pool.query(sql, [ownerUserId], callback);
};

module.exports = {
  getUserByEmail,
  createUser,
  saveOtp,
  getUserByPhoneAndOtp,
  createRestaurantUser,
  getRestaurantByOwnerUserId
};

