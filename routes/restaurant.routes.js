const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const {
  getAllRestaurants,
  getRestaurantById,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  getFilteredRestaurants,
  createRestaurantByAdmin,
  updateRestaurantStatus,
  getRestaurants,
  filterRestaurants,
  filterRestaurantsOnRatings,
  toggleFavorite,
  getFavorites,
  search,
  getSearchDetails,
  getRestProfile,
  updateProfile,
  getProductsByRestaurant,
  requestWithdraw,
  getMyWithdrawRequests,
  getBalance,
  updateWithdrawStatus,
  getDriverList,
  getRestaurantDetails,
  assignOwner,
  getRestaurantDashboard
} = require('../controllers/restaurant.controller');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

// ----------------------------------------- Admin ------------------------------------- //

router.post('/', upload.single('image'), verifyToken, requireRole('admin'), createRestaurant);
router.post('/update/:id', upload.single('image'), verifyToken, requireRole('admin'), updateRestaurant);
router.post('/delete/:id', verifyToken, requireRole('admin'), deleteRestaurant);

router.get("/details/:id", verifyToken, requireRole('admin'), getRestaurantDetails);
router.post("/assign_owner", verifyToken, requireRole('admin'), assignOwner);

router.post('/list', verifyToken, getAllRestaurants);
router.post('/search', verifyToken, search);
router.post('/search/details', verifyToken, requireRole('customer'), getSearchDetails);
router.post('/filters', getFilteredRestaurants);
router.get('/:id', getRestaurantById);

router.post("/admin/restaurants", upload.single("image"), createRestaurantByAdmin);
router.post('/update_status/:id', verifyToken, requireRole('admin'), updateRestaurantStatus);
router.post('/search_filter', getRestaurants);
router.post('/filter_restaurants', filterRestaurants);
router.post('/ratings', filterRestaurantsOnRatings);

router.post('/add-favorite', verifyToken, requireRole('customer'), toggleFavorite);
router.post('/favorites', verifyToken, requireRole('customer'), getFavorites)

// --------------------------------------- Restaurant -------------------------------------- //
router.get('/dashboard/data', verifyToken, requireRole('restaurant'), getRestaurantDashboard);
router.get('/profile/get', verifyToken, requireRole('restaurant'), getRestProfile);
router.post('/profile/update',
  verifyToken, requireRole('restaurant'),
  upload.single('profile_Image'),
  updateProfile
);

router.post('/dish_list', verifyToken, requireRole('restaurant'), getProductsByRestaurant);
router.get('/driver/list', verifyToken, requireRole('restaurant'), getDriverList);

router.post('/withdraw/request', verifyToken, requireRole('restaurant'), requestWithdraw);
router.get('/withdraw/request', verifyToken, requireRole('restaurant'), getMyWithdrawRequests);
router.get('/balance/get', verifyToken, requireRole('restaurant'), getBalance);
router.post('/admin/status', verifyToken, requireRole('admin'), updateWithdrawStatus);

module.exports = router;
