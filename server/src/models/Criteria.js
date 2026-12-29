import mongoose from 'mongoose';

const appRule = {
  minFollowers: { type: Number, default: 0 },
  minPosts: { type: Number, default: 0 },
  minAgeMonths: { type: Number, default: 0 },
  alsoNeeded: { type: String, default: '' },
  noMinimum: { type: Boolean, default: false },
};

const criteriaSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    apps: {
      Instagram: appRule,
      Facebook: appRule,
      Snapchat: appRule,
      'WhatsApp clips': appRule,
      'Private feedback': appRule,
    },
    holdSuddenJump: { type: Boolean, default: true },
    recheckMonthly: { type: Boolean, default: true },
    oneAccountPerPhone: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Criteria = mongoose.model('Criteria', criteriaSchema);

export const defaultCriteria = () => ({
  key: 'default',
  apps: {
    Instagram: { minFollowers: 500, minPosts: 10, minAgeMonths: 3, alsoNeeded: 'Public account, set to creator or business', noMinimum: false },
    Facebook: { minFollowers: 300, minPosts: 5, minAgeMonths: 3, alsoNeeded: 'A public page', noMinimum: false },
    Snapchat: { minFollowers: 100, minPosts: 0, minAgeMonths: 3, alsoNeeded: 'Public Profile turned on', noMinimum: false },
    'WhatsApp clips': { minFollowers: 0, minPosts: 0, minAgeMonths: 0, alsoNeeded: 'Verified mobile number', noMinimum: true },
    'Private feedback': { minFollowers: 0, minPosts: 0, minAgeMonths: 0, alsoNeeded: 'Verified mobile number', noMinimum: true },
  },
  holdSuddenJump: true,
  recheckMonthly: true,
  oneAccountPerPhone: true,
});
