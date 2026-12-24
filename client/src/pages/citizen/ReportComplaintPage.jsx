import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, LocateFixed, ThumbsUp, Upload } from 'lucide-react';
import api from '../../api/client.js';
import { LocationPickerMap } from '../../components/Maps.jsx';
import { useToast } from '../../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  Input,
  SafeImage,
  Select,
  Textarea,
} from '../../components/ui.jsx';
import {
  AREA_COORDS,
  AREAS,
  CATEGORIES,
  extractErrorMessage,
  getImageUrl,
  LOCATION_TYPES,
  SEVERITIES,
} from '../../constants.js';

export default function ReportComplaintPage() {
  const toast = useToast();

  const [form, setForm] = useState({
    category: CATEGORIES[0],
    description: '',
    severity: 'Medium',
    locationType: 'Residential',
    area: AREAS[0],
  });
  const [coords, setCoords] = useState(AREA_COORDS[AREAS[0]]);
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [locating, setLocating] = useState(false);

  const [similar, setSimilar] = useState([]);
  const [checkingSimilar, setCheckingSimilar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedComplaint, setSubmittedComplaint] = useState(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Check duplicate suggestions whenever category and pin change
  useEffect(() => {
    if (!form.category || typeof coords?.lat !== 'number' || typeof coords?.lng !== 'number') {
      return undefined;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setCheckingSimilar(true);
      try {
        const res = await api.get('/duplicates/check', {
          params: { category: form.category, lat: coords.lat, lng: coords.lng },
        });
        if (active) setSimilar(res.data.duplicates || []);
      } catch {
        if (active) setSimilar([]);
      } finally {
        if (active) setCheckingSimilar(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form.category, coords]);

  const handleAreaChange = (area) => {
    setForm((prev) => ({ ...prev, area }));
    if (AREA_COORDS[area]) {
      setCoords(AREA_COORDS[area]);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
        toast.success('Map pin updated to your current location.');
      },
      () => {
        setLocating(false);
        toast.error('Unable to read your location. You can click directly on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleToggleSupport = async (item) => {
    try {
      if (item.hasSupported) {
        const res = await api.delete(`/complaints/${item.id}/support`);
        setSimilar((prev) =>
          prev.map((s) =>
            s.id === item.id
              ? { ...s, hasSupported: false, supportCount: res.data.supportCount }
              : s
          )
        );
        toast.info('Support removed.');
      } else {
        const res = await api.post(`/complaints/${item.id}/support`);
        setSimilar((prev) =>
          prev.map((s) =>
            s.id === item.id
              ? { ...s, hasSupported: true, supportCount: res.data.supportCount }
              : s
          )
        );
        toast.success('Supported existing report.');
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!photo) {
      toast.error('Please attach a photo of the waste issue.');
      return;
    }
    if (form.description.trim().length < 10) {
      toast.error('Description must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('description', form.description.trim());
      fd.append('severity', form.severity);
      fd.append('locationType', form.locationType);
      fd.append('area', form.area);
      fd.append('lat', String(coords.lat));
      fd.append('lng', String(coords.lng));
      fd.append('photo', photo);

      const res = await api.post('/complaints', fd);
      setSubmittedComplaint(res.data.complaint);
      toast.success(`Complaint ${res.data.complaint.code} submitted.`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedComplaint) {
    return (
      <div className="max-w-xl mx-auto">
        <Card className="text-center py-10 px-6 space-y-4">
          <CheckCircle2 className="w-12 h-12 text-leaf mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-forest">
            Complaint Submitted
          </h1>
          <p className="text-sm text-slate-600">
            Save your reference ID to track prioritization, assignment, and cleanup verification:
          </p>
          <p className="font-mono text-3xl font-bold text-slate-900 tracking-wide">
            {submittedComplaint.code}
          </p>
          <div className="flex items-center justify-center gap-2">
            <Badge type="priority" value={submittedComplaint.priorityLevel} />
            <span className="text-xs text-slate-600 font-mono tabular-nums">
              Score {submittedComplaint.effectiveScore}/100
            </span>
          </div>
          {submittedComplaint.duplicateReferences?.length > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Your report was saved and flagged with {submittedComplaint.duplicateReferences.length}{' '}
              similar nearby report(s) for admin review.
            </p>
          )}
          <div className="pt-4 flex flex-wrap justify-center gap-3">
            <Link to={`/citizen/complaints/${submittedComplaint.id}`}>
              <Button>View Complaint</Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setSubmittedComplaint(null);
                setForm((p) => ({ ...p, description: '' }));
                setPhoto(null);
                if (previewUrl) URL.revokeObjectURL(previewUrl);
                setPreviewUrl('');
              }}
            >
              Report Another
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest tracking-tight">
          Report a Waste Issue
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Provide a clear photo, select the waste category, and pin the exact street location.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Waste category"
              name="category"
              required
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>

            <Select
              label="Severity"
              name="severity"
              required
              value={form.severity}
              onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>

            <Select
              label="Nearest location type"
              name="locationType"
              required
              value={form.locationType}
              onChange={(e) => setForm((p) => ({ ...p, locationType: e.target.value }))}
            >
              {LOCATION_TYPES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </Select>

            <Select
              label="Area"
              name="area"
              required
              value={form.area}
              onChange={(e) => handleAreaChange(e.target.value)}
            >
              {AREAS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Select>
          </div>

          <Textarea
            label="Description"
            name="description"
            required
            minLength={10}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Describe the waste issue, landmark, and any obstruction or health concern..."
          />
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Pin Exact Location
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click on the map to move the pin or use your device GPS.
              </p>
            </div>
            <Button
              type="button"
              variant="soft"
              size="sm"
              loading={locating}
              onClick={handleUseMyLocation}
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />
              Use my location
            </Button>
          </div>

          <LocationPickerMap value={coords} onChange={setCoords} height="h-72" />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Latitude"
              type="number"
              step="0.000001"
              required
              value={coords.lat}
              onChange={(e) =>
                setCoords((prev) => ({ ...prev, lat: Number(e.target.value) }))
              }
            />
            <Input
              label="Longitude"
              type="number"
              step="0.000001"
              required
              value={coords.lng}
              onChange={(e) =>
                setCoords((prev) => ({ ...prev, lng: Number(e.target.value) }))
              }
            />
          </div>
        </Card>

        {/* Similar Reports Nearby (suggest-only; never blocks submit) */}
        {(checkingSimilar || similar.length > 0) && (
          <Card className="border-amber-200 bg-amber-50/40 space-y-3">
            <div>
              <h2 className="font-display text-base font-semibold text-amber-950">
                Similar reports nearby
              </h2>
              <p className="text-xs text-amber-900 mt-0.5">
                Open {form.category.toLowerCase()} reports within 100 m from the last 14 days. You
                can support an existing report or still submit your own below.
              </p>
            </div>

            {checkingSimilar ? (
              <p className="text-xs text-slate-600">Checking nearby reports...</p>
            ) : (
              <div className="space-y-3">
                {similar.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 bg-white border border-amber-200 rounded-lg"
                  >
                    <SafeImage
                      src={getImageUrl(item.beforeImage)}
                      alt={`Report ${item.code}`}
                      className="w-20 h-16 object-cover rounded-md shrink-0 bg-slate-100"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-forest">
                          {item.code}
                        </span>
                        <Badge type="status" value={item.status} />
                        <span className="text-xs text-slate-500">
                          Approx. {item.distanceMeters} m away
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {item.area} · {item.supportCount} supporter{item.supportCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant={item.hasSupported ? 'primary' : 'soft'}
                        size="sm"
                        onClick={() => handleToggleSupport(item)}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.hasSupported ? 'Supported' : 'Support'}
                      </Button>
                      <Link to={`/citizen/complaints/${item.id}`}>
                        <Button type="button" variant="secondary" size="sm">
                          View
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        <Card className="space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Before-Cleanup Photo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              JPEG, PNG, or WebP (max 5 MB). EXIF/GPS metadata is automatically stripped before
              saving.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-leaf hover:bg-leaf-soft/50 transition-colors">
            <Upload className="w-6 h-6 text-brand mb-2" aria-hidden="true" />
            <span className="text-sm font-medium text-slate-700">
              {photo ? photo.name : 'Choose a photo to upload'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="sr-only"
            />
          </label>

          {previewUrl && (
            <div className="max-w-sm rounded-lg overflow-hidden border border-slate-200">
              <img src={previewUrl} alt="Selected waste photo preview" className="w-full h-52 object-cover" />
            </div>
          )}
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="submit" size="lg" loading={submitting}>
            Submit Complaint
          </Button>
        </div>
      </form>
    </div>
  );
}
