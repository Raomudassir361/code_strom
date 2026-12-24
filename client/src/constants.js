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
};

export const KARACHI_CENTER = [24.8607, 67.03];

export const AVAILABILITY = ['AVAILABLE', 'BUSY', 'OFFLINE'];

export const STATUSES = [
  'PENDING',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'SUBMITTED_FOR_VERIFICATION',
  'VERIFIED',
];

export const STATUS_LABELS = {
  PENDING: 'Pending',
  ASSIGNED: 'Assigned',
  ACCEPTED: 'Accepted',
  IN_PROGRESS: 'In Progress',
  SUBMITTED_FOR_VERIFICATION: 'Awaiting Verification',
  VERIFIED: 'Verified',
};

export const AVAILABILITY_LABELS = {
  AVAILABLE: 'Available',
  BUSY: 'Busy',
  OFFLINE: 'Offline',
};

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getImageUrl(imageId) {
  if (!imageId) return '';
  return `/api/images/${encodeURIComponent(imageId)}`;
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  const data = err.response?.data;
  if (data?.details?.length) {
    return `${data.error || 'Validation failed:'} ${data.details.map((d) => d.message).join(' ')}`;
  }
  return data?.error || err.message || fallback;
}
