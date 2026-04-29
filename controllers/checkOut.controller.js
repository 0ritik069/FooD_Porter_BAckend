const cartModel = require('../models/cart.model');
const orderModel = require('../models/order.model');

exports.checkout = async (req, res) => {
    const user_id = req.user.id;
    const { address, payment_method, coupon_code } = req.body;

    if (payment_method !== 'COD' && payment_method !== 'ONLINE') {
        return res.status(400).json({
            success: false,
            message: 'Payment method must be COD or ONLINE',
        });
    }

    if (!payment_method || !address) {
        return res.status(400).json({
            success: false,
            message: 'Payment method and address are required',
        });
    }

    try {
        const cartItems = await cartModel.getCartWithDetails(user_id);

        if (cartItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Cart is empty',
            });
        }

        // Group items by restaurant
        const restaurantGroups = {};
        for (const item of cartItems) {
            if (!restaurantGroups[item.restaurant_id]) {
                restaurantGroups[item.restaurant_id] = {
                    discount: item.restaurant_discount || 0,
                    items: [],
                };
            }
            restaurantGroups[item.restaurant_id].items.push(item);
        }

        const orderResponses = [];

        for (const [restaurant_id, groupData] of Object.entries(restaurantGroups)) {
            const items = groupData.items;
            const restaurantDiscount = parseFloat(groupData.discount) || 0;

            let subtotal = 0;
            const orderItems = [];

            for (const item of items) {
                const addons = await cartModel.getAddonsByCartId(item.cart_id);
                const addonTotal = addons.reduce((sum, a) => sum + parseFloat(a.price), 0);
                const itemPrice = (parseFloat(item.dish_price) + addonTotal) * item.quantity;

                subtotal += itemPrice;

                orderItems.push({
                    dish_id: item.dish_id,
                    quantity: item.quantity,
                    price: itemPrice,
                    cart_id: item.cart_id // for mapping addons later
                });
            }

            const restaurantDiscountAmt = subtotal * (restaurantDiscount / 100);
            const couponDiscount = coupon_code ? 50 : 0;
            const totalDiscount = restaurantDiscountAmt + couponDiscount;
            let finalAmount = subtotal - totalDiscount;

            let delivery_fee = finalAmount >= 500 ? 0 : 40;
            finalAmount += delivery_fee;

            const order_id = await orderModel.createOrder({
                user_id,
                restaurant_id,
                total_amount: subtotal,
                discount: totalDiscount,
                delivery_fee,
                final_amount: finalAmount,
                coupon_code: coupon_code || null,
                address,
                payment_method
            });

            const createdOrderItems = await orderModel.createOrderItems(order_id, orderItems);

            // Insert addons for each order_item
            for (const item of orderItems) {
                const matched = createdOrderItems.find(i => i.dish_id === item.dish_id);
                if (!matched) continue;

                const addons = await cartModel.getAddonsByCartId(item.cart_id);
                if (addons.length > 0) {
                    const formattedAddons = addons.map(addon => ({
                        addon_id: addon.addon_id,
                        quantity: 1
                    }));

                    await orderModel.createOrderItemAddons(matched.order_item_id, formattedAddons);
                }
            }

            orderResponses.push({
                order_id,
                restaurant_id,
                subtotal,
                delivery_fee,
                restaurantDiscount: restaurantDiscountAmt,
                couponDiscount,
                finalAmount
            });
        }

        await cartModel.clearUserCart(user_id);
        return res.status(201).json({
            success: true,
            message: 'Orders placed successfully',
            orders: orderResponses
        });

    } catch (err) {
        console.error('Checkout error:', err);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
        });
    }
};
