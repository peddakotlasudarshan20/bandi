import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true },
    email: { type: String, lowercase: true, trim: true },
    // True once the owner of the address has proved it, through Google or a reset link.
    emailVerified: { type: Boolean, default: false },
    // Accounts made with Google have no password until the farmer sets one.
    passwordHash: { type: String, select: false },
    googleId: { type: String, select: false },
    town: { type: String, required: true },
    role: { type: String, enum: ['farmer', 'admin'], default: 'farmer' },
    blocked: { type: Boolean, default: false },
    // Part of every session. Raising it signs the user out everywhere.
    sessionVersion: { type: Number, default: 0 },
    resetHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    sample: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// Unique only among accounts that have these fields.
const whenSet = (field) => ({ unique: true, partialFilterExpression: { [field]: { $type: 'string' } } });
userSchema.index({ email: 1 }, whenSet('email'));
userSchema.index({ googleId: 1 }, whenSet('googleId'));

userSchema.methods.toPublic = function toPublic() {
  return { id: this.id, name: this.name, phone: this.phone, email: this.email, town: this.town, role: this.role };
};

export const User = mongoose.model('User', userSchema);
