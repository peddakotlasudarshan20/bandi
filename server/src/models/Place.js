import mongoose from 'mongoose';

// The part of a place that trips and users keep a copy of.
export const placeFields = {
  id: { type: String, required: true },
  name: { type: String, required: true },
  area: { type: String, default: '' },
  lat: { type: Number, required: true },
  lon: { type: Number, required: true },
};

// Places found by the search. Keeping them means the browser sends only an id, and
// the coordinates always come from the search and never from the visitor.
const placeSchema = new mongoose.Schema(placeFields);
placeSchema.index({ id: 1 }, { unique: true });

export const Place = mongoose.model('Place', placeSchema);
