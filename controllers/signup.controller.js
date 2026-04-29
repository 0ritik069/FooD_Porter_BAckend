const bcrypt = require('bcryptjs');
const validator = require('validator');
const { createUser } = require('../models/user.model');
const db = require('../config/db');

const signup = async (req, res) => {

  let { firstName, lastName, email, password, role, phone, countryCode } = req.body;

  // Normalize inputs
  firstName = firstName?.trim();
  lastName = lastName?.trim();
  email = email?.toLowerCase().trim();
  role = role?.toLowerCase();
  phone = phone?.trim();
  countryCode = countryCode?.trim();


  if (!firstName) {
    return res.status(400).json({
      success: false,
      message: 'First Name is Required'
    });
  }
  if (!lastName) {
    return res.status(400).json({
      success: false,
      message: 'Last Name is Required'
    });
  }
  if (!email) {
    return res.status(400).json({
      success: false,
      message: 'Email is Required'
    });
  }
  if (!password) {
    return res.status(400).json({
      success: false,
      message: 'Password is Required'
    });
  }
  if (!role) {
    return res.status(400).json({
      success: false,
      message: 'Role is Required'
    });
  }
  if (!phone) {
    return res.status(400).json({
      success: false,
      message: 'Phone is Required'
    });
  }
  if (!countryCode) {
    return res.status(400).json({
      success: false,
      message: 'CountryCode is Required'
    });
  }

  if (!validator.isLength(firstName, { min: 3 })) {
    return res.status(400).json({
      success: false,
      message: 'First name must be at least 3 characters long.',
    });
  }

  if (!validator.isLength(lastName, { min: 3 })) {
    return res.status(400).json({
      success: false,
      message: 'Last name must be at least 3 characters long.',
    });
  }

  if (!validator.isEmail(email)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid email address.',
    });
  }

  if (
    !validator.isStrongPassword(password, {
      minLength: 6,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    })
  ) {
    return res.status(400).json({
      success: false,
      message:
        'Password must be at least 6 characters and include uppercase, lowercase, number, and symbol.',
    });
  }

  const validRoles = ['customer', 'driver', 'restaurant', 'admin'];
  if (!validRoles.includes(role)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid role. Must be customer, driver, restaurant or admin',
    });
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({
      success: false,
      message: 'Phone number must be 10 digits and start with 6, 7, 8, or 9.',
    });
  }

  if (!/^\+\d{1,4}$/.test(countryCode)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid country code. Format must be like +91, +1, etc.',
    });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    const userData = {
      firstName,
      lastName,
      email,
      password: hashedPassword,
      role,
      phone,
      countryCode,
    };

    const [existingUser] = await db.query(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUser.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists. Please use a different email.',
      });
    }

    createUser(userData, (err, result) => {
      if (err) {
        console.error('Signup error:', err);
        return res.status(500).json({
          success: false,
          message: 'Database error while creating user.',
          error: err.message,
        });
      }

      return res.status(201).json({
        success: true,
        message: `${role} registered successfully.`,
        userId: result.insertId
      });
    });
  } catch (error) {
    console.error('Signup internal error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
      error: error.message,
    });
  }
};

module.exports = signup;
