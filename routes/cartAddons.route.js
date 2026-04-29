const express = require('express');
const router = express.Router();
const addonController = require('../controllers/cartAddons.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

router.post('/add_meal', verifyToken, requireRole('restaurant'), addonController.createAddonGroupWithAddons);
router.post('/list/:dish_id', addonController.getDishWithAddonsById);
router.post('/meal/:id', verifyToken, requireRole('restaurant'), addonController.updateAddonGroupWithAddons);
router.delete('/meal/:id', verifyToken, requireRole('restaurant'), addonController.deleteAddonGroup);

module.exports = router;
