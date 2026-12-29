import mongoose from 'mongoose';
import { createApp } from './app.js';
import { checkConfig, config } from './config.js';

checkConfig();
await mongoose.connect(config.mongoUrl, { serverSelectionTimeoutMS: 5000 });
await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // builds the indexes
createApp().listen(config.port, () => {
  console.log(`Server ready on http://localhost:${config.port}`);
  if (config.otpMode === 'test') console.log('Test mode: OTPs are shown here and are not sent by SMS');
});
