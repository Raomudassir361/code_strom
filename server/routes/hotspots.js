import { Router } from 'express';
import { computeHotspots } from '../algorithms/hotspots.js';
import { HOTSPOT_CONFIG, ROLES } from '../config/constants.js';
import { requireAuth, requireDb, requireRole } from '../middleware/auth.js';
import { Complaint } from '../models/Complaint.js';

const router = Router();

router.use(requireDb, requireAuth, requireRole(ROLES.ADMIN));

router.get('/', async (_req, res) => {
  const cutoffDate = new Date(Date.now() - HOTSPOT_CONFIG.lookbackDays * 24 * 60 * 60 * 1000);

  const complaints = await Complaint.find({
    $or: [{ status: { $ne: 'VERIFIED' } }, { createdAt: { $gte: cutoffDate } }],
  })
    .select('code category area status severity effectiveScore priorityLevel location createdAt isDemo')
    .lean();

  const hotspots = computeHotspots(complaints);
  const byId = new Map(complaints.map((c) => [String(c._id), c]));

  const enriched = hotspots.map((h) => ({
    ...h,
    complaints: h.complaintIds
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((c) => ({
        id: String(c._id),
        code: c.code,
        category: c.category,
        area: c.area,
        status: c.status,
        severity: c.severity,
        effectiveScore: c.effectiveScore,
        priorityLevel: c.priorityLevel,
        createdAt: c.createdAt,
        isDemo: Boolean(c.isDemo),
      })),
  }));

  res.json({
    hotspots: enriched,
    summary: {
      totalHotspots: enriched.length,
      high: enriched.filter((h) => h.level === 'High').length,
      medium: enriched.filter((h) => h.level === 'Medium').length,
      low: enriched.filter((h) => h.level === 'Low').length,
    },
    hasDemoData: complaints.some((c) => c.isDemo),
  });
});

export default router;
