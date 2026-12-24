import { ALLOWED_TRANSITIONS, ROLES } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { Complaint } from '../models/Complaint.js';

/**
 * Pure validation function for complaint workflow transitions.
 * Returns { allowed: true } or { allowed: false, statusCode, reason }.
 */
export function validateTransition({
  currentStatus,
  nextStatus,
  actorRole,
  isAssignedWorker = false,
  note = '',
  rejectionReason = '',
  hasAfterImage = false,
  isReassign = false,
  sameWorker = false,
}) {
  const statusMap = ALLOWED_TRANSITIONS[currentStatus];
  if (!statusMap) {
    return { allowed: false, statusCode: 409, reason: `Unknown current status: ${currentStatus}.` };
  }

  const allowedRoles = statusMap[nextStatus];
  if (!allowedRoles) {
    return {
      allowed: false,
      statusCode: 409,
      reason: `Cannot transition complaint from ${currentStatus} to ${nextStatus}.`,
    };
  }

  if (!allowedRoles.includes(actorRole)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: `Role ${actorRole} is not permitted to transition from ${currentStatus} to ${nextStatus}.`,
    };
  }

  if (actorRole === ROLES.WORKER && !isAssignedWorker) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Only the currently assigned worker can update this complaint.',
    };
  }

  if (currentStatus === nextStatus && nextStatus === 'ASSIGNED') {
    if (!isReassign) {
      return {
        allowed: false,
        statusCode: 409,
        reason: 'Complaint is already assigned; provide reassignment details.',
      };
    }
    if (sameWorker) {
      return {
        allowed: false,
        statusCode: 409,
        reason: 'Select a different worker to reassign this complaint.',
      };
    }
  }

  // Reassigning from ASSIGNED, ACCEPTED, or IN_PROGRESS requires a note
  if (
    actorRole === ROLES.ADMIN &&
    nextStatus === 'ASSIGNED' &&
    ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(currentStatus) &&
    !String(note || '').trim()
  ) {
    return {
      allowed: false,
      statusCode: 400,
      reason: 'A note is required when reassigning a complaint to another worker.',
    };
  }

  if (nextStatus === 'SUBMITTED_FOR_VERIFICATION') {
    if (!hasAfterImage) {
      return {
        allowed: false,
        statusCode: 400,
        reason: 'An after-cleanup photo is required to submit evidence.',
      };
    }
    if (!String(note || '').trim()) {
      return {
        allowed: false,
        statusCode: 400,
        reason: 'A completion note is required to submit evidence.',
      };
    }
  }

  if (currentStatus === 'SUBMITTED_FOR_VERIFICATION' && nextStatus === 'IN_PROGRESS') {
    if (!String(rejectionReason || note || '').trim()) {
      return {
        allowed: false,
        statusCode: 400,
        reason: 'A rejection reason is required when returning work to the worker.',
      };
    }
  }

  return { allowed: true };
}

/**
 * Atomic workflow status transition using findOneAndUpdate guarded by current status.
 * History and evidence arrays are append-only and never deleted.
 */
export async function transitionComplaintStatus({
  complaintId,
  expectedStatus,
  nextStatus,
  actorId,
  actorRole,
  note = '',
  assignedWorkerId = undefined,
  submission = undefined,
  reviewUpdate = undefined,
  isReassign = false,
}) {
  const existing = await Complaint.findById(complaintId);
  if (!existing) {
    throw new AppError(404, 'Complaint not found.');
  }

  const currentStatus = expectedStatus || existing.status;
  if (existing.status !== currentStatus) {
    throw new AppError(
      409,
      `Complaint status changed to ${existing.status}. Please refresh and try again.`
    );
  }

  const isAssignedWorker =
    existing.assignedWorker && String(existing.assignedWorker) === String(actorId);
  const sameWorker =
    Boolean(assignedWorkerId) &&
    Boolean(existing.assignedWorker) &&
    String(existing.assignedWorker) === String(assignedWorkerId);

  const check = validateTransition({
    currentStatus: existing.status,
    nextStatus,
    actorRole,
    isAssignedWorker,
    note,
    rejectionReason: reviewUpdate?.rejectionReason || '',
    hasAfterImage: Boolean(submission?.afterImage),
    isReassign,
    sameWorker,
  });

  if (!check.allowed) {
    throw new AppError(check.statusCode, check.reason);
  }

  const now = new Date();
  const historyEntry = {
    from: existing.status,
    to: nextStatus,
    actorId,
    actorRole,
    note: String(note || reviewUpdate?.rejectionReason || '').trim(),
    at: now,
  };

  const update = {
    $set: { status: nextStatus },
    $push: { statusHistory: historyEntry },
  };

  if (nextStatus === 'ASSIGNED' && assignedWorkerId) {
    update.$set.assignedWorker = assignedWorkerId;
    update.$set.assignedAt = now;
  }

  if (nextStatus === 'VERIFIED') {
    update.$set.verifiedAt = now;
  }

  if (submission) {
    update.$push.submissions = submission;
  }

  const filter = {
    _id: complaintId,
    status: existing.status,
  };

  // For approval/rejection, atomically update the latest pending submission as well
  if (reviewUpdate && existing.submissions.length > 0) {
    const latestPendingIdx = [...existing.submissions]
      .reverse()
      .findIndex((s) => s.decision === 'PENDING');
    if (latestPendingIdx === -1) {
      throw new AppError(409, 'No pending verification submission found for this complaint.');
    }
    const targetIdx = existing.submissions.length - 1 - latestPendingIdx;
    update.$set[`submissions.${targetIdx}.decision`] = reviewUpdate.decision;
    update.$set[`submissions.${targetIdx}.reviewedBy`] = actorId;
    update.$set[`submissions.${targetIdx}.reviewedAt`] = now;
    if (reviewUpdate.rejectionReason) {
      update.$set[`submissions.${targetIdx}.rejectionReason`] = String(
        reviewUpdate.rejectionReason
      ).trim();
    }
  }

  const updated = await Complaint.findOneAndUpdate(filter, update, {
    returnDocument: 'after',
  });

  if (!updated) {
    throw new AppError(
      409,
      'Complaint status was modified concurrently. Please refresh and try again.'
    );
  }

  return updated;
}
