const db = require('../config/db');


exports.findUserByPhone = async (phone) => {
    const [rows] = await db.execute(
        `SELECT * FROM users WHERE phone = ?`,
        [phone]
    );
    return rows[0];
};

exports.updateOTP = async (phone, otp, otp_expiry) => {
    const [rows] = await db.execute(
        `UPDATE users SET otp = ?, otp_expiry = ? WHERE phone = ?`,
        [otp, otp_expiry, phone]
    );
    return rows;
};

exports.verifyOTP = async (phone, otp) => {
    const [rows] = await db.execute(
        'SELECT * FROM users WHERE phone = ? AND otp = ? AND otp_expiry > NOW()',
        [phone, otp]
    );
    return rows[0];
};

exports.findUserByEmail = async (email) => {
    const [result] = await db.execute("SELECT * FROM users WHERE email = ?", [email]);
    return result[0];
};


exports.saveOTP = async (email, otp) => {
    const [rows] = await db.execute("UPDATE users SET otp = ? WHERE email = ?", [otp, email]);
    return rows;
};


exports.nullOTP = async (email) => {
    const [rows] = await db.execute("UPDATE users SET otp = null WHERE email = ?", [email]);
    return rows;
};


exports.verifyEmailOTP = async (email, otp) => {
    const [result] = await db.execute("SELECT * FROM users WHERE email = ? AND otp = ?", [email, otp]);
    return result.length > 0;
};


exports.updateUserPassword = async (email, newPassword) => {
    const [rows] = await db.execute("UPDATE users SET password = ? WHERE email = ?", [newPassword, email]);
    return rows;
};


exports.findByEmail = async (email) => {
    const [[row]] = await db.execute(
        `SELECT id, email, password FROM users WHERE email = ?`,
        [email]
    );
    return row;
};

exports.updatePassword = async (id, newPassword) => {
    await db.execute(`UPDATE users SET password = ? WHERE id = ?`, [
        newPassword,
        id,
    ]);
};
