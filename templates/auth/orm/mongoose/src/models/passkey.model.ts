// @file passkey
import { model, Schema } from 'mongoose'

const passkeySchema = new Schema(
  {
    credentialId: { type: String, required: true, unique: true },
    publicKey: { type: String, required: true },
    counter: { type: Number, required: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    }
  },
  { timestamps: true }
)

export const PasskeyModel = model('Passkey', passkeySchema)
