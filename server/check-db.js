require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

console.log('MONGODB_URI_TEST is set:', Boolean(process.env.MONGODB_URI_TEST));
mongoose
  .connect(process.env.MONGODB_URI_TEST, { serverSelectionTimeoutMS: 10000 })
  .then(() => { console.log('Connected to database:', mongoose.connection.name); process.exit(0); })
  .catch((err) => { console.log('Failed:', err.message); process.exit(1); });