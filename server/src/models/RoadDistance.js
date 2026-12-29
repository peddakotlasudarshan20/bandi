import mongoose from 'mongoose';

const roadDistanceSchema = new mongoose.Schema({
  from: { type: String, required: true },
  to: { type: String, required: true },
  km: { type: Number, required: true },
  minutes: { type: Number, required: true },
});
roadDistanceSchema.index({ from: 1, to: 1 }, { unique: true });

export const RoadDistance = mongoose.model('RoadDistance', roadDistanceSchema);
