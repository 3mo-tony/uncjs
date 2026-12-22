import { model, Schema } from 'mongoose'

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    // @if email
    // @if both
    email: { type: String, unique: true, sparse: true },
    // @else
    // Sparse, so that the index still fits when a second identifier is added.
    email: { type: String, required: true, unique: true, sparse: true },
    // @end
    emailVerifiedAt: { type: Date },
    // @end
    // @if phone
    // @if both
    phone: { type: String, unique: true, sparse: true },
    // @else
    // Sparse, so that the index still fits when a second identifier is added.
    phone: { type: String, required: true, unique: true, sparse: true },
    // @end
    phoneVerifiedAt: { type: Date },
    // @end
    // @if username
    username: { type: String, unique: true, sparse: true },
    // @end
    // @if password
    passwordHash: { type: String },
    // @end
    // @if google
    googleId: { type: String, unique: true, sparse: true },
    // @end
    // @if apple
    appleId: { type: String, unique: true, sparse: true },
    // @end
    // @if otp2
    otpEnabled: { type: Boolean, default: false },
    // @end
    // @if totp
    totpSecret: { type: String },
    totpStep: { type: Number },
    // @end
    role: { type: String, required: true, default: 'user' }
  },
  { timestamps: true }
)

export const UserModel = model('User', userSchema)
