import bcrypt from 'bcrypt';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { calculatePriority } from '../algorithms/priority.js';
import { AUTH_CONFIG, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { Complaint } from '../models/Complaint.js';
import { ComplaintSupport } from '../models/ComplaintSupport.js';
import { User } from '../models/User.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { ensureCounterAtLeast, nextComplaintCode } from '../services/counterService.js';
import { sanitizeAndStoreImage } from '../services/imageService.js';

function loadAssetOrFallbackBuffer(kind = 'before') {
  const imagesDir = path.resolve('src/assets/images');
  if (fs.existsSync(imagesDir)) {
    const files = fs.readdirSync(imagesDir);
    const match = files.find((f) =>
      kind === 'after' ? f.includes('cleanup_after') : f.includes('overflowing_before')
    );
    if (match) {
      return fs.readFileSync(path.join(imagesDir, match));
    }
  }
  return null;
}

async function createDemoImage(kind) {
  const existingBuf = loadAssetOrFallbackBuffer(kind);
  if (existingBuf) {
    return sanitizeAndStoreImage(existingBuf, { purpose: kind, isDemo: true });
  }
  // Minimal valid generated JPEG fallback if asset file is absent
  const bg =
    kind === 'after'
      ? { r: 22, g: 163, b: 74 }
      : { r: 100, g: 116, b: 139 };
  const buf = await sharp({
    create: { width: 800, height: 600, channels: 3, background: bg },
  })
    .jpeg({ quality: 80 })
    .toBuffer();
  return sanitizeAndStoreImage(buf, { purpose: kind, isDemo: true });
}

function daysAgo(n, hourOffset = 0) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000 - hourOffset * 60 * 60 * 1000);
}

