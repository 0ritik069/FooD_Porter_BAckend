const Addon = require('../models/cartAddons.model');
const pool = require('../config/db');

exports.createAddonGroupWithAddons = async (req, res) => {
  try {
    const { name, max_selection, dish_id, addons } = req.body;

    if (!name || !dish_id || !Array.isArray(addons)) {
      return res.status(400).json({ success: false, message: 'Invalid input' });
    }

    const groupId = await Addon.createAddonGroup(name, max_selection || 1, dish_id);

    if (groupId.length > 3) {
      return res.status(400).json({
        success: false,
        message: 'You can add a maximum of 3 addons only'
      });
    }

    const addonsToInsert = addons.map(a => ({
      name: a.name,
      price: a.price,
      addon_group_id: groupId
    }));

    await Addon.createAddons(addonsToInsert);
    return res.status(201).json({
      success: true,
      message: 'Aaddons meals added successfully',
      Id: groupId
    });
  } catch (err) {
    console.error('Error adding meal', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
};


exports.getDishWithAddonsById = async (req, res) => {
  try {
    const dishId = req.params.dish_id;

    const dish = await Addon.getDishByIdWithAddons(dishId);

    if (!dish) {
      return res.status(404).json({
        success: false,
        message: 'Dish not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Dish fetched with addons',
      data: dish,
    });

  } catch (err) {
    console.error('Error in getDishWithAddonsById:', err);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message,
    });
  }
};


exports.updateAddonGroupWithAddons = async (req, res) => {
  try {
    const { id } = req.params; // addon_group_id
    const { name, max_selection, dish_id, addons } = req.body;

    if (!id || !name || !dish_id || !Array.isArray(addons)) {
      return res.status(400).json({ success: false, message: "Invalid input" });
    }

    await Addon.updateAddonGroup(id, { name, max_selection, dish_id });

    const validAddonIds = [];

    for (const addon of addons) {
      if (addon.id) {
        await Addon.updateAddon(addon.id, {
          name: addon.name,
          price: addon.price
        });
        validAddonIds.push(addon.id);
      } else {
        const newId = await Addon.createAddon({
          name: addon.name,
          price: addon.price,
          addon_group_id: id
        });
        validAddonIds.push(newId);
      }
    }

    await Addon.softDeleteAddonsNotInList(id, validAddonIds);

    return res.status(200).json({
      success: true,
      message: "Addon group and addons updated successfully",
      groupId: id
    });

  } catch (err) {
    console.error("Update Addon Group Error:", err);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message
    });
  }
};

exports.deleteAddonGroup = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ success: false, message: "Group id required" });
    }

    await pool.query(`UPDATE addon_groups SET is_active = 0 WHERE id = ?`, [id]);

    await pool.query(`UPDATE addons SET is_active = 0 WHERE addon_group_id = ?`, [id]);

    return res.status(200).json({
      success: true,
      message: "Addons deleted successfully"
    });

  } catch (err) {
    console.error("Delete Addon Group Error:", err);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message
    });
  }
};
