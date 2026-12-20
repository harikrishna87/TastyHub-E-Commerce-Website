import mongoose, { Schema, Document } from 'mongoose';

export interface IUserSession extends Document {
  user: mongoose.Types.ObjectId;
  rememberToken: string;
  refreshTokenHash?: string;
  refreshExpiresAt?: Date;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
  rememberMe?: boolean;
}

const UserSessionSchema = new Schema<IUserSession>({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rememberToken: {
    type: String,
    required: true,
    unique: true
  },
  refreshTokenHash: {
    type: String,
    unique: true,
    sparse: true,
  },
  refreshExpiresAt: {
    type: Date,
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  rememberMe: {
    type: Boolean,
    default: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 }
  }
}, { timestamps: true });

const UserSession = mongoose.model<IUserSession>('UserSession', UserSessionSchema);
export default UserSession;
