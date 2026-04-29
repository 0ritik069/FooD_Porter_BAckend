const axios = require('axios');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');


exports.socialLogin = async (req, res) => {
    try {
        const { provider, access_token } = req.body;

        if (!provider || !access_token) {
            return res.status(400).json({
                success: false,
                message: 'Provider and access token required.'
            });
        }

        let userInfo;

        if (provider === 'google') {
            const googleRes = await axios.get(`https://www.googleapis.com/oauth2/v3/userinfo?access_token=${access_token}`);
            const { email, name, picture } = googleRes.data;
            userInfo = { email, name, picture };
        } else if (provider === 'facebook') {
            const fbRes = await axios.get(`https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${access_token}`);
            const { email, name, picture } = fbRes.data;
            userInfo = { email, name, picture: picture?.data?.url };
        } else {
            return res.status(400).json({
                success: false,
                message: 'Invalid provider.'
            });
        }

        if (!userInfo.email) {
            return res.status(400).json({
                success: false,
                message: 'Email not found from provider.'
            });
        }

        const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [userInfo.email]);
        let user;

        if (users.length === 0) {
            const [result] = await pool.query(
                'INSERT INTO users (name, email, profile_image, role) VALUES (?, ?, ?, ?)',
                [userInfo.name, userInfo.email, userInfo.picture, provider, 'active']
            );
            const [newUserRows] = await pool.query('SELECT * FROM customers WHERE id = ?', [result.insertId]);
            user = newUserRows[0];
        } else {
            user = users[0];
        }

        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
            expiresIn: '30d'
        });

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    image: user.profile_pic,
                }
            }
        });
    } catch (err) {
        console.error('Social Login Error:', err);
        return res.status(500).json({
            success: false,
            message: 'Social login failed',
            error: err.message
        });
    }
};
