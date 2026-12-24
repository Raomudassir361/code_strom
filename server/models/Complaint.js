import mongoose from 'mongoose';
import {
  AREAS,
  CATEGORIES,
  DUPLICATE_REVIEW_STATUSES,
  LOCATION_TYPES,
  ROLES,
  SEVERITIES,
  STATUSES,
} from '../config/constants.js';

const statusHistorySchema = new mongoose.Schema(
  {
    from: { type: String, default: null },
    to: { type: String, enum: STATUSES, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: Object.values(ROLES), required: true },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    at: { type: Date, default: Date.now, required: true },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    afterImage: { type: String, required: true }, // references images._id
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    submittedAt: { type: Date, default: Date.now, required: true },
    decision: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: true }
);

const overrideRecordSchema = new mongoose.Schema(
  {
    score: { type: Number, required: true, min: 0, max: 100 },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now, required: true },
  },
  { _id: false }
);

const duplicateReferenceSchema = new mongoose.Schema(
  {
    matchedComplaintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
    },
    matchedCode: { type: String, required: true },
    distanceMeters: { type: Number, required: true },
    reviewStatus: {
      type: String,
      enum: DUPLICATE_REVIEW_STATUSES,
      default: 'PENDING',
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: true }
);

const complaintSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    citizenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      required: true,
    },
    locationType: {
      type: String,
      enum: LOCATION_TYPES,
      required: true,
    },
    area: {
      type: String,
      enum: AREAS,
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
        validate: {
          validator(arr) {
            return (
              Array.isArray(arr) &&
              arr.length === 2 &&
              arr[0] >= -180 &&
              arr[0] <= 180 &&
              arr[1] >= -90 &&
              arr[1] <= 90
            );
          },
          message: 'location coordinates must be valid [lng, lat].',
        },
      },
    },
    beforeImage: {
      type: String,
      required: true, // references images._id
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'PENDING',
      required: true,
    },
    priorityScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    priorityBreakdown: {
      severity: { type: Number, default: 0 },
      location: { type: Number, default: 0 },
      waiting: { type: Number, default: 0 },
      support: { type: Number, default: 0 },
      waitingDays: { type: Number, default: 0 },
      supportCount: { type: Number, default: 0 },
      explanation: { type: String, default: '' },
    },
    override: {
      type: overrideRecordSchema,
      default: null,
    },
    overrideHistory: {
      type: [overrideRecordSchema],
      default: [],
    },
    effectiveScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    priorityLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Low',
    },
    assignedWorker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    supportCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    duplicateReferences: {
      type: [duplicateReferenceSchema],
      default: [],
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    submissions: {
      type: [submissionSchema],
      default: [],
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

complaintSchema.index({ location: '2dsphere' });
complaintSchema.index({ status: 1, effectiveScore: -1 });
complaintSchema.index({ citizenId: 1, createdAt: -1 });
complaintSchema.index({ assignedWorker: 1, status: 1 });
complaintSchema.index({ category: 1, status: 1, createdAt: -1 });
complaintSchema.index({ area: 1, status: 1 });

export const Complaint =
  mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);
