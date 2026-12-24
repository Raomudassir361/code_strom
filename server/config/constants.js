export const ROLES = {
  CITIZEN: 'CITIZEN',
  ADMIN: 'ADMIN',
  WORKER: 'WORKER',
};

export const CATEGORIES = [
  'Garbage Dump',
  'Overflowing Dustbin',
  'Roadside Waste',
  'Construction Waste',
  'Drainage Waste',
  'Illegal Waste Dumping',
  'Other',
];

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

export const LOCATION_TYPES = [
  'Hospital',
  'School',
  'Main Road',
  'Residential',
  'General Public',
];

export const AREAS = [
  'Gulshan-e-Iqbal',
  'Clifton',
  'Saddar',
  'North Nazimabad',
  'Korangi',
  'Malir',
  'Orangi',
  'Lyari',
  'Baldia Town',
  'Shah Faisal',
  'Landhi',
  'Model Colony',
  'PECHS',
  'Scheme 33',
  'New Karachi',
  'Karachi Cantt',
  'Buffer Zone',
  'Nazimabad',
  'Defence',
  'Gizri',
  'Kharadar',
  'Garden East',
  'Gulistan-e-Jauhar',
  'Liaquatabad',
  'Shahrah-e-Faisal',
  'I.I. Chundrigar',
  'Manghopir',
  'Kemari',
];

export const AREA_COORDS = {
  'Gulshan-e-Iqbal': { lat: 24.9207, lng: 67.0882 },
  Clifton: { lat: 24.8138, lng: 67.03 },
  Saddar: { lat: 24.8607, lng: 67.0291 },
  'North Nazimabad': { lat: 24.9372, lng: 67.0423 },
  Korangi: { lat: 24.8387, lng: 67.1209 },
  Malir: { lat: 24.8934, lng: 67.194 },
  Orangi: { lat: 24.948, lng: 66.993 },
  Lyari: { lat: 24.8712, lng: 66.9946 },
  'Baldia Town': { lat: 24.9438, lng: 66.9612 },
  'Shah Faisal': { lat: 24.8813, lng: 67.1628 },
  Landhi: { lat: 24.8501, lng: 67.1934 },
  'Model Colony': { lat: 24.9062, lng: 67.1891 },
  PECHS: { lat: 24.8647, lng: 67.0548 },
  'Scheme 33': { lat: 25.0031, lng: 67.1327 },
  'New Karachi': { lat: 24.9976, lng: 67.0682 },
  'Karachi Cantt': { lat: 24.8454, lng: 67.0218 },
  'Buffer Zone': { lat: 24.9543, lng: 67.0431 },
  Nazimabad: { lat: 24.9198, lng: 67.0345 },
  Defence: { lat: 24.8271, lng: 67.0577 },
  Gizri: { lat: 24.8139, lng: 67.0641 },
  Kharadar: { lat: 24.8551, lng: 66.9873 },
  'Garden East': { lat: 24.8701, lng: 67.0113 },
  'Gulistan-e-Jauhar': { lat: 24.9274, lng: 67.1432 },
  Liaquatabad: { lat: 24.9116, lng: 67.0372 },
  'Shahrah-e-Faisal': { lat: 24.8627, lng: 67.0718 },
  'I.I. Chundrigar': { lat: 24.8515, lng: 66.9952 },
  Manghopir: { lat: 24.9731, lng: 67.0034 },
  Kemari: { lat: 24.8708, lng: 66.9676 },
};

export const KARACHI_CENTER = { lat: 24.8607, lng: 67.03 };

export const AVAILABILITY = ['AVAILABLE', 'BUSY', 'OFFLINE'];

export const STATUSES = [
  'PENDING',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'SUBMITTED_FOR_VERIFICATION',
  'VERIFIED',
];

export const ACTIVE_WORKER_STATUSES = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'];

export const DUPLICATE_REVIEW_STATUSES = ['PENDING', 'CONFIRMED', 'DISMISSED'];

export const PRIORITY_CONFIG = {
  maxScore: 100,
  severityPoints: {
    Low: 10,
    Medium: 20,
    High: 30,
    Critical: 40,
  },
  locationPoints: {
    Hospital: 25,
    School: 23,
    'Main Road': 18,
    Residential: 14,
    'General Public': 8,
  },
  waitingBrackets: [
    { minDays: 7, points: 20, label: '7+ days' },
    { minDays: 4, points: 15, label: '4–6 days' },
    { minDays: 2, points: 10, label: '2–3 days' },
    { minDays: 1, points: 5, label: '1 day' },
    { minDays: 0, points: 0, label: 'Under 1 day' },
  ],
  supportBrackets: [
    { minCount: 6, points: 15, label: '6+ supporters' },
    { minCount: 3, points: 10, label: '3–5 supporters' },
    { minCount: 1, points: 5, label: '1–2 supporters' },
    { minCount: 0, points: 0, label: '0 supporters' },
  ],
  levels: [
    { minScore: 75, level: 'Critical' },
    { minScore: 50, level: 'High' },
    { minScore: 25, level: 'Medium' },
    { minScore: 0, level: 'Low' },
  ],
};

export const DUPLICATE_CONFIG = {
  maxDistanceMeters: 100,
  maxAgeDays: 14,
  maxResults: 5,
};

export const HOTSPOT_CONFIG = {
  cellSizeDegrees: 0.005,
  lookbackDays: 90,
  minComplaints: 2,
  countCap: 15,
  unresolvedCap: 10,
  weights: {
    count: 40,
    unresolved: 40,
    avgPriority: 20,
  },
  levels: {
    highMin: 60,
    mediumMin: 30,
  },
};

export const WORKER_RECOMMENDATION_CONFIG = {
  maxDistanceKm: 10,
  maxActiveTasks: 5,
  weights: {
    distance: 0.5,
    workload: 0.35,
    sameArea: 0.15,
  },
};

export const NEARBY_CONFIG = {
  defaultRadiusMeters: 2000,
  maxRadiusMeters: 5000,
};

export const IMAGE_CONFIG = {
  maxSizeBytes: 5 * 1024 * 1024,
  maxDimensionPx: 1600,
  jpegQuality: 82,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

export const AUTH_CONFIG = {
  bcryptRounds: 12,
  tokenExpiry: '7d',
};

export const ALLOWED_TRANSITIONS = {
  PENDING: {
    ASSIGNED: [ROLES.ADMIN],
  },
  ASSIGNED: {
    ASSIGNED: [ROLES.ADMIN], // reassign to another worker
    ACCEPTED: [ROLES.WORKER],
  },
  ACCEPTED: {
    ASSIGNED: [ROLES.ADMIN], // reassign to another worker
    IN_PROGRESS: [ROLES.WORKER],
  },
  IN_PROGRESS: {
    ASSIGNED: [ROLES.ADMIN], // reassign to another worker
    SUBMITTED_FOR_VERIFICATION: [ROLES.WORKER],
  },
  SUBMITTED_FOR_VERIFICATION: {
    VERIFIED: [ROLES.ADMIN],
    IN_PROGRESS: [ROLES.ADMIN], // reject back to worker with reason
  },
  VERIFIED: {},
};

export const PRIORITY_REFRESH_INTERVAL_MS = 60 * 60 * 1000; // hourly
