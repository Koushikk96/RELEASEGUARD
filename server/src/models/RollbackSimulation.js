import mongoose from 'mongoose';
import { ENVIRONMENTS } from '../utils/constants.js';

const simulationStepSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Passed', 'Warning', 'Skipped'], default: 'Passed' },
    detail: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const rollbackSimulationSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    sourceDeployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      required: true,
    },
    targetDeployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      required: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
    },
    fromVersion: {
      type: String,
      required: true,
      trim: true,
    },
    targetVersion: {
      type: String,
      required: true,
      trim: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: 'Pre-production risk mitigation simulation',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['Simulated', 'CompletedWithWarnings'],
      default: 'Simulated',
    },
    // Explicitly marks every record as a simulation (never real infrastructure mutation).
    isSimulation: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    riskDelta: {
      sourceScore: { type: Number, min: 0, max: 100, default: null },
      targetScore: { type: Number, min: 0, max: 100, default: null },
    },
    steps: {
      type: [simulationStepSchema],
      default: [],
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

rollbackSimulationSchema.index({ project: 1, createdAt: -1 });

export const RollbackSimulation =
  mongoose.models.RollbackSimulation ||
  mongoose.model('RollbackSimulation', rollbackSimulationSchema);
