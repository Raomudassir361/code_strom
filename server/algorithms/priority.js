import { PRIORITY_CONFIG } from '../config/constants.js';

export function getPriorityLevel(score) {
  for (const band of PRIORITY_CONFIG.levels) {
    if (score >= band.minScore) return band.level;
  }
  return 'Low';
}

export function getWaitingPoints(waitingDays) {
  for (const bracket of PRIORITY_CONFIG.waitingBrackets) {
    if (waitingDays >= bracket.minDays) return bracket.points;
  }
  return 0;
}

export function getSupportPoints(supportCount) {
  for (const bracket of PRIORITY_CONFIG.supportBrackets) {
    if (supportCount >= bracket.minCount) return bracket.points;
  }
  return 0;
}

export function calculatePriority({
  severity,
  locationType,
  createdAt,
  now = new Date(),
  supportCount = 0,
  override = null,
  status = 'PENDING',
  existingScore = null,
  existingBreakdown = null,
}) {
  // Freeze calculated score once VERIFIED
  if (status === 'VERIFIED' && existingBreakdown && existingScore !== null) {
    const effectiveScore =
      override && typeof override.score === 'number' ? override.score : existingScore;
    return {
      priorityScore: existingScore,
      priorityBreakdown: existingBreakdown,
      effectiveScore,
      priorityLevel: getPriorityLevel(effectiveScore),
      frozen: true,
    };
  }

  const severityScore = PRIORITY_CONFIG.severityPoints[severity] ?? 10;
  const locationScore = PRIORITY_CONFIG.locationPoints[locationType] ?? 8;

  const createdDate = createdAt ? new Date(createdAt) : new Date(now);
  const nowDate = new Date(now);
  const elapsedMs = Math.max(0, nowDate.getTime() - createdDate.getTime());
  const waitingDays = Math.floor(elapsedMs / (1000 * 60 * 60 * 24));
  const waitingScore = getWaitingPoints(waitingDays);

  const safeSupportCount = Math.max(0, Math.floor(Number(supportCount) || 0));
  const supportScore = getSupportPoints(safeSupportCount);

  const rawScore = severityScore + locationScore + waitingScore + supportScore;
  const priorityScore = Math.min(PRIORITY_CONFIG.maxScore, Math.max(0, rawScore));

  const effectiveScore =
    override && typeof override.score === 'number'
      ? Math.min(100, Math.max(0, override.score))
      : priorityScore;

  const parts = [
    `${severity} severity (+${severityScore})`,
    `${locationType} location (+${locationScore})`,
    waitingDays === 0
      ? 'reported today (+0)'
      : `waiting ${waitingDays} full day${waitingDays === 1 ? '' : 's'} (+${waitingScore})`,
    safeSupportCount === 0
      ? 'no community support yet (+0)'
      : `${safeSupportCount} community support${safeSupportCount === 1 ? '' : 's'} (+${supportScore})`,
  ];

  const level = getPriorityLevel(effectiveScore);
  const overrideNote =
    override && typeof override.score === 'number'
      ? ` Admin override sets effective priority to ${effectiveScore} (${level}) while preserving the calculated score of ${priorityScore}.`
      : '';

  const explanation = `Calculated score ${priorityScore}/100 from ${parts.join(', ')}.${overrideNote}`;

  return {
    priorityScore,
    priorityBreakdown: {
      severity: severityScore,
      location: locationScore,
      waiting: waitingScore,
      support: supportScore,
      waitingDays,
      supportCount: safeSupportCount,
      explanation,
    },
    effectiveScore,
    priorityLevel: level,
    frozen: false,
  };
}
