import mongoose from 'mongoose';
import { ENVIRONMENTS } from '../utils/constants.js';

const environmentConfigSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },
    isSecret: {
      type: Boolean,
      default: false,
    },
    required: {
      type: Boolean,
      default: true,
    },
    // Populated ONLY for non-secret configuration values.
    plainValue: {
      type: String,
      default: '',
      maxlength: 500,
    },
    // HMAC-SHA256 fingerprint for constant-time secret drift checks.
    // Raw secret values are never stored or returned.
    secretFingerprint: {
      type: String,
      default: '',
      select: false,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.secretFingerprint;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.secretFingerprint;
        delete ret.__v;
        return ret;
      },
    },
  }
);

environmentConfigSchema.index({ project: 1, environment: 1, key: 1 }, { unique: true });

export const EnvironmentConfig =
  mongoose.models.EnvironmentConfig ||
  mongoose.model('EnvironmentConfig', environmentConfigSchema);
