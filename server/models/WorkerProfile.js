import mongoose from 'mongoose';
import { AREAS, AVAILABILITY } from '../config/constants.js';

const workerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    baseLocation: {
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
          message: 'baseLocation coordinates must be valid [lng, lat].',
        },
      },
    },
    assignedArea: {
      type: String,
      enum: AREAS,
      required: true,
    },
    availability: {
      type: String,
      enum: AVAILABILITY,
      default: 'AVAILABLE',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

workerProfileSchema.index({ baseLocation: '2dsphere' });
workerProfileSchema.index({ assignedArea: 1, availability: 1 });

export const WorkerProfile =
  mongoose.models.WorkerProfile || mongoose.model('WorkerProfile', workerProfileSchema);
