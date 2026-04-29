const Address = require('../models/address.model');

exports.addAddress = async (req, res) => {
    try {
        const {
            firstName,
            lastName,
            phone,
            country_code,
            address_line,
            landmark,
            city,
            state,
            street,
            buildingName,
            pincode,
            type,
            is_default
        } = req.body;

        if (!firstName) {
            return res.status(400).json({
                success: false,
                message: 'First name is required'
            });
        }

        if (!phone) {
            return res.status(400).json({
                success: false,
                message: 'Phone no is required'
            });
        }

        if (!pincode) {
            return res.status(400).json({
                success: false,
                message: 'Pin code is required'
            });
        }

        if (typeof pincode !== 'string' || !/^\d+$/.test(pincode)) {
            return res.status(400).json({
                success: false,
                message: 'Pin code contain only digits.'
            });
        }

        if (!city) {
            return res.status(400).json({
                success: false,
                message: 'city is required'
            });
        }

        if (!state) {
            return res.status(400).json({
                success: false,
                message: 'State is required'
            });
        }

        if (!street) {
            return res.status(400).json({
                success: false,
                message: 'Street is required'
            });
        }

        if (!buildingName) {
            return res.status(400).json({
                success: false,
                message: 'Building name is required'
            });
        }

        if (!type) {
            return res.status(400).json({
                success: false,
                message: 'Address type is required'
            });
        }

        const newAddress = await Address.create({
            user_id: req.user.id,
            firstName,
            lastName,
            phone,
            country_code,
            address_line,
            landmark,
            city,
            state,
            street,
            buildingName,
            pincode,
            type,
            is_default: is_default ? 1 : 0
        });

        if (!newAddress || newAddress.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: 'Address not added'
            });
        }

        return res.status(201).json({
            success: true,
            message: 'Address added successfully',
            addressId: newAddress.insertId
        });
    } catch (err) {
        console.error('Adding address', err)
        return res.status(500).json({
            success: false,
            message: 'Internal Server Error',
            error: err.message
        });
    }
};

exports.getAddresses = async (req, res) => {
    try {
        const addresses = await Address.findAllByUser(req.user.id);
        if (!addresses || addresses.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Addresses not found'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'Address fetched successfully',
            total: addresses.length,
            Data: addresses
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
};

exports.updateAddress = async (req, res) => {
    try {
        const updated = await Address.updateById(req.params.id, req.user.id, req.body);
        if (!updated || updated.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: 'Address not found'
            });
        }
        return res.json({
            success: true,
            message: 'Address updated successfully',
        });

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
};

exports.deleteAddress = async (req, res) => {
    try {
        const id = req.params.id;
        const userId = req.user.id;

        const result = await Address.deleteById(id, userId);

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: 'Address not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Address deleted successfully'
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
};

exports.setDefaultAddress = async (req, res) => {
    try {
        const updated = await Address.setDefault(req.body.id, req.user.id);
        res.json({
            success: true,
            message: 'Default address set successfully',
            address: updated
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
};

exports.confirmLocation = async (req, res) => {
    try {
        const user_id = req.user.id;
        const { latitude, longitude, address_line, type, is_default } = req.body;

        if (!latitude || !longitude || !address_line) {
            return res.status(400).json({
                success: false,
                message: 'Latitude, longitude and address_line are required'
            });
        }

        const result = await Address.confirmLocation(user_id, {
            latitude,
            longitude,
            address_line,
            type,
            is_default
        });
        return res.status(201).json({
            success: true,
            message: 'Location confirmed successfully',
            address_id: result.insertId
        });
    } catch (error) {
        console.error('Error confirming location:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};
