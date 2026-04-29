const express = require('express');
const router = express.Router();
const dishController = require('../controllers/dish.controller');
const { verifyToken, requireRole } = require("../middleware/auth.middleware");
const upload = require('../middleware/upload');

router.post(
  '/',
  verifyToken,
  requireRole("restaurant"),
  upload.single('image'),
  dishController.createDish
);

router.post(
  '/update/:id',
  verifyToken,
  requireRole("restaurant"),
  upload.single('image'),
  dishController.updateDish
);

router.delete(
  '/:id',
  verifyToken,
  requireRole("restaurant"),
  dishController.deleteDish
);

router.post('/status', verifyToken, requireRole('restaurant'), dishController.updateDishAvailable);

router.get('/related/:id', dishController.getRelatedDishes);

router.get('/category/:category_id/restaurant/:restaurant_id', verifyToken, dishController.getDishesByCategoryAndRestaurant);

router.get('/restaurant/:restaurant_id', verifyToken, dishController.getDishesByRestaurantId);

router.get('/category/:category_id', dishController.getDishesByCategoryId);

router.post('/get_all', dishController.getAllDishes);

router.get('/:id', dishController.getDishById);

router.post('/under200', dishController.getLowestDishes);
router.post('/high-rated', dishController.getHighRatedDishes);
router.post('/fast-delivery', dishController.getFastDelivaryDishes);

router.post('/category/list', verifyToken, requireRole('restaurant'), dishController.getCategoryList);
router.get('/owner/:id', verifyToken, requireRole('restaurant'), dishController.getDishByIdForOwner);

module.exports = router;
