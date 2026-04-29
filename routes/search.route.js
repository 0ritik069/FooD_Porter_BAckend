const express = require('express');

const router = express.Router();

const searchController = require('../controllers/search.controller');

// GET /api/search?q=pizza
router.post('/', searchController.searchDishesAndRestaurants);

module.exports = router;
