import { model, Schema } from 'mongoose'

/** Logins, email verifications and password resets. */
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
    // MongoDB removes expired tokens by itself.
    expiresAt: { type: Date, required: true, expires: 0 }
  },
  { timestamps: true }
)

export const AuthTokenModel = model('AuthToken', authTokenSchema)
