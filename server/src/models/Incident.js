import mongoose from 'mongoose';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Open',
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    deployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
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

incidentSchema.index({ project: 1, status: 1, severity: 1 });
incidentSchema.index({ createdAt: -1 });

export const Incident = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);
