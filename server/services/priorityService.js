import { PRIORITY_REFRESH_INTERVAL_MS } from '../config/constants.js';
import { calculatePriority } from '../algorithms/priority.js';
import { Complaint } from '../models/Complaint.js';

export async function recomputeComplaintPriority(complaintId, { supportCountOverride = null } = {}) {
  const complaint = await Complaint.findById(complaintId);
  if (!complaint) return null;
  if (complaint.status === 'VERIFIED') return complaint;

  const supportCount =
    supportCountOverride !== null ? supportCountOverride : complaint.supportCount || 0;

  const result = calculatePriority({
    severity: complaint.severity,
    locationType: complaint.locationType,
    createdAt: complaint.createdAt,
    supportCount,
    override: complaint.override,
    status: complaint.status,
    existingScore: complaint.priorityScore,
    existingBreakdown: complaint.priorityBreakdown,
  });

  complaint.supportCount = supportCount;
  complaint.priorityScore = result.priorityScore;
  complaint.priorityBreakdown = result.priorityBreakdown;
  complaint.effectiveScore = result.effectiveScore;
  complaint.priorityLevel = result.priorityLevel;
  await complaint.save();
  return complaint;
}

export async function refreshAllUnverifiedPriorities() {
  const complaints = await Complaint.find({ status: { $ne: 'VERIFIED' } }).select(
    'severity locationType createdAt supportCount override status priorityScore priorityBreakdown effectiveScore priorityLevel'
  );

  const now = new Date();
  let updatedCount = 0;

  const ops = [];
  for (const c of complaints) {
    const result = calculatePriority({
      severity: c.severity,
      locationType: c.locationType,
      createdAt: c.createdAt,
      now,
      supportCount: c.supportCount,
      override: c.override,
      status: c.status,
      existingScore: c.priorityScore,
      existingBreakdown: c.priorityBreakdown,
    });

    if (
      c.priorityScore !== result.priorityScore ||
      c.effectiveScore !== result.effectiveScore ||
      c.priorityLevel !== result.priorityLevel ||
      c.priorityBreakdown?.waiting !== result.priorityBreakdown.waiting ||
      c.priorityBreakdown?.waitingDays !== result.priorityBreakdown.waitingDays
    ) {
      ops.push({
        updateOne: {
          filter: { _id: c._id, status: { $ne: 'VERIFIED' } },
          update: {
            $set: {
              priorityScore: result.priorityScore,
              priorityBreakdown: result.priorityBreakdown,
              effectiveScore: result.effectiveScore,
              priorityLevel: result.priorityLevel,
            },
          },
        },
      });
    }
  }

  if (ops.length > 0) {
    const res = await Complaint.bulkWrite(ops);
    updatedCount = res.modifiedCount || 0;
  }

  return { scanned: complaints.length, updated: updatedCount };
}

let refreshTimer = null;

export function startPriorityRefreshScheduler() {
  if (refreshTimer) return;
  refreshTimer = setInterval(() => {
    refreshAllUnverifiedPriorities().catch((err) => {
      console.error('[priority-refresh] Failed:', err?.message || err);
    });
  }, PRIORITY_REFRESH_INTERVAL_MS);
  if (typeof refreshTimer.unref === 'function') {
    refreshTimer.unref();
  }
}
