const mongoose = require('mongoose');

// Keep one connection and reuse it for every request
let connecting = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return;

  if (!connecting) {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/martpulse_ai';
    connecting = mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  }

  try {
    const conn = await connecting;
    console.log(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
  } finally {
    connecting = null;
  }
};

module.exports = connectDB;