export async function seedDemoIfNeeded() {
  if (!env.seedDemo) {
    return { seeded: false, reason: 'disabled' };
  }
  if (env.demoPassword.length < 8) {
    console.log('[seed] Skipping demo seed (DEMO_PASSWORD must be 8+ characters).');
    return { seeded: false, reason: 'missing_password' };
  }

  const existingDemoCount = await Complaint.countDocuments({ isDemo: true });
  const targetDemoCount = 50;
  if (existingDemoCount >= targetDemoCount) {
    return { seeded: false, reason: 'exists', count: existingDemoCount };
  }

  const admin = await User.findOne({ role: ROLES.ADMIN }).lean();
  const passwordHash = await bcrypt.hash(env.demoPassword, AUTH_CONFIG.bcryptRounds);

  const citizenSpecs = [
    { fullName: 'Amina Siddiqui', email: 'citizen1@demo.local', phone: '0300-0001001' },
    { fullName: 'Bilal Ahmed', email: 'citizen2@demo.local', phone: '0300-0001002' },
    { fullName: 'Sana Farooq', email: 'citizen3@demo.local', phone: '0300-0001003' },
    { fullName: 'Usman Tariq', email: 'citizen4@demo.local', phone: '0300-0001004' },
    { fullName: 'Hira Kamran', email: 'citizen5@demo.local', phone: '0300-0001005' },
  ];

  const citizens = [];
  for (const spec of citizenSpecs) {
    let user = await User.findOne({ email: spec.email });
    if (!user) {
      user = await User.create({
        ...spec,
        passwordHash,
        role: ROLES.CITIZEN,
        isActive: true,
        isDemo: true,
      });
    }
    citizens.push(user);
  }

  const workerSpecs = [
    {
      fullName: 'Imran Qureshi',
      email: 'worker1@demo.local',
      phone: '0312-0002001',
      assignedArea: 'Gulshan-e-Iqbal',
      lat: 24.9205,
      lng: 67.0875,
      availability: 'AVAILABLE',
    },
    {
      fullName: 'Faisal Raza',
      email: 'worker2@demo.local',
      phone: '0312-0002002',
      assignedArea: 'Saddar',
      lat: 24.861,
      lng: 67.0285,
      availability: 'AVAILABLE',
    },
    {
      fullName: 'Nadeem Malik',
      email: 'worker3@demo.local',
      phone: '0312-0002003',
      assignedArea: 'Clifton',
      lat: 24.8142,
      lng: 67.031,
      availability: 'BUSY',
    },
    {
      fullName: 'Kamran Baloch',
      email: 'worker4@demo.local',
      phone: '0312-0002004',
      assignedArea: 'Korangi',
      lat: 24.839,
      lng: 67.121,
      availability: 'AVAILABLE',
    },
    {
      fullName: 'Zeeshan Ali',
      email: 'worker5@demo.local',
      phone: '0312-0002005',
      assignedArea: 'North Nazimabad',
      lat: 24.9375,
      lng: 67.043,
      availability: 'OFFLINE',
    },
  ];

  const workers = [];
  for (const spec of workerSpecs) {
    let user = await User.findOne({ email: spec.email });
    if (!user) {
      user = await User.create({
        fullName: spec.fullName,
        email: spec.email,
        passwordHash,
        phone: spec.phone,
        role: ROLES.WORKER,
        isActive: true,
        isDemo: true,
      });
    }
    await WorkerProfile.findOneAndUpdate(
      { userId: user._id },
      {
        userId: user._id,
        assignedArea: spec.assignedArea,
        availability: spec.availability,
        baseLocation: { type: 'Point', coordinates: [spec.lng, spec.lat] },
      },
      { upsert: true, returnDocument: 'after' }
    );
    workers.push(user);
  }

  // Upload reusable demo images into MongoDB images collection
  const beforeImgA = await createDemoImage('before');
  const beforeImgB = await createDemoImage('before');
  const afterImgA = await createDemoImage('after');

  const actorAdminId = admin ? admin._id : citizens[0]._id;

  // 30 complaints: High cluster in Saddar, Medium cluster in Gulshan-e-Iqbal, Low cluster in Clifton,
  // explicit duplicate pair in Saddar (~65m apart, same category), Critical near hospitals/schools,
  // varied statuses and ages.
  const complaintSpecs = [
    // HIGH HOTSPOT CLUSTER — Saddar (8 complaints inside cell around 24.8610, 67.0290)
    { c: 0, cat: 'Garbage Dump', sev: 'Critical', loc: 'Hospital', area: 'Saddar', lat: 24.8612, lng: 67.0289, days: 9, status: 'PENDING', supporters: 5, desc: 'Large pile of mixed waste blocking the side entrance near the clinic gate.' },
    // Duplicate pair with #0 (~65m apart, same category!)
    { c: 1, cat: 'Garbage Dump', sev: 'High', loc: 'Hospital', area: 'Saddar', lat: 24.8616, lng: 67.0293, days: 4, status: 'PENDING', supporters: 3, dupOf: 0, desc: 'Uncollected garbage dump spreading foul smell near the outpatient pharmacy wall.' },
    { c: 2, cat: 'Overflowing Dustbin', sev: 'High', loc: 'Main Road', area: 'Saddar', lat: 24.8608, lng: 67.0285, days: 7, status: 'ASSIGNED', worker: 1, supporters: 2, desc: 'Public steel dustbin overflowing across the footpath outside the bus stop.' },
    { c: 3, cat: 'Drainage Waste', sev: 'Critical', loc: 'Main Road', area: 'Saddar', lat: 24.8615, lng: 67.0281, days: 6, status: 'IN_PROGRESS', worker: 1, supporters: 4, desc: 'Blocked roadside storm drain filled with plastic waste causing stagnant water.' },
    { c: 4, cat: 'Roadside Waste', sev: 'High', loc: 'School', area: 'Saddar', lat: 24.8621, lng: 67.0294, days: 5, status: 'ACCEPTED', worker: 1, supporters: 3, desc: 'Morning market packaging dumped directly along the primary school boundary.' },
    { c: 0, cat: 'Illegal Waste Dumping', sev: 'High', loc: 'Main Road', area: 'Saddar', lat: 24.8604, lng: 67.0296, days: 11, status: 'SUBMITTED_FOR_VERIFICATION', worker: 1, supporters: 2, desc: 'Late-night dumping of commercial crates and rubble behind the corner plaza.' },
    { c: 2, cat: 'Overflowing Dustbin', sev: 'Medium', loc: 'General Public', area: 'Saddar', lat: 24.8619, lng: 67.0284, days: 13, status: 'PENDING', supporters: 1, desc: 'Park bin overflowing for over a week with scattered food wrappers.' },
    { c: 3, cat: 'Garbage Dump', sev: 'High', loc: 'Residential', area: 'Saddar', lat: 24.8606, lng: 67.0278, days: 18, status: 'VERIFIED', worker: 1, supporters: 2, desc: 'Accumulated household waste cleared from the shared alley beside Block C.' },

    // MEDIUM HOTSPOT CLUSTER — Gulshan-e-Iqbal (5 complaints inside cell around 24.9207, 67.0882)
    { c: 1, cat: 'Overflowing Dustbin', sev: 'High', loc: 'School', area: 'Gulshan-e-Iqbal', lat: 24.9211, lng: 67.0885, days: 8, status: 'PENDING', supporters: 4, desc: 'Three consecutive bins left unemptied outside the college main gate.' },
    { c: 4, cat: 'Roadside Waste', sev: 'Medium', loc: 'Main Road', area: 'Gulshan-e-Iqbal', lat: 24.9216, lng: 67.0879, days: 3, status: 'ASSIGNED', worker: 0, supporters: 1, desc: 'Scattered cardboard and fruit crate debris along the service lane.' },
    { c: 0, cat: 'Construction Waste', sev: 'Medium', loc: 'Residential', area: 'Gulshan-e-Iqbal', lat: 24.9222, lng: 67.0891, days: 5, status: 'IN_PROGRESS', worker: 0, supporters: 0, desc: 'Broken concrete blocks and sand sacks narrowing a residential lane.' },
    { c: 2, cat: 'Drainage Waste', sev: 'High', loc: 'Residential', area: 'Gulshan-e-Iqbal', lat: 24.9203, lng: 67.0872, days: 12, status: 'VERIFIED', worker: 0, supporters: 2, desc: 'Desilted drain waste left beside the corner plot has now been removed.' },
    { c: 3, cat: 'Garbage Dump', sev: 'Medium', loc: 'General Public', area: 'Gulshan-e-Iqbal', lat: 24.9219, lng: 67.0869, days: 2, status: 'PENDING', supporters: 1, desc: 'Improvised garbage mound growing next to the empty corner lot.' },

    // LOW HOTSPOT CLUSTER — Clifton (3 complaints inside cell around 24.8138, 67.0300)
    { c: 4, cat: 'Roadside Waste', sev: 'Low', loc: 'Residential', area: 'Clifton', lat: 24.8122, lng: 67.0315, days: 1, status: 'PENDING', supporters: 0, desc: 'Garden trimmings and loose plastic bags along the sidewalk.' },
    { c: 2, cat: 'Overflowing Dustbin', sev: 'Low', loc: 'General Public', area: 'Clifton', lat: 24.8131, lng: 67.0322, days: 15, status: 'VERIFIED', worker: 2, supporters: 1, desc: 'Beachside walkway dustbin emptied and sanitized after weekend crowd.' },
    { c: 1, cat: 'Other', sev: 'Medium', loc: 'Main Road', area: 'Clifton', lat: 24.8127, lng: 67.0311, days: 4, status: 'ACCEPTED', worker: 2, supporters: 0, desc: 'Abandoned wooden pallets obstructing pedestrian crossing ramp.' },

    // North Nazimabad (3 complaints)
    { c: 0, cat: 'Garbage Dump', sev: 'Critical', loc: 'Hospital', area: 'North Nazimabad', lat: 24.9374, lng: 67.0426, days: 10, status: 'PENDING', supporters: 5, desc: 'Severe waste buildup near diagnostic center entrance and parking lane.' },
    { c: 3, cat: 'Drainage Waste', sev: 'High', loc: 'School', area: 'North Nazimabad', lat: 24.9412, lng: 67.0481, days: 6, status: 'SUBMITTED_FOR_VERIFICATION', worker: 0, supporters: 2, desc: 'Sludge and plastic debris removed from gutter line beside school wall.' },
    { c: 4, cat: 'Roadside Waste', sev: 'Medium', loc: 'Residential', area: 'North Nazimabad', lat: 24.9331, lng: 67.0372, days: 20, status: 'VERIFIED', worker: 4, supporters: 1, desc: 'Curbside litter cleared along Block H residential street.' },

    // Korangi (3 complaints)
    { c: 1, cat: 'Illegal Waste Dumping', sev: 'Critical', loc: 'Main Road', area: 'Korangi', lat: 24.8389, lng: 67.1214, days: 7, status: 'ASSIGNED', worker: 3, supporters: 3, desc: 'Industrial packaging waste dumped illegally along the main link road.' },
    { c: 2, cat: 'Construction Waste', sev: 'High', loc: 'Main Road', area: 'Korangi', lat: 24.8442, lng: 67.1293, days: 3, status: 'PENDING', supporters: 1, desc: 'Large mound of brick rubble occupying one lane near the crossing.' },
    { c: 4, cat: 'Overflowing Dustbin', sev: 'Medium', loc: 'Residential', area: 'Korangi', lat: 24.8318, lng: 67.1145, days: 14, status: 'VERIFIED', worker: 3, supporters: 2, desc: 'Neighborhood skip container cleared and swept.' },

    // Malir (3 complaints)
    { c: 3, cat: 'Garbage Dump', sev: 'High', loc: 'School', area: 'Malir', lat: 24.8938, lng: 67.1942, days: 5, status: 'IN_PROGRESS', worker: 3, supporters: 2, rejectedOnce: true, desc: 'Waste heap along the pedestrian path leading to the girls high school.' },
    { c: 0, cat: 'Roadside Waste', sev: 'Medium', loc: 'General Public', area: 'Malir', lat: 24.8881, lng: 67.2023, days: 2, status: 'PENDING', supporters: 0, desc: 'Loose grocery bags and paper waste around the neighborhood square.' },
    { c: 1, cat: 'Drainage Waste', sev: 'Low', loc: 'Residential', area: 'Malir', lat: 24.8995, lng: 67.1855, days: 22, status: 'VERIFIED', worker: 3, supporters: 1, desc: 'Blocked lane drain cleared before rainfall.' },

    // Orangi (3 complaints)
    { c: 2, cat: 'Drainage Waste', sev: 'Critical', loc: 'Residential', area: 'Orangi', lat: 24.9482, lng: 66.9935, days: 8, status: 'SUBMITTED_FOR_VERIFICATION', worker: 4, supporters: 4, desc: 'Open stormwater channel choked with household trash.' },
    { c: 4, cat: 'Garbage Dump', sev: 'High', loc: 'School', area: 'Orangi', lat: 24.9541, lng: 66.9862, days: 4, status: 'PENDING', supporters: 2, desc: 'Persistent dumping spot opposite the community school entrance.' },
    { c: 0, cat: 'Other', sev: 'Low', loc: 'General Public', area: 'Orangi', lat: 24.9421, lng: 67.0011, days: 19, status: 'VERIFIED', worker: 4, supporters: 0, desc: 'Scattered market debris cleared from pedestrian lane.' },

    // Lyari (2 complaints)
    { c: 1, cat: 'Illegal Waste Dumping', sev: 'High', loc: 'Hospital', area: 'Lyari', lat: 24.8715, lng: 66.9948, days: 6, status: 'IN_PROGRESS', worker: 1, supporters: 3, desc: 'Bulk waste bags dumped beside the maternity clinic perimeter wall.' },
    { c: 3, cat: 'Roadside Waste', sev: 'Medium', loc: 'Main Road', area: 'Lyari', lat: 24.8662, lng: 66.9881, days: 16, status: 'VERIFIED', worker: 2, supporters: 1, desc: 'Roadside waste along the bus route swept and collected.' },

    // Additional demo coverage (20 complaints)
    { c: 0, cat: 'Overflowing Dustbin', sev: 'High', loc: 'School', area: 'Baldia Town', lat: 24.9438, lng: 66.9612, days: 1, status: 'PENDING', supporters: 6, desc: 'School entrance bins overflowing with bags spilling onto the footpath.' },
    { c: 1, cat: 'Drainage Waste', sev: 'Critical', loc: 'Hospital', area: 'Shah Faisal', lat: 24.8813, lng: 67.1628, days: 2, status: 'ASSIGNED', worker: 3, supporters: 5, desc: 'Drain near the dispensary entrance blocked with medical and plastic waste.' },
    { c: 2, cat: 'Garbage Dump', sev: 'High', loc: 'Residential', area: 'Landhi', lat: 24.8501, lng: 67.1934, days: 3, status: 'IN_PROGRESS', worker: 3, supporters: 4, desc: 'Waste mound behind the block extending into a shared residential lane.' },
    { c: 3, cat: 'Construction Waste', sev: 'Medium', loc: 'Main Road', area: 'Model Colony', lat: 24.9062, lng: 67.1891, days: 4, status: 'SUBMITTED_FOR_VERIFICATION', worker: 4, supporters: 2, desc: 'Rubble and cement bags removed from the bus stop approach.' },
    { c: 4, cat: 'Roadside Waste', sev: 'Low', loc: 'General Public', area: 'PECHS', lat: 24.8647, lng: 67.0548, days: 5, status: 'VERIFIED', worker: 2, supporters: 1, desc: 'Loose litter and leaves cleared from the market pedestrian path.' },
    { c: 0, cat: 'Illegal Waste Dumping', sev: 'Critical', loc: 'Main Road', area: 'Scheme 33', lat: 25.0031, lng: 67.1327, days: 6, status: 'PENDING', supporters: 7, desc: 'Commercial waste dumped overnight across a busy service road.' },
    { c: 1, cat: 'Garbage Dump', sev: 'High', loc: 'School', area: 'New Karachi', lat: 24.9976, lng: 67.0682, days: 7, status: 'ACCEPTED', worker: 0, supporters: 3, desc: 'Large garbage pile obstructing the school gate access ramp.' },
    { c: 2, cat: 'Overflowing Dustbin', sev: 'Medium', loc: 'Main Road', area: 'Karachi Cantt', lat: 24.8454, lng: 67.0218, days: 8, status: 'ASSIGNED', worker: 1, supporters: 2, desc: 'Public bin overfilled outside the railway station entrance.' },
    { c: 3, cat: 'Drainage Waste', sev: 'High', loc: 'Residential', area: 'Buffer Zone', lat: 24.9543, lng: 67.0431, days: 9, status: 'IN_PROGRESS', worker: 4, supporters: 3, desc: 'Storm drain outlet clogged with bags and discarded debris.' },
    { c: 4, cat: 'Roadside Waste', sev: 'Medium', loc: 'School', area: 'Nazimabad', lat: 24.9198, lng: 67.0345, days: 10, status: 'VERIFIED', worker: 4, supporters: 2, desc: 'Street litter outside the school cleared and curb swept.' },
    { c: 0, cat: 'Construction Waste', sev: 'High', loc: 'Residential', area: 'Defence', lat: 24.8271, lng: 67.0577, days: 11, status: 'PENDING', supporters: 4, desc: 'Renovation debris left beside the shared lane entrance.' },
    { c: 1, cat: 'Other', sev: 'Low', loc: 'General Public', area: 'Gizri', lat: 24.8139, lng: 67.0641, days: 12, status: 'VERIFIED', worker: 2, supporters: 0, desc: 'Abandoned market cartons collected from the public corner.' },
    { c: 2, cat: 'Illegal Waste Dumping', sev: 'Critical', loc: 'Hospital', area: 'Kharadar', lat: 24.8551, lng: 66.9873, days: 13, status: 'SUBMITTED_FOR_VERIFICATION', worker: 1, supporters: 5, desc: 'Bulk dumping removed from the lane behind the health clinic.' },
    { c: 3, cat: 'Drainage Waste', sev: 'High', loc: 'Main Road', area: 'Garden East', lat: 24.8701, lng: 67.0113, days: 14, status: 'IN_PROGRESS', worker: 1, supporters: 3, desc: 'Drain grate concealed by packaging and organic waste.' },
    { c: 4, cat: 'Garbage Dump', sev: 'Medium', loc: 'Residential', area: 'Gulistan-e-Jauhar', lat: 24.9274, lng: 67.1432, days: 15, status: 'ASSIGNED', worker: 0, supporters: 2, desc: 'Accumulated household waste beside the apartment service lane.' },
    { c: 0, cat: 'Overflowing Dustbin', sev: 'Medium', loc: 'Hospital', area: 'Liaquatabad', lat: 24.9116, lng: 67.0372, days: 16, status: 'VERIFIED', worker: 0, supporters: 1, desc: 'Hospital waiting area bin emptied and surrounding floor cleaned.' },
    { c: 1, cat: 'Roadside Waste', sev: 'High', loc: 'Main Road', area: 'Shahrah-e-Faisal', lat: 24.8627, lng: 67.0718, days: 17, status: 'PENDING', supporters: 4, desc: 'Roadside pile of mixed litter spreading across the bus bay.' },
    { c: 2, cat: 'Construction Waste', sev: 'Critical', loc: 'Main Road', area: 'I.I. Chundrigar', lat: 24.8515, lng: 66.9952, days: 18, status: 'ASSIGNED', worker: 1, supporters: 6, desc: 'Concrete slabs and waste bags blocking a key office lane.' },
    { c: 3, cat: 'Garbage Dump', sev: 'High', loc: 'School', area: 'Manghopir', lat: 24.9731, lng: 67.0034, days: 19, status: 'SUBMITTED_FOR_VERIFICATION', worker: 4, supporters: 3, desc: 'Waste pile near the school wall cleared and photographed.' },
    { c: 4, cat: 'Other', sev: 'Low', loc: 'General Public', area: 'Kemari', lat: 24.8708, lng: 66.9676, days: 20, status: 'VERIFIED', worker: 2, supporters: 1, desc: 'Discarded ropes and cartons removed from the public walkway.' },
  ];

  const createdComplaints = [];
  const startIndex = existingDemoCount > 0
    ? Math.min(existingDemoCount, complaintSpecs.length)
    : 0;
  const specsToSeed = complaintSpecs.slice(startIndex);

  for (let i = 0; i < specsToSeed.length; i++) {
    const spec = specsToSeed[i];
    const citizen = citizens[spec.c];
    const worker = typeof spec.worker === 'number' ? workers[spec.worker] : null;
    const createdAt = daysAgo(spec.days, i % 6);
    const code = await nextComplaintCode();

    const supporterUsers = citizens
      .filter((u) => String(u._id) !== String(citizen._id))
      .slice(0, spec.supporters);
    const supportCount = supporterUsers.length;

    const priority = calculatePriority({
      severity: spec.sev,
      locationType: spec.loc,
      createdAt,
      supportCount,
      status: 'PENDING',
    });

    const history = [
      {
        from: null,
        to: 'PENDING',
        actorId: citizen._id,
        actorRole: ROLES.CITIZEN,
        note: 'Complaint submitted.',
        at: createdAt,
      },
    ];

    const submissions = [];
    let assignedAt = null;
    let verifiedAt = null;

    if (['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED_FOR_VERIFICATION', 'VERIFIED'].includes(spec.status) && worker) {
      assignedAt = new Date(createdAt.getTime() + 6 * 60 * 60 * 1000);
      history.push({
        from: 'PENDING',
        to: 'ASSIGNED',
        actorId: actorAdminId,
        actorRole: ROLES.ADMIN,
        note: 'Assigned via area priority review.',
        at: assignedAt,
      });
    }

    if (['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED_FOR_VERIFICATION', 'VERIFIED'].includes(spec.status) && worker) {
      history.push({
        from: 'ASSIGNED',
        to: 'ACCEPTED',
        actorId: worker._id,
        actorRole: ROLES.WORKER,
        note: 'Task accepted by field worker.',
        at: new Date(createdAt.getTime() + 10 * 60 * 60 * 1000),
      });
    }

    if (['IN_PROGRESS', 'SUBMITTED_FOR_VERIFICATION', 'VERIFIED'].includes(spec.status) && worker) {
      history.push({
        from: 'ACCEPTED',
        to: 'IN_PROGRESS',
        actorId: worker._id,
        actorRole: ROLES.WORKER,
        note: 'Cleanup crew dispatched on site.',
        at: new Date(createdAt.getTime() + 16 * 60 * 60 * 1000),
      });
    }

    if (spec.rejectedOnce && worker) {
      const firstSubAt = new Date(createdAt.getTime() + 22 * 60 * 60 * 1000);
      const rejAt = new Date(createdAt.getTime() + 26 * 60 * 60 * 1000);
      submissions.push({
        workerId: worker._id,
        afterImage: afterImgA,
        note: 'Initial sweeping completed along the lane.',
        submittedAt: firstSubAt,
        decision: 'REJECTED',
        reviewedBy: actorAdminId,
        reviewedAt: rejAt,
        rejectionReason: 'Photo was cropped; please clear the remaining bags along the school wall and re-submit.',
      });
      history.push({
        from: 'IN_PROGRESS',
        to: 'SUBMITTED_FOR_VERIFICATION',
        actorId: worker._id,
        actorRole: ROLES.WORKER,
        note: 'Initial evidence submitted.',
        at: firstSubAt,
      });
      history.push({
        from: 'SUBMITTED_FOR_VERIFICATION',
        to: 'IN_PROGRESS',
        actorId: actorAdminId,
        actorRole: ROLES.ADMIN,
        note: 'Photo was cropped; please clear the remaining bags along the school wall and re-submit.',
        at: rejAt,
      });
    }

    if (['SUBMITTED_FOR_VERIFICATION', 'VERIFIED'].includes(spec.status) && worker) {
      const subAt = new Date(createdAt.getTime() + 30 * 60 * 60 * 1000);
      const isVerified = spec.status === 'VERIFIED';
      verifiedAt = isVerified ? new Date(createdAt.getTime() + 36 * 60 * 60 * 1000) : null;
      submissions.push({
        workerId: worker._id,
        afterImage: afterImgA,
        note: 'Area cleared, waste hauled to transfer station, and curb swept clean.',
        submittedAt: subAt,
        decision: isVerified ? 'APPROVED' : 'PENDING',
        reviewedBy: isVerified ? actorAdminId : null,
        reviewedAt: verifiedAt,
        rejectionReason: '',
      });
      history.push({
        from: 'IN_PROGRESS',
        to: 'SUBMITTED_FOR_VERIFICATION',
        actorId: worker._id,
        actorRole: ROLES.WORKER,
        note: 'Cleanup completed and after-photo uploaded.',
        at: subAt,
      });
      if (isVerified) {
        history.push({
          from: 'SUBMITTED_FOR_VERIFICATION',
          to: 'VERIFIED',
          actorId: actorAdminId,
          actorRole: ROLES.ADMIN,
          note: 'Cleanup verified via before/after photo comparison.',
          at: verifiedAt,
        });
      }
    }

    const doc = await Complaint.create({
      code,
      citizenId: citizen._id,
      category: spec.cat,
      description: spec.desc,
      severity: spec.sev,
      locationType: spec.loc,
      area: spec.area,
      location: { type: 'Point', coordinates: [spec.lng, spec.lat] },
      beforeImage: i % 2 === 0 ? beforeImgA : beforeImgB,
      status: spec.status,
      priorityScore: priority.priorityScore,
      priorityBreakdown: priority.priorityBreakdown,
      effectiveScore: priority.effectiveScore,
      priorityLevel: priority.priorityLevel,
      assignedWorker: worker ? worker._id : null,
      assignedAt,
      verifiedAt,
      supportCount,
      duplicateReferences: [],
      statusHistory: history,
      submissions,
      isDemo: true,
      createdAt,
      updatedAt: history[history.length - 1].at,
    });

    for (const supUser of supporterUsers) {
      await ComplaintSupport.create({
        complaintId: doc._id,
        userId: supUser._id,
      });
    }

    if (typeof spec.dupOf === 'number' && createdComplaints[spec.dupOf]) {
      const target = createdComplaints[spec.dupOf];
      doc.duplicateReferences.push({
        matchedComplaintId: target._id,
        matchedCode: target.code,
        distanceMeters: 62.4,
        reviewStatus: 'PENDING',
      });
      await doc.save();
    }

    createdComplaints.push(doc);
  }

  await ensureCounterAtLeast(1000 + createdComplaints.length);
  console.log(`[seed] Seeded demo data: ${citizens.length} citizens, ${workers.length} workers, ${createdComplaints.length} complaints.`);
  return { seeded: true, count: createdComplaints.length };
}
