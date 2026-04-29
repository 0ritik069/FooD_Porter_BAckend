const bcrypt = require('bcryptjs');
const fs = require("fs");
const path = require("path");
const User = require('../models/customer.model');
// const BASE_URL = 'http://192.168.1.82:5000';
require('dotenv').config();
const BASE_URL = process.env.BASE_URL;
const IMAGE_BASE_PATH = `${BASE_URL}/uploads/customers/`;
const fullUrl = (filename) => (filename ? IMAGE_BASE_PATH + filename : null);

exports.getAll = async (req, res) => {
  try {
    const users = await User.getAll();

    if (!users || users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Customers not found",
      });
    }

    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const updatedUsers = users.map((user) => {
      if (user.profile_image) {
        user.profile_image = `${baseUrl}/uploads/customers/${user.profile_image}`;
      }
      return user;
    });

    return res.status(200).json({
      success: true,
      message: "Customers fetched successfully",
      data: updatedUsers,
    });
  } catch (err) {
    console.error("Error fetching customers", err);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message,
    });
  }
};


exports.getOne = async (req, res) => {
  try {
    const user = await User.getById(req.params.id);

    if (user.profile_image) {
      const baseUrl = `${req.protocol}://${req.get("host")}`;
      user.profile_image = `${baseUrl}/uploads/customers/${user.profile_image}`;
    }

    return res.json({
      success: true,
      message: "Customer fetched successfully",
      data: user,
    });
  } catch (err) {
    console.error("Error fetching customer", err);
    res.status(500).json({
      success: false,
      message: "Error fetching customer",
      error: err.message,
    });
  }
};


exports.add = async (req, res) => {
  try {
    const { firstName, lastName, email, password, phone, countryCode, address } = req.body;
    const imagePath = req.file ? req.file.filename : null;
    const passwordHash = await bcrypt.hash(password, 10);

    const exists = await User.checkExistingEmail(email);
    if (exists) {
      return res.status(400).json({
        success: false,
        message: "Email already exists"
      });
    }

    const customer = await User.create({
      firstName,
      lastName,
      email,
      passwordHash,
      phone,
      countryCode,
      address,
      profile_image: imagePath
    });

    return res.json({
      success: true,
      message: 'Customer created successfully',
      Id: customer.id
    });

  } catch (err) {
    console.error('Error adding Customer', err);
    return res.status(500).json({
      success: false,
      message: 'Error adding customer',
      error: err.message
    });
  }
};


exports.update = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      countryCode,
      address,
    } = req.body;

    const customerId = req.params.id;
    const newImage = req.file ? req.file.filename : null;

    // const exists = await User.checkExistingEmail(email);
    // if (exists) {
    //   return res.status(400).json({
    //     success: false,
    //     message: "Email already exists"
    //   });
    // }

    const oldCustomer = await User.findById(customerId);

    if (!oldCustomer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    if (newImage && oldCustomer.profile_image) {
      const oldImagePath = path.join(
        __dirname,
        "../uploads/customers",
        oldCustomer.profile_image
      );

      fs.unlink(oldImagePath, (err) => {
        if (err) {
          console.error("Error deleting old image:", err.message);
        } else {
          console.log("Old image deleted:", oldCustomer.profile_image);
        }
      });
    }

    await User.update(customerId, {
      firstName,
      lastName,
      email,
      phone,
      countryCode,
      address,
      profile_image: newImage || oldCustomer.profile_image,
    });

    return res.status(200).json({
      success: true,
      message: "Customer updated successfully",
    });
  } catch (err) {
    console.error("Error updating customer", err);
    res.status(500).json({
      success: false,
      message: "Error updating customer",
      error: err.message,
    });
  }
};


exports.remove = async (req, res) => {
  try {
    const customerId = req.params.id;
    const customer = await User.findById(customerId);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found"
      });
    }

    if (customer.profile_image) {
      const imagePath = path.join(__dirname, "../uploads/customers", customer.profile_image);

      fs.unlink(imagePath, (err) => {
        if (err) {
          console.error("Error deleting image:", err.message);
        } else {
          console.log("Customer image deleted:", customer.profile_image);
        }
      });
    }

    await User.delete(customerId);

    return res.json({
      success: true,
      message: "Customer deleted successfully"
    });

  } catch (err) {
    console.error("Error deleting customer", err);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message
    });
  }
};

exports.customerProfile = async (req, res) => {
  try {
    const id = req.user.id;
    const profile = await User.customerProfile(id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Customer Profile Not Found'
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Profile Fetched Successfully',
      Data: profile
    });

  } catch (error) {
    console.error('Fetching profile', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.updateCustomerProfile = async (req, res) => {
  try {
    const id = req.user.id;

    const existingUser = await User.checkExistingUser(id);
    if (!existingUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    let newImage = req.file ? req.file.filename : null;

    if (newImage && existingUser.profile_image) {
      const oldImagePath = path.join(__dirname, "../uploads/customers", existingUser.profile_image);
      fs.unlink(oldImagePath, (err) => {
        if (err) console.error("Error deleting old image:", err.message);
        else console.log("Old image deleted:", existingUser.profile_image);
      });
    }

    const {
      firstName = existingUser.firstName,
      lastName = existingUser.lastName,
      email = existingUser.email,
      phone = typeof req.body.phone !== "undefined" ? req.body.phone : existingUser.phone,
      countryCode = typeof req.body.countryCode !== "undefined" ? req.body.countryCode : existingUser.countryCode,
      address = typeof req.body.address !== "undefined" ? req.body.address : existingUser.address,
    } = req.body;

    const result = await User.customerUpdateProfile({
      id,
      firstName,
      lastName,
      email,
      phone,
      countryCode,
      address,
      profile_image: newImage || existingUser.profile_image,
    });

    if (!result || result.affectedRows === 0) {
      return res.status(400).json({
        success: false,
        message: "Profile can't be updated",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      profile: {
        firstName,
        lastName,
        email,
        countryCode,
        phone,
        address,
        profile_image: newImage
          ? `${BASE_URL}/uploads/customers/${newImage}`
          : existingUser.profile_image
            ? `${BASE_URL}/uploads/customers/${existingUser.profile_image}`
            : null,
      },
    });

  } catch (error) {
    console.error("Error updating customer profile:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};


exports.getNearbyRestaurants = async (req, res) => {
  try {
    const { lat, lng } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and Longitude are required'
      });
    }

    const radiusInKm = 5;

    const results = await User.getNearbyRestaurants(parseFloat(lat), parseFloat(lng), radiusInKm, {

    });
  } catch (error) {
    console.error('Fetching Nearby Restaurants', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.createComplaints = async (req, res) => {
  try {
    const { type, name, email, message } = req.body;

    if (!type || !name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "All fields required"
      });
    }

    const insertId = await User.createComplaint({ type, name, email, message });

    return res.status(200).json({
      success: true,
      id: insertId,
      message: "Submitted successfully"
    });

  } catch (error) {
    console.error("Create Complaint Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while submitting"
    });
  }
};
