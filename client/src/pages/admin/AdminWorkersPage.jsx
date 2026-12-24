import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import api from '../../api/client.js';
import { LocationPickerMap } from '../../components/Maps.jsx';
import { useToast } from '../../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  Spinner,
} from '../../components/ui.jsx';
import { AREA_COORDS, AREAS, AVAILABILITY, AVAILABILITY_LABELS, extractErrorMessage } from '../../constants.js';

const emptyForm = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  assignedArea: AREAS[0],
  availability: 'AVAILABLE',
  lat: AREA_COORDS[AREAS[0]].lat,
  lng: AREA_COORDS[AREAS[0]].lng,
  isActive: true,
};

export default function AdminWorkersPage() {
  const toast = useToast();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/workers');
      setWorkers(res.data.workers || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditingWorker(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (w) => {
    setEditingWorker(w);
    const [lng, lat] = w.baseLocation?.coordinates || [AREA_COORDS[AREAS[0]].lng, AREA_COORDS[AREAS[0]].lat];
    setForm({
      fullName: w.fullName,
      email: w.email,
      phone: w.phone || '',
      password: '',
      assignedArea: w.assignedArea,
      availability: w.availability,
      lat,
      lng,
      isActive: w.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingWorker) {
        await api.patch(`/workers/${editingWorker.id}`, {
          fullName: form.fullName,
          phone: form.phone,
          assignedArea: form.assignedArea,
          availability: form.availability,
          lat: Number(form.lat),
          lng: Number(form.lng),
          isActive: Boolean(form.isActive),
        });
        toast.success('Worker updated.');
      } else {
        if (form.password.length < 8) {
          toast.error('Temporary password must be at least 8 characters.');
          setSaving(false);
          return;
        }
        await api.post('/workers', {
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          password: form.password,
          assignedArea: form.assignedArea,
          availability: form.availability,
          lat: Number(form.lat),
          lng: Number(form.lng),
        });
        toast.success('Worker account created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (w) => {
    try {
      await api.patch(`/workers/${w.id}`, { isActive: !w.isActive });
      toast.success(w.isActive ? `${w.fullName} deactivated.` : `${w.fullName} activated.`);
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
            Workers Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Add field workers, pick base locations on the map, update availability, and monitor
            active task counts.
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Worker
        </Button>
      </div>

      {workers.some((w) => w.isDemo) && <DemoNotice />}

      {loading ? (
        <Spinner label="Loading workers..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : workers.length === 0 ? (
        <EmptyState
          title="No field workers yet"
          description="Create your first worker account so complaints can be assigned for cleanup."
          action={<Button onClick={openAdd} size="sm">Add Worker</Button>}
        />
      ) : (
        <>
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Worker</th>
                  <th className="px-4 py-3">Assigned Area</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3 text-right">Active Tasks</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workers.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link to={`/admin/workers/${w.id}`} className="font-medium text-[#14532D] hover:underline">
                        {w.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">{w.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{w.assignedArea}</td>
                    <td className="px-4 py-3">
                      <Badge type="availability" value={w.availability} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {w.activeTasks}
                    </td>
                    <td className="px-4 py-3">
                      <Badge type="account" value={w.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <Button size="sm" variant="secondary" onClick={() => openEdit(w)}>
                        Edit
                      </Button>
                      <Button size="sm" variant={w.isActive ? 'ghost' : 'soft'} onClick={() => toggleActive(w)}>
                        {w.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {workers.map((w) => (
              <Card key={w.id} padding="p-4" className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link to={`/admin/workers/${w.id}`} className="font-semibold text-[#14532D] hover:underline">
                      {w.fullName}
                    </Link>
                    <p className="text-xs text-slate-500">{w.email}</p>
                  </div>
                  <Badge type="account" value={w.isActive ? 'Active' : 'Inactive'} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>{w.assignedArea}</span>
                  <span aria-hidden="true">·</span>
                  <Badge type="availability" value={w.availability} />
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums"><strong>{w.activeTasks}</strong> active</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(w)}>Edit</Button>
                  <Button size="sm" variant={w.isActive ? 'ghost' : 'soft'} onClick={() => toggleActive(w)}>
                    {w.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingWorker ? `Edit Worker — ${editingWorker.fullName}` : 'Add Field Worker'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full name"
              required
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            />
            {!editingWorker && (
              <Input
                label="Email address"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              />
            )}
            <Input
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
            {!editingWorker && (
              <Input
                label="Temporary password"
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              />
            )}
            <Select
              label="Assigned area"
              value={form.assignedArea}
              onChange={(e) => {
                const area = e.target.value;
                setForm((p) => ({
                  ...p,
                  assignedArea: area,
                  lat: editingWorker ? p.lat : AREA_COORDS[area].lat,
                  lng: editingWorker ? p.lng : AREA_COORDS[area].lng,
                }));
              }}
            >
              {AREAS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Select>
            <Select
              label="Availability"
              value={form.availability}
              onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
            >
              {AVAILABILITY.map((av) => (
                <option key={av} value={av}>{AVAILABILITY_LABELS[av]}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-800">Base location (click map to place pin)</p>
            <LocationPickerMap
              value={{ lat: Number(form.lat), lng: Number(form.lng) }}
              onChange={(pt) => setForm((p) => ({ ...p, lat: pt.lat, lng: pt.lng }))}
              height="h-56"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Latitude"
                type="number"
                step="0.000001"
                required
                value={form.lat}
                onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
              />
              <Input
                label="Longitude"
                type="number"
                step="0.000001"
                required
                value={form.lng}
                onChange={(e) => setForm((p) => ({ ...p, lng: e.target.value }))}
              />
            </div>
          </div>

          {editingWorker && (
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="accent-[#15803D]"
              />
              Account active (deactivating immediately blocks worker API access)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingWorker ? 'Save Changes' : 'Create Worker'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
