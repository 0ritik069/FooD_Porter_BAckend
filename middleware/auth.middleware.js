const jwt = require("jsonwebtoken");
require('dotenv').config();


const tokenBlacklist = new Set();

const verifyToken = (req, res, next) => {
    const authHeader = req.headers?.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, message: 'Authorization token missing' });
    }

    const token = authHeader.split(' ')[1];


    if (tokenBlacklist.has(token)) {
        return res.status(401).json({ success: false, message: 'Token is blacklisted. Please log in again.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        req.token = token;
        next();
    } catch (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }
};

const requireRole = (role) => (req, res, next) => {
    if (req.user?.role !== role) {
        return res.status(403).json({ success: false, message: `Access denied: only ${role}s allowed` });
    }
    next();
};

module.exports = {
    verifyToken,
    requireRole,
    tokenBlacklist
};
