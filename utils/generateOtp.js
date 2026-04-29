module.exports = () => Math.floor(100000 + Math.random() * 900000).toString();

exports.getExpiryTime = (minutes = 5) => {
  const now = new Date();
  return new Date(now.getTime() + minutes * 60000);
};
