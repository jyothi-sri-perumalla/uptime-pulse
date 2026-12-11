require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { startScheduler } = require('./services/scheduler');

async function main() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
    console.error('Set a real JWT_SECRET in server/.env (see .env.example)');
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error('Set MONGODB_URI in server/.env (see .env.example)');
    process.exit(1);
  }
  await connectDB(process.env.MONGODB_URI);
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
  startScheduler();
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
