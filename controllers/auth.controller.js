const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const sendMail = require("../config/mailer");
const generateOTP = require('../utils/generateOtp');
const authModel = require('../models/auth.model');
const pool = require('../config/db');
const { tokenBlacklist } = require('../middleware/auth.middleware');



exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await authModel.findUserByEmail(email);
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found"
      });
    }
    const otp = generateOTP();
    await authModel.saveOTP(email, otp);
    await sendMail(email, "Password Reset OTP", `Your OTP is: ${otp}`);

    setTimeout(async () => {
      await authModel.nullOTP(email);
    }, 5 * 60 * 1000);

    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "1h" });
    return res.status(200).json({
      success: true,
      message: "OTP sent Successfully.",
      token,
      Id: user.id,
      OTP: `Your OTP is: ${otp}`
    });

  } catch (error) {
    console.error('Error while sending otp to email', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.verifyEmailWithOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP are required."
      });
    }

    const user = await authModel.findUserByEmail(email);
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid Email"
      });
    }

    const isValidOTP = await authModel.verifyEmailOTP(email, otp);
    if (!isValidOTP) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      });
    }

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully."
    });

  } catch (error) {
    console.error('OTP Verification Error', error);
    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, newPassword, confirmPassword } = req.body;

    if (!email || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Email, newPassword and confirmPassword are required."
      });
    }

    const user = await authModel.findUserByEmail(email);
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid Email"
      });
    }

    const passwordRegex = /^(?=.*[0-9])(?=.*[a-zA-Z]).{6,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long and include at least one letter and one number."
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirm password do not match."
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await authModel.updateUserPassword(email, hashedPassword);
    await authModel.nullOTP(email);

    return res.status(200).json({
      success: true,
      message: "Password changed successfully"
    });

  } catch (error) {
    console.error('Change Password Error', error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { email, currentPassword, newPassword, confirmPassword } = req.body;

    if (!email || !currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirm password do not match",
      });
    }

    const user = await authModel.findByEmail(email);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: "User does not have a password set",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }
    // console.log("DB password:", user.password);
    // console.log("Compare:", await bcrypt.compare(currentPassword, user.password));

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await authModel.updatePassword(user.id, hashedPassword);

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });

  } catch (err) {
    console.error("Error resetting password", err);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message,
    });
  }
};


exports.logoutUser = async (req, res) => {
  try {
    const token = req.token; // From middleware (see below)
    tokenBlacklist.add(token);
    // Optional: Get JWT expiry time from token
    const decoded = req.user; // req.user is already decoded if using auth middleware
    const expiry = new Date(decoded.exp * 1000); // Convert from seconds to ms

    // Save token to blacklist
    await pool.query(
      'INSERT INTO token_blacklist (token, expired_at) VALUES (?, ?)',
      [token, expiry]
    );

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });

  } catch (err) {
    console.error('Logout error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to logout',
      error: err.message
    });
  }
};
