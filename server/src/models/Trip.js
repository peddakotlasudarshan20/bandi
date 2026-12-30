import mongoose from 'mongoose';
import { placeFields } from './Place.js';

const loadSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  crop: { type: String, required: true },
  kg: { type: Number, required: true, min: 1 },
  addedAt: { type: Date, default: Date.now },
  // The farmer pays the driver directly. This only records what they said about it:
  // due, then sent (the farmer says so), then received (the arranger checked with the driver).
  payment: {
    status: { type: String, enum: ['due', 'sent', 'received'], default: 'due' },
    rupees: { type: Number, default: null },
    at: { type: Date, default: null },
  },
});

const driverSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    vehicle: { type: String, default: '' },
    upi: { type: String, default: '' },
  },
  { _id: false },
);

const tripSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    from: { type: String, required: true },
    origin: { type: new mongoose.Schema(placeFields, { _id: false }) },
    market: { type: String, required: true },
    pickup: { type: String, required: true, trim: true },
    departAt: { type: Date, required: true },
    capacityKg: { type: Number, required: true },
    // Kept beside the loads so that a booking can check space and take it in one atomic update.
    bookedKg: { type: Number, required: true, min: 0 },
    hireRupees: { type: Number, required: true },
    driver: { type: driverSchema },
    // Set when the arranger closes bookings. After that nobody joins or leaves, so shares are final.
    closedAt: { type: Date, default: null },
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
