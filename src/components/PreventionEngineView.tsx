import { FormEvent, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DEPARTMENTS } from '../data/seedData';
import {
  Complaint,
  Department,
  PreventionStatus,
  PreventiveAction,
} from '../types/rootwise';
import {
  detectRepeatClusters,
  generatePreventionPlanWithFallback,
} from '../utils/intelligenceEngine';

interface PreventionEngineViewProps {
  complaints: Complaint[];
  actions: PreventiveAction[];
  onCreateAction: (action: PreventiveAction) => void;
  onUpdateAction: (action: PreventiveAction) => void;
  onDeleteAction: (id: string) => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const STATUSES: PreventionStatus[] = ['Pending', 'In Progress', 'Completed', 'Needs Review'];

export function PreventionEngineView({
  complaints,
  actions,
  onCreateAction,
  onUpdateAction,
  onDeleteAction,
  onToast,
}: PreventionEngineViewProps) {
  const [viewMode, setViewMode] = useState<'tracker' | 'timeline'>('tracker');
  const [statusFilter, setStatusFilter] = useState<'All' | PreventionStatus>('All');
  const [isGenerating, setIsGenerating] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PreventiveAction | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [preventiveAction, setPreventiveAction] = useState('');
  const [department, setDepartment] = useState<Department>('Water Supply');
  const [ownerRole, setOwnerRole] = useState('');
  const [priority, setPriority] = useState<PreventiveAction['priority']>('High');
  const [estimatedTime, setEstimatedTime] = useState('3 weeks');
  const [requiredResources, setRequiredResources] = useState('');
  const [monitoringMetric, setMonitoringMetric] = useState('');
  const [successCriteria, setSuccessCriteria] = useState('');
  const [followUpDate, setFollowUpDate] = useState('2026-12-28');
  const [status, setStatus] = useState<PreventionStatus>('Pending');

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setRootCause('');
    setPreventiveAction('');
    setDepartment('Water Supply');
    setOwnerRole('Operations Supervisor');
    setPriority('High');
    setEstimatedTime('3 weeks');
    setRequiredResources('Field checklist & audit log');
    setMonitoringMetric('30-day repeat complaint rate');
    setSuccessCriteria('Reduce repeat complaints by 50% over 60 days.');
    setFollowUpDate('2026-12-28');
    setStatus('Pending');
    setModalOpen(true);
  };

  const openEditModal = (item: PreventiveAction) => {
    setEditing(item);
    setTitle(item.title);
    setRootCause(item.rootCause);
    setPreventiveAction(item.preventiveAction);
    setDepartment(item.department);
    setOwnerRole(item.ownerRole);
    setPriority(item.priority);
    setEstimatedTime(item.estimatedTime);
    setRequiredResources(item.requiredResources);
    setMonitoringMetric(item.monitoringMetric);
    setSuccessCriteria(item.successCriteria);
    setFollowUpDate(item.followUpDate);
    setStatus(item.status);
    setModalOpen(true);
  };

