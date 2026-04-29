const { body, validationResult } = require('express-validator');

exports.validateWithdrawRequest = [
    body('amount')
        .isFloat({ gt: 0 }).withMessage('Amount must be a positive number'),
    body('bankName')
        .notEmpty().withMessage('Bank name is required'),
    body('accountNumber')
        .notEmpty().withMessage('Account number is required')
        .isLength({ min: 6 }).withMessage('Account number must be at least 6 digits'),

    (req, res, next) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }
        next();
    }
];
