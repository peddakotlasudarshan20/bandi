import mongoose from 'mongoose';

const priceReportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    market: { type: String, required: true },
    crop: { type: String, required: true },
    rupeesPerKg: { type: Number, required: true },
    soldOn: { type: String, required: true }, // YYYY-MM-DD in India
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    sample: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// One price per farmer, market, crop and day. Reporting again corrects the first one.
priceReportSchema.index({ reporter: 1, market: 1, crop: 1, soldOn: 1 }, { unique: true });
priceReportSchema.index({ crop: 1, soldOn: -1 });

export const PriceReport = mongoose.model('PriceReport', priceReportSchema);
