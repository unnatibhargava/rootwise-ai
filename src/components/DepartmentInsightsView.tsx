import { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DEPARTMENTS } from '../data/seedData';
import {
  Complaint,
  Department,
  PreventiveAction,
} from '../types/rootwise';
import { detectRepeatClusters } from '../utils/intelligenceEngine';
import { DepartmentComparisonChart, DepartmentHeatmap } from './Charts';

interface DepartmentInsightsViewProps {
  complaints: Complaint[];
  actions: PreventiveAction[];
  selectedDepartment: Department | null;
  onSelectDepartment: (dept: Department | null) => void;
  onOpenClusterInLab: (clusterId: string) => void;
}

const SERVICE_POPULATION_INDEX: Record<Department, { touchpoints: string; avgResDays: number; trend: string }> = {
  'Water Supply': { touchpoints: '42,000 households', avgResDays: 2.8, trend: '-9% repeat' },
  'Electrical Maintenance': { touchpoints: '18,400 light poles', avgResDays: 3.4, trend: '-12% repeat' },
  'Roads & Infrastructure': { touchpoints: '640 km network', avgResDays: 6.2, trend: '-5% repeat' },
  'Waste Management': { touchpoints: '38,500 daily pickups', avgResDays: 1.9, trend: '-11% repeat' },
  Education: { touchpoints: '14,200 students', avgResDays: 5.1, trend: '-16% repeat' },
  Healthcare: { touchpoints: '9,800 weekly OPD visits', avgResDays: 2.1, trend: '-14% repeat' },
  'Public Administration': { touchpoints: '22,000 monthly filings', avgResDays: 3.0, trend: '-22% repeat' },
};

