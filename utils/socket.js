const jwt = require("jsonwebtoken");
const chatModel = require("../models/chat.model");

/**
 * Initialize Socket.io
 * @param {http.Server} server
 * @param {object} opts { jwtSecret }
 */
function initSocket(server, { jwtSecret }) {
    const { Server } = require("socket.io");
    const io = new Server(server, {
        cors: { origin: "*", methods: ["GET", "POST"] }
    });

    // Auth middleware (expects token in socket.handshake.auth.token)
    io.use((socket, next) => {
        try {
            const token = socket.handshake.auth?.token || socket.handshake.query?.token;
            if (!token) return next(new Error("Unauthorized"));
            const payload = jwt.verify(token, jwtSecret);
            // payload should contain: { id: users.id, role: 'driver'|'customer' }
            socket.user = { id: payload.id, role: payload.role };
            next();
        } catch (e) {
            next(new Error("Unauthorized"));
        }
    });

    io.on("connection", (socket) => {
        // Join chat room for a specific order
        // payload: { orderId }
        socket.on("chat:join", async ({ orderId }) => {
            try {
                const chat = await chatModel.findOrCreateChatByOrder(orderId);
                if (!chat) return socket.emit("chat:error", { message: "Order not found or driver not assigned." });

                const participants = await chatModel.getChatParticipants(chat.id);
                if (!participants) return socket.emit("chat:error", { message: "Chat participants not found." });

                // only allow if socket.user is driverUserId or customerUserId
                if (![participants.driverUserId, participants.customerUserId].includes(socket.user.id)) {
                    return socket.emit("chat:error", { message: "Not allowed in this chat." });
                }

                const room = `chat:${chat.id}`;
                socket.join(room);

                // send recent messages
                const history = await chatModel.getMessages(chat.id, 50, 0);
                socket.emit("chat:joined", { chatId: chat.id, orderId, messages: history });
            } catch (e) {
                console.error("chat:join error", e);
                socket.emit("chat:error", { message: "Failed to join chat" });
            }
        });

        // Send a message
        // payload: { orderId, message }
        socket.on("chat:send", async ({ orderId, message }) => {
            try {
                if (!message || !String(message).trim()) return;
                const chat = await chatModel.findOrCreateChatByOrder(orderId);
                if (!chat) return socket.emit("chat:error", { message: "Order not found or driver not assigned." });

                const participants = await chatModel.getChatParticipants(chat.id);
                if (!participants) return socket.emit("chat:error", { message: "Chat participants not found." });

                // compute receiver (other user)
                const senderId = socket.user.id;
                const receiverId = senderId === participants.driverUserId
                    ? participants.customerUserId
                    : participants.driverUserId;

                const msgId = await chatModel.saveMessage({
                    chatId: chat.id,
                    senderUserId: senderId,
                    receiverUserId: receiverId,
                    message: String(message).trim()
                });

                const payload = {
                    id: msgId,
                    chatId: chat.id,
                    orderId,
                    sender_user_id: senderId,
                    receiver_user_id: receiverId,
                    message,
                    is_read: 0,
                    created_at: new Date().toISOString()
                };

                const room = `chat:${chat.id}`;
                io.to(room).emit("chat:new_message", payload);
            } catch (e) {
                console.error("chat:send error", e);
                socket.emit("chat:error", { message: "Failed to send message" });
            }
        });

        // Typing indicators
        // payload: { orderId, typing: true|false }
        socket.on("chat:typing", async ({ orderId, typing }) => {
            try {
                const chat = await chatModel.findOrCreateChatByOrder(orderId);
                if (!chat) return;

                const room = `chat:${chat.id}`;
                socket.to(room).emit("chat:typing", {
                    userId: socket.user.id,
                    typing: !!typing
                });
            } catch { }
        });

        // Mark read (when user opens chat)
        // payload: { orderId }
        socket.on("chat:read", async ({ orderId }) => {
            try {
                const chat = await chatModel.findOrCreateChatByOrder(orderId);
                if (!chat) return;

                await chatModel.markAsRead(chat.id, socket.user.id);
                const room = `chat:${chat.id}`;
                socket.to(room).emit("chat:read_ack", { readerUserId: socket.user.id, orderId });
            } catch (e) {
                console.error("chat:read error", e);
            }
        });

        socket.on("disconnect", () => {
            // cleanup if needed
        });
    });

    return io;
}

module.exports = { initSocket };
