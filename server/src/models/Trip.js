import mongoose from 'mongoose';

const loadSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  crop: { type: String, required: true },
  kg: { type: Number, required: true, min: 1 },
  addedAt: { type: Date, default: Date.now },
});

const tripSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    from: { type: String, required: true },
    market: { type: String, required: true },
    pickup: { type: String, required: true, trim: true },
    departAt: { type: Date, required: true },
    capacityKg: { type: Number, required: true },
    // Kept beside the loads so that a booking can check space and take it in one atomic update.
    bookedKg: { type: Number, required: true, min: 0 },
    hireRupees: { type: Number, required: true },
    note: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['open', 'cancelled'], default: 'open' },
    loads: [loadSchema],
    sample: { type: Boolean, default: false },
  },
  { timestamps: true },
);

tripSchema.index({ status: 1, departAt: 1 });
tripSchema.index({ 'loads.farmer': 1 });

export const Trip = mongoose.model('Trip', tripSchema);
