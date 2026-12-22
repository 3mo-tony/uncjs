import { model, Schema } from 'mongoose'

/** Logins, codes and everything else that works for a limited time. */
const authTokenSchema = new Schema(
  {
    type: { type: String, required: true },
    tokenHash: { type: String, required: true, unique: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    /** How often a code was guessed */
    attempts: { type: Number, required: true, default: 0 },
    // MongoDB removes expired tokens by itself.
    expiresAt: { type: Date, required: true, expires: 0 }
  },
  { timestamps: true }
)

export const AuthTokenModel = model('AuthToken', authTokenSchema)
