import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PlusCircle, Search } from 'lucide-react';
import api from '../../api/client.js';
import {
  Badge,
  Button,
  Card,
  DemoNotice,
  EmptyState,
  ErrorState,
  Input,
  SafeImage,
  Select,
  Spinner,
} from '../../components/ui.jsx';
import {
  extractErrorMessage,
  formatDate,
  getImageUrl,
  STATUS_LABELS,
  STATUSES,
} from '../../constants.js';

export default function MyComplaintsPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: '', priorityLevel: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/complaints', {
        params: {
          page: filters.page,
          limit: 12,
          search: filters.search,
          status: filters.status,
          priorityLevel: filters.priorityLevel,
        },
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
  }, [filters.search, filters.status, filters.priorityLevel, filters.page]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
            My Complaints
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {pagination.total} report{pagination.total === 1 ? '' : 's'} filed under your account.
          </p>
        </div>
        <Link to="/citizen/report">
          <Button>
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            Report Waste
          </Button>
        </Link>
      </div>

      {items.some((i) => i.isDemo) && <DemoNotice />}

      <Card padding="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Input
              placeholder="Search by ID (SK-1001) or category..."
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              aria-label="Search my complaints"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" aria-hidden="true" />
          </div>
          <Select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </Select>
          <Select
            aria-label="Filter by priority"
            value={filters.priorityLevel}
            onChange={(e) => setFilters((p) => ({ ...p, priorityLevel: e.target.value, page: 1 }))}
          >
            <option value="">All priorities</option>
            {['Critical', 'High', 'Medium', 'Low'].map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <Spinner label="Loading your complaints..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No complaints match your filter"
          description="Adjust your search criteria or submit a new waste report."
          action={
            <Link to="/citizen/report">
              <Button size="sm">Report Waste</Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Report</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={getImageUrl(c.beforeImage)}
                          alt={c.code}
                          className="w-12 h-9 rounded object-cover bg-slate-100 shrink-0"
                        />
                        <span className="font-mono font-semibold text-[#14532D]">{c.code}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{c.category}</td>
                    <td className="px-4 py-3 text-slate-600">{c.area}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(c.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Badge type="priority" value={c.priorityLevel} />
                        <span className="font-mono text-xs text-slate-500 tabular-nums">{c.effectiveScore}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge type="status" value={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/citizen/complaints/${c.id}`} className="text-xs font-medium text-[#15803D] hover:underline">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {items.map((c) => (
              <Link key={c.id} to={`/citizen/complaints/${c.id}`} className="block">
                <Card padding="p-4" className="flex gap-3 items-start">
                  <SafeImage
                    src={getImageUrl(c.beforeImage)}
                    alt={c.code}
                    className="w-20 h-16 rounded-lg object-cover bg-slate-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#14532D]">{c.code}</span>
                      <span className="text-xs text-slate-500">{formatDate(c.createdAt)}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 truncate">{c.category}</p>
                    <p className="text-xs text-slate-500">{c.area}</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Badge type="priority" value={c.priorityLevel} />
                      <Badge type="status" value={c.status} />
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 pt-2">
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
