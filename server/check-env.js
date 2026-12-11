require('dotenv').config({ quiet: true });
console.log('MONGODB_URI set:', Boolean(process.env.MONGODB_URI));
console.log('MONGODB_URI_TEST set:', Boolean(process.env.MONGODB_URI_TEST));