export function DepartmentInsightsView({
  complaints,
  actions,
  selectedDepartment,
  onSelectDepartment,
  onOpenClusterInLab,
}: DepartmentInsightsViewProps) {
  const clusters = useMemo(() => detectRepeatClusters(complaints), [complaints]);

  const deptRows = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const items = complaints.filter((c) => c.department === dept);
      const repeats = items.filter((c) => c.repeatIndicator !== 'First-Time').length;
      const repeatRate = items.length ? Math.round((repeats / items.length) * 100) : 0;
      const activePrev = actions.filter(
        (a) => a.department === dept && a.status !== 'Completed'
      ).length;
      const meta = SERVICE_POPULATION_INDEX[dept];
      return {
        department: dept,
        total: items.length,
        repeat: repeats,
        repeatRate,
        avgResDays: meta.avgResDays,
        activePrev,
        trend: meta.trend,
        touchpoints: meta.touchpoints,
      };
    });
  }, [complaints, actions]);

  const drawerComplaints = selectedDepartment
    ? complaints.filter((c) => c.department === selectedDepartment)
    : [];
  const drawerClusters = selectedDepartment
    ? clusters.filter((cl) => cl.department === selectedDepartment)
    : [];
  const drawerActions = selectedDepartment
    ? actions.filter((a) => a.department === selectedDepartment)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
          Department Insights
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Contextualized comparison of repeat rates, systemic root causes, and active prevention coverage across service units.
        </p>
      </div>

      {/* Responsible Normalization Note */}
      <div className="rounded-xl bg-[#111827] border border-slate-800 px-4 py-3 flex items-start gap-3 text-xs text-[#94A3B8]">
        <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
        <span>
          <strong className="text-[#F8FAFC]">Comparison Methodology & Fairness Note:</strong> Raw complaint totals reflect underlying service touchpoint scale (e.g., daily waste routes vs. periodic permits) and must not be used to rank or penalize departments punitively. Evaluate each unit on <em>recurrence rate</em>, <em>repeat cluster closure</em>, and <em>active prevention rollout</em>.
        </span>
      </div>

      {/* Department Cards / Table Summary */}
      <div className="rounded-xl bg-[#172033] border border-slate-800/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Department Operational Summary (Click a row to inspect)
          </h2>
          <span className="text-xs text-[#94A3B8]">7 Service Units</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[#94A3B8]">
                <th className="py-3 px-5 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">Service Scale</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Repeat</th>
                <th className="py-3 px-4 font-medium text-right">Repeat Rate</th>
                <th className="py-3 px-4 font-medium text-right">Avg Resolution</th>
                <th className="py-3 px-4 font-medium text-right">Active Actions</th>
                <th className="py-3 px-5 font-medium text-right">90d Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {deptRows.map((row) => (
                <tr
                  key={row.department}
                  onClick={() => onSelectDepartment(row.department)}
                  className={`transition-colors cursor-pointer ${
                    selectedDepartment === row.department
                      ? 'bg-[#38BDF8]/10'
                      : 'hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-3.5 px-5 font-medium text-[#F8FAFC] whitespace-nowrap">
                    {row.department}
                  </td>
                  <td className="py-3.5 px-4 text-[#94A3B8] whitespace-nowrap">{row.touchpoints}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#F8FAFC]">{row.total}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#F59E0B]">{row.repeat}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#F8FAFC]">{row.repeatRate}%</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#94A3B8]">{row.avgResDays}d</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#10B981]">{row.activePrev}</td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#10B981] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <ArrowDownRight className="w-3.5 h-3.5" />
                      {row.trend}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts Row: Comparison & Dept x Root Cause Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Volume vs. Repeat Recurrence Share
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Amber inner bar denotes repeat-flagged records inside total department intake
            </p>
          </div>
          <DepartmentComparisonChart
            stats={deptRows}
            onSelect={(d) => onSelectDepartment(d)}
          />
        </div>

        <div className="xl:col-span-7 rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Department × Root Cause Cluster Heatmap
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Shows systemic failure patterns per department (hypothesized tags)
            </p>
          </div>
          <DepartmentHeatmap
            complaints={complaints}
            mode="rootCause"
            onSelectDepartment={(d) => onSelectDepartment(d)}
          />
        </div>
      </div>

      {/* Department Detail Slide-Over Panel */}
      {selectedDepartment && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl bg-[#111827] border-l border-slate-800 h-full overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#38BDF8] font-mono">
                  <Building2 className="w-4 h-4" />
                  Department Intelligence Profile
                </div>
                <h2 className="text-xl font-bold text-[#F8FAFC] mt-1">{selectedDepartment}</h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Scale context: {SERVICE_POPULATION_INDEX[selectedDepartment].touchpoints} · Avg resolution {SERVICE_POPULATION_INDEX[selectedDepartment].avgResDays} days
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectDepartment(null)}
                className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Clusters */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Repeat Complaint Clusters ({drawerClusters.length})
              </h3>
              {drawerClusters.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No multi-record repeat clusters detected for this unit.</p>
              ) : (
                drawerClusters.map((cl) => (
                  <div key={cl.id} className="rounded-lg bg-[#172033] border border-slate-800 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#F8FAFC]">{cl.label}</span>
                      <span className="font-mono text-[#F59E0B]">{cl.recurrenceRisk}% risk</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                      <span>{cl.clusterSize} records · {cl.locations.join(', ')}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDepartment(null);
                          onOpenClusterInLab(cl.id);
                        }}
                        className="text-[#38BDF8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        Analyze <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Active Prevention Actions */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Prevention Actions ({drawerActions.length})
              </h3>
              {drawerActions.map((act) => (
                <div key={act.id} className="rounded-lg bg-[#172033] border border-slate-800 p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                      {act.title}
                    </span>
                    <span className="font-mono text-[#38BDF8] shrink-0">{act.status}</span>
                  </div>
                  <p className="text-[#94A3B8]">{act.preventiveAction}</p>
                </div>
              ))}
            </div>

            {/* Recent Complaint History */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Recent Complaint History ({drawerComplaints.length})
              </h3>
              <div className="divide-y divide-slate-800/80 rounded-lg bg-[#172033] border border-slate-800 px-3.5">
                {drawerComplaints.slice(0, 8).map((c) => (
                  <div key={c.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#F8FAFC]">
                        <span className="font-mono text-[#38BDF8] mr-1.5">{c.id}</span>
                        {c.title}
                      </span>
                      <span className="font-mono text-[#94A3B8] shrink-0">{c.date}</span>
                    </div>
                    <div className="text-[#94A3B8]">
                      {c.location} · {c.status} · {c.repeatIndicator}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
