const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth.middleware");
const chatController = require("../controllers/chat.controller");


router.post("/send", verifyToken, chatController.sendMessage);
router.get('/history', verifyToken, chatController.getMessages);

module.exports = router;
