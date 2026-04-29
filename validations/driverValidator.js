const { body } = require('express-validator');

exports.driverSignupValidator = [
    body('firstName').notEmpty().withMessage('First name is required'),
    body('lastName').notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters! required.'),
    body('phone').notEmpty().withMessage('Phone number is required'),
    body('countryCode').notEmpty().withMessage('Country code is required'),
    body('address').notEmpty().withMessage('Address is required'),
    body('vehicleNumber').notEmpty().withMessage('Vehicle number is required'),
    body('licenseNumber').notEmpty().withMessage('License number is required'),
    body('licenseExpiry').notEmpty().withMessage('License expiry date is required'),
];

exports.driverUpdateValidator = [
    body('firstName').notEmpty().withMessage('First name is required'),
    body('lastName').notEmpty().withMessage('Last name is required'),
    body('phone').notEmpty().withMessage('Phone number is required'),
    body('countryCode').notEmpty().withMessage('Country code is required'),
    body('address').notEmpty().withMessage('Address is required'),
    body('vehicleNumber').notEmpty().withMessage('Vehicle number is required'),
    body('licenseNumber').notEmpty().withMessage('License number is required'),
    body('licenseExpiry').notEmpty().withMessage('License expiry date is required'),
];
