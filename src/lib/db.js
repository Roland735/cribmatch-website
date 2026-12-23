import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;

const globalForMongoose = globalThis;

let cached = globalForMongoose._mongoose;

if (!cached) {
  cached = { conn: null, promise: null };
  globalForMongoose._mongoose = cached;
}

export async function dbConnect() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    if (!uri) {
      cached.promise = Promise.reject(new Error("MONGODB_URI is not set"));
    } else {
      cached.promise = mongoose.connect(uri, { bufferCommands: false });
    }
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

const UserSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true, trim: true },
    name: { type: String, default: "", trim: true },
    password: {
      salt: { type: String, required: true },
      hash: { type: String, required: true },
    },
    role: {
      type: String,
      enum: ["user", "agent", "admin"],
      default: "user",
      index: true,
    },
    whatsappVerified: { type: Boolean, default: false, index: true },
    whatsappVerifiedAt: { type: Date, default: null },
    failedLoginAttempts: { type: Number, default: 0, min: 0 },
    lastFailedLoginAt: { type: Date, default: null },
    lockedUntil: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

export const User = mongoose.models.User || mongoose.model("User", UserSchema);

const OtpChallengeSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, trim: true, index: true },
    purpose: {
      type: String,
      required: true,
      enum: ["signup", "reset_password", "first_web_login"],
      index: true,
    },
    codeSalt: { type: String, required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0, min: 0 },
    sendCount: { type: Number, default: 0, min: 0 },
    lastSentAt: { type: Date, default: null },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

OtpChallengeSchema.index({ phone: 1, purpose: 1 }, { unique: true });
OtpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 });

export const OtpChallenge =
  mongoose.models.OtpChallenge || mongoose.model("OtpChallenge", OtpChallengeSchema);
