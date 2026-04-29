const pool = require('../config/db');
require('dotenv').config();
const BASE_URL = process.env.BASE_URL;
const IMAGE_PATH = '/uploads/dishes/';


exports.createAddonGroup = async (name, max_selection, dish_id) => {
    const [result] = await pool.query(
        'INSERT INTO addon_groups (name, max_selection, dish_id) VALUES (?, ?, ?)',
        [name, max_selection, dish_id]
    );
    return result.insertId;
};

exports.createAddons = async (addons) => {
    const values = addons.map(a => [a.name, a.price, a.addon_group_id]);
    await pool.query(
        'INSERT INTO addons (name, price, addon_group_id) VALUES ?',
        [values]
    );
};

exports.getDishByIdWithAddons = async (dishId) => {
    const [dishes] = await pool.query(
        `SELECT id, name, image 
     FROM dishes 
     WHERE is_available = 1 AND id = ?`,
        [dishId]
    );

    if (dishes.length === 0) {
        return null;
    }

    const dish = dishes[0];
    dish.image = dish.image ? `${BASE_URL}${IMAGE_PATH}${dish.image}` : null;

    const [groups] = await pool.query(
        `SELECT id, name, max_selection 
     FROM addon_groups 
     WHERE dish_id = ? and is_active = 1`,
        [dish.id]
    );

    for (const group of groups) {
        const [addons] = await pool.query(
            `SELECT 
         id, 
         name, 
         CONCAT(FORMAT(price, 0)) AS price 
       FROM addons 
       WHERE addon_group_id = ? and is_active = 1`,
            [group.id]
        );
        group.addons = addons;
    }

    dish.addon_items = groups;

    return dish;
};

exports.updateAddonGroup = async (id, data) => {
    await pool.query(
        `UPDATE addon_groups SET name = ?, max_selection = ?, dish_id = ?, is_active = 1 WHERE id = ?`,
        [data.name, data.max_selection, data.dish_id, id]
    );
};

exports.createAddon = async (addon) => {
    const [result] = await pool.query(
        `INSERT INTO addons (name, price, addon_group_id, is_active) VALUES (?, ?, ?, 1)`,
        [addon.name, addon.price, addon.addon_group_id]
    );
    return result.insertId;
};

exports.updateAddon = async (id, data) => {
    await pool.query(
        `UPDATE addons SET name = ?, price = ?, is_active = 1 WHERE id = ?`,
        [data.name, data.price, id]
    );
};

exports.softDeleteAddonsNotInList = async (addon_group_id, validIds) => {
    if (validIds.length > 0) {
        await pool.query(
            `UPDATE addons SET is_active = 0 WHERE addon_group_id = ? AND id NOT IN (?)`,
            [addon_group_id, validIds]
        );
    } else {
        await pool.query(
            `UPDATE addons SET is_active = 0 WHERE addon_group_id = ?`,
            [addon_group_id]
        );
    }
};
