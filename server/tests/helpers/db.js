require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Register the models so their indexes (e.g. the unique user+url index) are built.
require('../../src/models/User');
require('../../src/models/Monitor');
require('../../src/models/Check');

let mongod;

// If MONGODB_URI_TEST is set we use that database; otherwise a throwaway in-memory MongoDB.
exports.connect = async () => {
  if (process.env.MONGODB_URI_TEST) {
    await mongoose.connect(process.env.MONGODB_URI_TEST, { serverSelectionTimeoutMS: 15000 });
    // Safety net: clear() deletes everything, so refuse to run on anything not named "test".
    if (!mongoose.connection.name.includes('test')) {
      const name = mongoose.connection.name;
      await mongoose.disconnect();
      throw new Error(`Refusing to run tests on database "${name}": its name must contain "test"`);
    }
  } else {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
};

exports.clear = async () => {
  for (const collection of Object.values(mongoose.connection.collections)) {
    await collection.deleteMany({});
  }
};

exports.disconnect = async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
};