  const handleSaveForm = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !preventiveAction.trim()) return;

    if (editing) {
      onUpdateAction({
        ...editing,
        title: title.trim(),
        rootCause: rootCause.trim(),
        preventiveAction: preventiveAction.trim(),
        department,
        ownerRole: ownerRole.trim(),
        priority,
        estimatedTime: estimatedTime.trim(),
        requiredResources: requiredResources.trim(),
        monitoringMetric: monitoringMetric.trim(),
        successCriteria: successCriteria.trim(),
        followUpDate,
        status,
      });
      onToast(`Updated ${editing.id}.`, 'success');
    } else {
      onCreateAction({
        id: `PRV-${Math.floor(300 + Math.random() * 600)}`,
        title: title.trim(),
        rootCause: rootCause.trim() || 'Identified systemic bottleneck (hypothesis)',
        preventiveAction: preventiveAction.trim(),
        department,
        ownerRole: ownerRole.trim() || `${department} Lead`,
        priority,
        estimatedTime: estimatedTime.trim(),
        requiredResources: requiredResources.trim(),
        monitoringMetric: monitoringMetric.trim(),
        successCriteria: successCriteria.trim(),
        followUpDate,
        status,
        createdAt: '2026-11-29',
      });
      onToast('New preventive action created.', 'success');
    }
    setModalOpen(false);
  };

  const handleGeneratePlanAI = async () => {
    setIsGenerating(true);
    const clusters = detectRepeatClusters(complaints);
    const result = await generatePreventionPlanWithFallback(clusters, actions);
    result.actions.forEach((plan, idx) => {
      onCreateAction({
        ...plan,
        id: `PRV-${Math.floor(400 + Math.random() * 500 + idx)}`,
        status: 'Pending',
        createdAt: '2026-11-29',
      });
    });
    setIsGenerating(false);

    if (result.source === 'local-fallback') {
      onToast(`Gemini API unavailable — Generated ${result.actions.length} local preventive plans.`, 'info');
    } else {
      onToast(`Generated ${result.actions.length} AI preventive plans.`, 'success');
    }
  };

  const filtered =
    statusFilter === 'All'
      ? actions
      : actions.filter((a) => a.status === statusFilter);

  const sortedTimeline = [...filtered].sort((a, b) =>
    a.followUpDate.localeCompare(b.followUpDate)
  );

  const statusColor = (s: PreventionStatus) => {
    switch (s) {
      case 'Completed':
        return 'text-[#10B981] border-[#10B981]/35 bg-[#10B981]/10';
      case 'In Progress':
        return 'text-[#38BDF8] border-[#38BDF8]/35 bg-[#38BDF8]/10';
      case 'Needs Review':
        return 'text-[#EF4444] border-[#EF4444]/35 bg-[#EF4444]/10';
      default:
        return 'text-[#F59E0B] border-[#F59E0B]/35 bg-[#F59E0B]/10';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
            Prevention Engine
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Convert root-cause hypotheses into owned, measurable preventive interventions with monitoring metrics and follow-up dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGeneratePlanAI}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-[#0B1120] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {isGenerating ? 'Generating...' : 'Generate Prevention Plan with AI'}
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#172033] hover:bg-slate-800 border border-slate-700 text-sm font-medium text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#38BDF8]" />
            New Action
          </button>
        </div>
      </div>

      {/* Filter & View Mode Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
          {(['All', ...STATUSES] as const).map((s) => {
            const count =
              s === 'All' ? actions.length : actions.filter((a) => a.status === s).length;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === s
                    ? 'bg-[#172033] text-[#F8FAFC] border border-slate-700'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {s} <span className="font-mono tabular-nums text-slate-400">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setViewMode('tracker')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'tracker' ? 'bg-[#172033] text-[#F8FAFC]' : 'text-[#94A3B8]'
            }`}
          >
            Action Tracker
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'timeline' ? 'bg-[#172033] text-[#F8FAFC]' : 'text-[#94A3B8]'
            }`}
          >
            Prevention Timeline
          </button>
        </div>
      </div>

      {viewMode === 'tracker' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono text-[#38BDF8]">{item.id}</span>
                      <span>·</span>
                      <span>{item.department}</span>
                      <span>·</span>
                      <span>Priority: {item.priority}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F8FAFC]">{item.title}</h3>
                  </div>

                  <select
                    value={item.status}
                    aria-label={`Status for ${item.title}`}
                    onChange={(e) =>
                      onUpdateAction({ ...item, status: e.target.value as PreventionStatus })
                    }
                    className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer focus:outline-none ${statusColor(item.status)}`}
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st} className="bg-[#0B1120] text-[#F8FAFC]">
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="text-[#94A3B8]">
                    <span className="text-[#F8FAFC] font-medium">Root Cause: </span>
                    {item.rootCause}
                  </p>
                  <p className="text-[#94A3B8]">
                    <span className="text-[#10B981] font-medium">Preventive Action: </span>
                    {item.preventiveAction}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80 text-xs">
                  <div>
                    <span className="text-[#94A3B8]">Monitoring Metric:</span>
                    <div className="text-[#F8FAFC] mt-0.5">{item.monitoringMetric}</div>
                  </div>
                  <div>
                    <span className="text-[#94A3B8]">Success Criteria:</span>
                    <div className="text-[#F8FAFC] mt-0.5">{item.successCriteria}</div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <div className="flex flex-wrap items-center gap-3">
                  <span>Owner: <strong className="text-[#F8FAFC] font-medium">{item.ownerRole}</strong></span>
                  <span className="font-mono tabular-nums flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {item.estimatedTime}
                  </span>
                  <span className="font-mono tabular-nums flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Due {item.followUpDate}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateAction({ ...item, status: 'Completed' });
                        onToast(`Marked ${item.id} as Completed.`, 'success');
                      }}
                      title="Mark completed"
                      className="p-1.5 rounded-md hover:bg-slate-800 text-[#10B981] transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    title="Edit action"
                    className="p-1.5 rounded-md hover:bg-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAction(item.id);
                      onToast(`Removed ${item.id}.`, 'info');
                    }}
                    title="Delete action"
                    className="p-1.5 rounded-md hover:bg-slate-800 text-[#94A3B8] hover:text-[#EF4444] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Prevention Timeline View */
        <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Rollout & Follow-Up Prevention Timeline
            </h2>
            <ShieldCheck className="w-5 h-5 text-[#10B981]" />
          </div>

          <div className="divide-y divide-slate-800/80">
            {sortedTimeline.map((item) => (
              <div
                key={item.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <div className="w-28 shrink-0 font-mono text-xs tabular-nums text-[#38BDF8] pt-0.5">
                    {item.followUpDate}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono text-[#F8FAFC]">{item.id}</span>
                      <span>·</span>
                      <span>{item.department}</span>
                      <span>·</span>
                      <span>{item.ownerRole}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#F8FAFC]">{item.title}</p>
                    <p className="text-xs text-[#94A3B8]">
                      Success Target: {item.successCriteria}
                    </p>
                  </div>
                </div>

                <span className={`px-2.5 py-1 rounded border text-xs font-medium self-start md:self-center shrink-0 ${statusColor(item.status)}`}>
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-xl bg-[#111827] border border-slate-700 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                {editing ? `Edit Preventive Action (${editing.id})` : 'Create Preventive Action'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Action Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Target Root Cause</label>
                <input
                  type="text"
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Preventive Intervention</label>
                <textarea
                  rows={2}
                  value={preventiveAction}
                  onChange={(e) => setPreventiveAction(e.target.value)}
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
                  <label className="block text-xs text-[#94A3B8] mb-1">Suggested Owner Role</label>
                  <input
                    type="text"
                    value={ownerRole}
                    onChange={(e) => setOwnerRole(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PreventiveAction['priority'])}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Est. Timeframe</label>
                  <input
                    type="text"
                    value={estimatedTime}
                    onChange={(e) => setEstimatedTime(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Follow-Up Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Monitoring Metric</label>
                  <input
                    type="text"
                    value={monitoringMetric}
                    onChange={(e) => setMonitoringMetric(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Success Criteria</label>
                  <input
                    type="text"
                    value={successCriteria}
                    onChange={(e) => setSuccessCriteria(e.target.value)}
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold cursor-pointer"
                >
                  Save Action
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
