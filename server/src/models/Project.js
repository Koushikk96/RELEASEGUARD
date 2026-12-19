import mongoose from 'mongoose';
import { PROJECT_STATUSES } from '../utils/constants.js';

const memberSubSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    repositoryUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    techStack: {
      type: [String],
      default: [],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: {
      type: [memberSubSchema],
      default: [],
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectSchema.index({ name: 1, owner: 1 });
projectSchema.index({ 'members.user': 1 });

export const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);
