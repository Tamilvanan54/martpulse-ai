const crypto = require('crypto');

// Use JWT_SECRET if it is set. If not, make one from the private database URL.
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && mongoUri) {
  jwtSecret = crypto.createHash('sha256').update(`jwt:${mongoUri}`).digest('hex');
}

module.exports = jwtSecret || 'martpulse_dev_local_secret';
