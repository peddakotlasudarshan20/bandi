import mongoose from 'mongoose';

// A permanent record of what happened, for the admin page. The user's name is
// copied in so that an old entry still reads correctly after a change.
const activityLogSchema = new mongoose.Schema({
  action: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  userName: { type: String, default: '' },
  detail: { type: String, default: '' },
  at: { type: Date, default: Date.now },
});

activityLogSchema.index({ at: -1 });
activityLogSchema.index({ action: 1, at: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
