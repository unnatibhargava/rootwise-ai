import { FormEvent, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { COMPLAINT_CATEGORIES, DEPARTMENTS } from '../data/seedData';
import {
  Complaint,
  ComplaintStatus,
  Department,
  RepeatIndicator,
  Severity,
} from '../types/rootwise';
import { maskPII } from '../utils/intelligenceEngine';

interface ComplaintExplorerViewProps {
  complaints: Complaint[];
  globalSearch: string;
  onAddComplaint: (c: Complaint) => void;
  onUpdateComplaint: (c: Complaint) => void;
  onDeleteComplaint: (id: string) => void;
  onAnalyzeInIntelligence: (c: Complaint) => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const STATUS_OPTIONS: ComplaintStatus[] = [
  'Open',
  'Investigating',
  'Action Planned',
  'Resolved',
  'Reopened',
];

const REPEAT_OPTIONS: RepeatIndicator[] = [
  'First-Time',
  'Potential Repeat',
  'High Recurrence',
  'Recurring System Issue',
];

export function ComplaintExplorerView({
  complaints,
  globalSearch,
  onAddComplaint,
  onUpdateComplaint,
  onDeleteComplaint,
  onAnalyzeInIntelligence,
  onToast,
}: ComplaintExplorerViewProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [repeatFilter, setRepeatFilter] = useState('All');
  const [sortField, setSortField] = useState<'date' | 'id' | 'severity'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [viewing, setViewing] = useState<Complaint | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Complaint | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState<Department>('Water Supply');
  const [category, setCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('2026-11-29');
  const [status, setStatus] = useState<ComplaintStatus>('Open');
  const [severity, setSeverity] = useState<Severity>('Medium');
  const [repeatIndicator, setRepeatIndicator] = useState<RepeatIndicator>('Potential Repeat');

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    const sevWeight: Record<Severity, number> = { Low: 1, Medium: 2, High: 3, Critical: 4 };

    return complaints
      .filter((c) => {
        if (deptFilter !== 'All' && c.department !== deptFilter) return false;
        if (statusFilter !== 'All' && c.status !== statusFilter) return false;
        if (severityFilter !== 'All' && c.severity !== severityFilter) return false;
        if (repeatFilter !== 'All' && c.repeatIndicator !== repeatFilter) return false;
        if (combinedQuery) {
          const hay = `${c.id} ${c.title} ${c.description} ${c.department} ${c.location} ${c.category}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'date') cmp = a.date.localeCompare(b.date);
        else if (sortField === 'id') cmp = a.id.localeCompare(b.id);
        else cmp = sevWeight[a.severity] - sevWeight[b.severity];
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [complaints, deptFilter, statusFilter, severityFilter, repeatFilter, combinedQuery, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const openAddModal = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDepartment('Water Supply');
    setCategory(COMPLAINT_CATEGORIES[0]);
    setLocation('Sector 4 · North Zone');
    setDate('2026-11-29');
    setStatus('Open');
    setSeverity('Medium');
    setRepeatIndicator('Potential Repeat');
    setFormOpen(true);
  };

  const openEditModal = (c: Complaint) => {
    setEditing(c);
    setTitle(c.title);
    setDescription(c.description);
    setDepartment(c.department);
    setCategory(c.category);
    setLocation(c.location);
    setDate(c.date);
    setStatus(c.status);
    setSeverity(c.severity);
    setRepeatIndicator(c.repeatIndicator);
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editing) {
      onUpdateComplaint({
        ...editing,
        title: maskPII(title.trim()),
        description: maskPII(description.trim()),
        department,
        category,
        location: location.trim(),
        date,
        status,
        severity,
        repeatIndicator,
      });
      onToast(`Updated complaint ${editing.id}.`, 'success');
    } else {
      const nextNum = 1042 + complaints.length;
      onAddComplaint({
        id: `CMP-${nextNum}`,
        title: maskPII(title.trim()),
        description: maskPII(description.trim()),
        department,
        category,
        location: location.trim() || 'Central Ward',
        date,
        status,
        severity,
        repeatIndicator,
      });
      onToast(`Added complaint CMP-${nextNum}.`, 'success');
    }
    setFormOpen(false);
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Title', 'Department', 'Category', 'Location', 'Date', 'Status', 'Repeat Indicator', 'Severity'];
    const rows = filtered.map((c) =>
      [c.id, c.title, c.department, c.category, c.location, c.date, c.status, c.repeatIndicator, c.severity]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rootwise-complaints-export.csv';
    link.click();
    URL.revokeObjectURL(url);
    onToast(`Exported ${filtered.length} records to CSV.`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
            Complaint Explorer
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Search, filter, audit, and manage grievance records with PII protection and recurrence indicators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#172033] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#38BDF8]" />
            Export CSV ({filtered.length})
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Complaint
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, title, location..."
            className="w-full rounded-lg bg-[#0B1120] border border-slate-700 pl-9 pr-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value="All">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value="All">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={repeatFilter}
          onChange={(e) => {
            setRepeatFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value="All">All Repeat Signals</option>
          {REPEAT_OPTIONS.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-[#172033] border border-slate-800/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[#94A3B8]">
                <th className="py-3 px-4 font-medium">
                  <button type="button" onClick={() => toggleSort('id')} className="hover:text-[#F8FAFC] cursor-pointer">
                    ID {sortField === 'id' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="py-3 px-4 font-medium">Complaint Title</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Location</th>
                <th className="py-3 px-4 font-medium">
                  <button type="button" onClick={() => toggleSort('date')} className="hover:text-[#F8FAFC] cursor-pointer">
                    Date {sortField === 'date' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Repeat Indicator</th>
                <th className="py-3 px-4 font-medium">
                  <button type="button" onClick={() => toggleSort('severity')} className="hover:text-[#F8FAFC] cursor-pointer">
                    Severity {sortField === 'severity' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                  </button>
                </th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-[#94A3B8]">
                    No grievance records match the active filters.
                  </td>
                </tr>
              ) : (
                paginated.map((c) => {
                  const sevText =
                    c.severity === 'Critical'
                      ? 'text-[#EF4444]'
                      : c.severity === 'High'
                        ? 'text-[#F59E0B]'
                        : c.severity === 'Medium'
                          ? 'text-[#38BDF8]'
                          : 'text-[#94A3B8]';

                  const repText =
                    c.repeatIndicator === 'Recurring System Issue'
                      ? 'text-[#EF4444]'
                      : c.repeatIndicator === 'High Recurrence'
                        ? 'text-[#F59E0B]'
                        : c.repeatIndicator === 'Potential Repeat'
                          ? 'text-[#38BDF8]'
                          : 'text-[#94A3B8]';

                  return (
                    <tr key={c.id} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-3 px-4 font-mono text-[#38BDF8] whitespace-nowrap">{c.id}</td>
                      <td className="py-3 px-4 text-[#F8FAFC] font-medium max-w-[240px] truncate" title={c.title}>
                        {c.title}
                      </td>
                      <td className="py-3 px-4 text-[#94A3B8] whitespace-nowrap">{c.department}</td>
                      <td className="py-3 px-4 text-[#94A3B8] whitespace-nowrap">{c.category}</td>
                      <td className="py-3 px-4 text-[#94A3B8] whitespace-nowrap">{c.location}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">{c.date}</td>
                      <td className="py-3 px-4 text-[#F8FAFC] whitespace-nowrap">{c.status}</td>
                      <td className={`py-3 px-4 font-medium whitespace-nowrap ${repText}`}>{c.repeatIndicator}</td>
                      <td className={`py-3 px-4 font-semibold whitespace-nowrap ${sevText}`}>{c.severity}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(c)}
                            title="View details"
                            className="p-1.5 rounded hover:bg-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            title="Edit complaint"
                            className="p-1.5 rounded hover:bg-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteComplaint(c.id);
                              onToast(`Deleted ${c.id}.`, 'info');
                            }}
                            title="Delete complaint"
                            className="p-1.5 rounded hover:bg-slate-800 text-[#94A3B8] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-[#94A3B8]">
          <span className="font-mono tabular-nums">
            Showing {(safePage - 1) * pageSize + (paginated.length ? 1 : 0)}–{(safePage - 1) * pageSize + paginated.length} of {filtered.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-slate-700 disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono tabular-nums text-[#F8FAFC]">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-700 disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* View Details Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#111827] border border-slate-700 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#38BDF8]">
                  {viewing.id} · {viewing.date} · {viewing.department}
                </div>
                <h2 className="text-lg font-semibold text-[#F8FAFC] mt-1">{viewing.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#94A3B8] leading-relaxed bg-[#0B1120] border border-slate-800 rounded-lg p-3.5">
              {viewing.description}
            </p>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#94A3B8]">Location:</span>
                <div className="text-[#F8FAFC] font-medium mt-0.5">{viewing.location}</div>
              </div>
              <div>
                <span className="text-[#94A3B8]">Category:</span>
                <div className="text-[#F8FAFC] font-medium mt-0.5">{viewing.category}</div>
              </div>
              <div>
                <span className="text-[#94A3B8]">Status:</span>
                <div className="text-[#F8FAFC] font-medium mt-0.5">{viewing.status}</div>
              </div>
              <div>
                <span className="text-[#94A3B8]">Repeat Indicator:</span>
                <div className="text-[#F59E0B] font-medium mt-0.5">{viewing.repeatIndicator}</div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const item = viewing;
                  setViewing(null);
                  onAnalyzeInIntelligence(item);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold text-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Inspect in RootWise Intelligence
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#111827] border border-slate-700 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                {editing ? `Edit Complaint (${editing.id})` : 'Add New Grievance Record'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Complaint Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value as Department)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  >
                    {COMPLAINT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as Severity)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Repeat Indicator</label>
                  <select
                    value={repeatIndicator}
                    onChange={(e) => setRepeatIndicator(e.target.value as RepeatIndicator)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  >
                    {REPEAT_OPTIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold cursor-pointer"
                >
                  {editing ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
