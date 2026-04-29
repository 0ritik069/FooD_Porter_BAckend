// const SearchModel = require('../models/search.modal');
const SearchModel = require('../models/search.model');
const BASE_URL = process.env.BASE_URL;

exports.searchDishesAndRestaurants = async (req, res) => {
    try {
        const { keyword } = req.body;

        if (!keyword || keyword.trim() === '') {
            return res.status(400).json({
                success: false,
                message: "Keyword is required"
            });
        }

        const [dishes, restaurants] = await Promise.all([
            SearchModel.searchDishes(keyword.trim()),
            SearchModel.searchRestaurants(keyword.trim())
        ]);

        return res.status(200).json({
            success: true,
            message: "Search results fetched successfully",
            data: {
                dishes: dishes.map(d => ({
                    id: d.id,
                    name: d.name,
                    description: d.description,
                    price: d.price,
                    restaurant_id: d.restaurant_id,
                    image_url: `${BASE_URL}/uploads/dishes/${d.image}`
                })),
                restaurants: restaurants.map(r => ({
                    id: r.id,
                    name: r.name,
                    address: r.address,
                    rating: r.rating,
                    discount: r.discount,
                    image_url: `${BASE_URL}/uploads/restaurants/${r.image}`,
                    status: r.status
                }))
            }
        });
    } catch (err) {
        console.error("Search API Error:", err);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
