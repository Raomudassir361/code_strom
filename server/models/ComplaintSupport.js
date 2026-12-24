import mongoose from 'mongoose';

const complaintSupportSchema = new mongoose.Schema(
  {
    complaintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

complaintSupportSchema.index({ complaintId: 1, userId: 1 }, { unique: true });

export const ComplaintSupport =
  mongoose.models.ComplaintSupport ||
  mongoose.model('ComplaintSupport', complaintSupportSchema);
