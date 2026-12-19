import mongoose from 'mongoose';
import { DEPLOYMENT_STATUSES, ENVIRONMENTS } from '../utils/constants.js';

const buildLogSchema = new mongoose.Schema(
  {
    timestamp: { type: Date, default: Date.now },
    level: { type: String, enum: ['info', 'warn', 'error'], default: 'info' },
    stage: { type: String, trim: true, maxlength: 40, default: 'system' },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { _id: false }
);

const historyEntrySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: [...DEPLOYMENT_STATUSES, null], default: null },
    toStatus: { type: String, enum: DEPLOYMENT_STATUSES, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const testResultsSchema = new mongoose.Schema(
  {
    passed: { type: Number, min: 0, default: 0 },
    failed: { type: Number, min: 0, default: 0 },
    skipped: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0, default: 0 },
    durationMs: { type: Number, min: 0, default: 0 },
    summary: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const deploymentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    version: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    branch: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: 'main',
    },
    commitHash: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 7,
      maxlength: 40,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: DEPLOYMENT_STATUSES,
      default: 'Pending',
      index: true,
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    buildLogs: {
      type: [buildLogSchema],
      default: [],
    },
    testResults: {
      type: testResultsSchema,
      default: () => ({ passed: 0, failed: 0, skipped: 0, total: 0, durationMs: 0, summary: '' }),
    },
    hasRollbackPlan: {
      type: Boolean,
      default: false,
    },
    rollbackPlanNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    releaseNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
    riskSnapshot: {
      score: { type: Number, min: 0, max: 100, default: null },
      classification: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', null],
        default: null,
      },
      readiness: {
        type: String,
        enum: ['READY', 'CAUTION', 'BLOCKED', null],
        default: null,
      },
      evaluatedAt: { type: Date, default: null },
    },
    completedAt: {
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

deploymentSchema.index({ project: 1, environment: 1, createdAt: -1 });
deploymentSchema.index({ createdAt: -1 });

export const Deployment = mongoose.models.Deployment || mongoose.model('Deployment', deploymentSchema);
