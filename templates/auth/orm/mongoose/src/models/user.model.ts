import { model, Schema } from 'mongoose'

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, required: true, default: 'user' },
    emailVerifiedAt: { type: Date, default: null }
  },
  { timestamps: true }
)

export const UserModel = model('User', userSchema)
