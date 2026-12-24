import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Search } from 'lucide-react';
import api from '../../api/client.js';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Spinner,
} from '../../components/ui.jsx';
import {
  AREAS,
  CATEGORIES,
  extractErrorMessage,
  formatDate,
  STATUS_LABELS,
  STATUSES,
} from '../../constants.js';

export default function AdminComplaintsPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priorityLevel: '',
    area: '',
    category: '',
    from: '',
    to: '',
    sortBy: 'priority',
    page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/complaints', {
        params: { ...filters, limit: 15 },
      });
      setItems(res.data.complaints || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.search,
    filters.status,
    filters.priorityLevel,
    filters.area,
    filters.category,
    filters.from,
    filters.to,
    filters.sortBy,
    filters.page,
  ]);

  const resetFilters = () =>
    setFilters({
      search: '',
      status: '',
      priorityLevel: '',
      area: '',
      category: '',
      from: '',
      to: '',
      sortBy: 'priority',
      page: 1,
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
            Complaints Queue
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {pagination.total} total complaint{pagination.total === 1 ? '' : 's'} sorted by{' '}
            {filters.sortBy === 'priority' ? 'effective priority score' : filters.sortBy}.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={resetFilters}>
          Reset filters
        </Button>
      </div>

      {items.some((i) => i.isDemo) && <DemoNotice />}

      <Card padding="p-4" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Input
              aria-label="Search ID or category"
              placeholder="Search ID (SK-1001) or category..."
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" aria-hidden="true" />
          </div>

          <Select
            aria-label="Status filter"
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </Select>

          <Select
            aria-label="Priority filter"
            value={filters.priorityLevel}
            onChange={(e) => setFilters((p) => ({ ...p, priorityLevel: e.target.value, page: 1 }))}
          >
            <option value="">All priorities</option>
            {['Critical', 'High', 'Medium', 'Low'].map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </Select>

          <Select
            aria-label="Sort order"
            value={filters.sortBy}
            onChange={(e) => setFilters((p) => ({ ...p, sortBy: e.target.value, page: 1 }))}
          >
            <option value="priority">Sort: Highest priority</option>
            <option value="newest">Sort: Newest first</option>
            <option value="oldest">Sort: Oldest first</option>
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            aria-label="Area filter"
            value={filters.area}
            onChange={(e) => setFilters((p) => ({ ...p, area: e.target.value, page: 1 }))}
          >
            <option value="">All areas</option>
            {AREAS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </Select>

          <Select
            aria-label="Category filter"
            value={filters.category}
            onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value, page: 1 }))}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>

          <Input
            type="date"
            aria-label="From date"
            value={filters.from}
            onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value, page: 1 }))}
          />

          <Input
            type="date"
            aria-label="To date"
            value={filters.to}
            onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value, page: 1 }))}
          />
        </div>
      </Card>

      {loading ? (
        <Spinner label="Loading complaints..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No complaints found"
          description="Try clearing or adjusting your active filters."
        />
      ) : (
        <>
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Citizen Ref</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Worker</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-[#14532D] whitespace-nowrap">
                      {c.code}
                    </td>
                    <td className="px-4 py-3 text-slate-800 whitespace-nowrap">{c.category}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{c.area}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {c.citizenReference}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {c.effectiveScore}
                      {c.hasOverride && (
                        <span className="text-[10px] text-amber-700 ml-1" title="Admin override">
                          OVR
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge type="priority" value={c.priorityLevel} />
                    </td>
                    <td className="px-4 py-3 text-slate-700 text-xs whitespace-nowrap">
                      {c.assignedWorker ? c.assignedWorker.fullName : 'Unassigned'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge type="status" value={c.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        to={`/admin/complaints/${c.id}`}
                        className="text-xs font-medium text-[#15803D] hover:underline"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden space-y-3">
            {items.map((c) => (
              <Link key={c.id} to={`/admin/complaints/${c.id}`} className="block">
                <Card padding="p-4" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-[#14532D]">{c.code}</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      Score {c.effectiveScore}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{c.category}</p>
                  <p className="text-xs text-slate-500">
                    {c.area} · {c.citizenReference} · {formatDate(c.createdAt)}
                  </p>
                  <p className="text-xs text-slate-600">
                    Worker: {c.assignedWorker ? c.assignedWorker.fullName : 'Unassigned'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge type="priority" value={c.priorityLevel} />
                    <Badge type="status" value={c.status} />
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
              >
                Previous
              </Button>
              <span className="text-xs text-slate-600 tabular-nums">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
