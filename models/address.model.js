const pool = require('../config/db');

const Address = {
    create: async (data) => {
        const {
            user_id,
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
            country = 'India',
            latitude = null,
            longitude = null,
            type = 'Other',
            is_default = 0
        } = data;

        if (is_default === 1) {
            await pool.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [user_id]);
        }

        const [result] = await pool.query(
            `INSERT INTO addresses
        (user_id, firstName, lastName, phone, country_code, address_line, landmark, city, state, street, buildingName, pincode, country, latitude, longitude, type, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                user_id,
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
                country,
                latitude,
                longitude,
                type,
                is_default
            ]
        );

        const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [result.insertId]);
        return rows[0];
    },

    findAllByUser: async (user_id) => {
        const [rows] = await pool.query('SELECT * FROM addresses WHERE user_id = ?', [user_id]);
        return rows;
    },

    updateById: async (id, user_id, updates) => {
        const fields = [];
        const values = [];

        for (let key in updates) {
            fields.push(`${key} = ?`);
            values.push(updates[key]);
        }

        values.push(id, user_id);

        await pool.query(
            `UPDATE addresses SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
            values
        );

        const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [id]);
        return rows[0];
    },

    deleteById: async (id, user_id) => {
        const [result] = await pool.query(
            'DELETE FROM addresses WHERE id = ? AND user_id = ?',
            [id, user_id]
        );
        return result;
    },

    setDefault: async (id, user_id) => {
        await pool.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [user_id]);
        await pool.query('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [id, user_id]);
        const [rows] = await pool.query('SELECT * FROM addresses WHERE id = ?', [id]);
        return rows[0];
    },

    confirmLocation: async (user_id, addressData) => {
        const {
            latitude,
            longitude,
            address_line,
            type = 'Other',
            is_default = false
        } = addressData;

        const [result] = await pool.query(
            `INSERT INTO addresses 
        (user_id, address_line, latitude, longitude, type, is_default)
       VALUES (?, ?, ?, ?, ?, ?)`,
            [user_id, address_line, latitude, longitude, type, is_default ? 1 : 0]
        );

        return result;
    },

};

module.exports = Address;
