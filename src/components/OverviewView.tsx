import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  FileBarChart2,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  MONTHLY_TREND_BASELINE,
  PREVENTION_IMPACT_CLUSTERS,
} from '../data/seedData';
import {
  Complaint,
  Department,
  NavSection,
  PreventiveAction,
  SmartAlert,
} from '../types/rootwise';
import {
  computeWorkspaceMetrics,
  getRootCauseDistribution,
} from '../utils/intelligenceEngine';
import { AnimatedNumber } from './AnimatedNumber';
import {
  ComplaintTrendChart,
  DepartmentHeatmap,
  PreventionImpactChart,
  RepeatVsFirstChart,
  RootCauseDonutChart,
} from './Charts';

interface OverviewViewProps {
  complaints: Complaint[];
  filteredComplaints: Complaint[];
  actions: PreventiveAction[];
  alerts: SmartAlert[];
  departmentFilter: string;
  dateRange: string;
  onDismissAlert: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  onInspectDepartment: (dept: Department) => void;
  onOpenSimulation: () => void;
  onOpenReport: () => void;
}

export function OverviewView({
  complaints,
  filteredComplaints,
  actions,
  alerts,
  departmentFilter,
  dateRange,
  onDismissAlert,
  onNavigate,
  onInspectDepartment,
  onOpenSimulation,
  onOpenReport,
}: OverviewViewProps) {
  const metrics = computeWorkspaceMetrics(complaints, actions);
  const rootCauseData = getRootCauseDistribution(filteredComplaints);

  // Scale monthly chart dynamically when a specific department or date range is selected
  const scaleFactor =
    departmentFilter === 'All Departments'
      ? 1
      : Math.max(0.14, filteredComplaints.length / Math.max(1, complaints.length));

  const monthSlice = dateRange === '30d' ? 2 : dateRange === '90d' ? 4 : 6;
  const simAdded = complaints.filter((c) => c.simulated).length;

  const monthlyData = MONTHLY_TREND_BASELINE.slice(-monthSlice).map((m, idx, arr) => {
    const isLast = idx === arr.length - 1;
    const total = Math.round(m.total * scaleFactor) + (isLast ? simAdded : 0);
    const repeat = Math.round(m.repeat * scaleFactor) + (isLast ? simAdded : 0);
    return {
      month: m.month,
      total,
      repeat,
      firstTime: Math.max(0, total - repeat),
      prevented: Math.round(m.prevented * scaleFactor),
    };
  });

  const kpiCards = [
    {
      label: 'Total Grievances',
      value: metrics.totalGrievances,
      decimals: 0,
      suffix: '',
      trend: '-6.8%',
      trendPositive: true,
      note: 'vs. prior 6-month baseline',
      icon: Layers,
      accent: 'text-[#38BDF8]',
    },
    {
      label: 'Repeat Complaints',
      value: metrics.repeatComplaints,
      decimals: 0,
      suffix: '',
      trend: '-14.2%',
      trendPositive: true,
      note: 'Clustered recurrence matches',
      icon: RefreshCw,
      accent: 'text-[#F59E0B]',
    },
    {
      label: 'Repeat Complaint Rate',
      value: metrics.repeatRate,
      decimals: 1,
      suffix: '%',
      trend: '-3.1 pts',
      trendPositive: true,
      note: 'Target < 18.0% across wards',
      icon: Activity,
      accent: 'text-[#F59E0B]',
    },
    {
      label: 'Root Causes Identified',
      value: metrics.rootCausesIdentified,
      decimals: 0,
      suffix: '',
      trend: '+4 new',
      trendPositive: true,
      note: 'Hypotheses under verification',
      icon: GitBranch,
      accent: 'text-[#38BDF8]',
    },
    {
      label: 'Preventive Actions Active',
      value: metrics.preventiveActionsActive,
      decimals: 0,
      suffix: '',
      trend: '+3 this mo',
      trendPositive: true,
      note: `${actions.filter((a) => a.status === 'Completed').length} completed · ${actions.filter((a) => a.status === 'In Progress').length} in progress`,
      icon: ShieldCheck,
      accent: 'text-[#10B981]',
    },
    {
      label: 'Estimated Complaints Prevented',
      value: metrics.estimatedPrevented,
      decimals: 0,
      suffix: '',
      trend: '+18.4%',
      trendPositive: true,
      note: 'Estimated from mitigated clusters',
      icon: CheckCircle2,
      accent: 'text-[#10B981]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Intelligence Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#111827]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-between space-y-5 relative z-10">
            <div className="space-y-2.5">
              <p className="text-xs font-mono text-[#10B981] tracking-wide">
                Grievance Intelligence Overview · {departmentFilter} · {dateRange === '30d' ? 'Last 30 Days' : dateRange === '90d' ? 'Last 90 Days' : 'Past 6 Months'}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] tracking-tight text-balance leading-snug">
                Understand recurring problems. Fix the systems behind them.
              </h1>
              <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl leading-relaxed">
                Most grievance systems solve individual complaints.{' '}
                <span className="text-[#F8FAFC] font-medium">
                  RootWise AI identifies the system failures that cause complaints to repeat.
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenSimulation}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                Run Live Intelligence Simulation
              </button>
              <button
                type="button"
                onClick={onOpenReport}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#172033] hover:bg-slate-800 border border-slate-700 text-[#F8FAFC] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileBarChart2 className="w-4 h-4 text-[#38BDF8]" />
                Generate Intelligence Report
              </button>
              <button
                type="button"
                onClick={() => onNavigate('root-cause-lab')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[#38BDF8] hover:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Root Cause Lab →
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-full bg-gradient-to-br from-[#0B1120] via-[#111827] to-[#172033] border-t lg:border-t-0 lg:border-l border-slate-800">
            <img
              src="/src/assets/images/rootwise_civic_blueprint_1795970311612.jpg"
              alt="Civic infrastructure root-cause network diagram"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-75"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#111827] via-[#111827]/45 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-[#94A3B8] bg-[#0B1120]/85 backdrop-blur-sm border border-slate-800/80 rounded-lg px-3.5 py-2.5">
              <span>Pipeline: Complaint → Pattern → Root Cause → Prevention</span>
              <span className="font-mono text-[#10B981] tabular-nums shrink-0 ml-2">
                {metrics.clusters.length} active clusters
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Animated KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 flex flex-col justify-between hover:border-slate-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-medium text-[#94A3B8]">{kpi.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${kpi.accent}`} />
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div className="text-3xl font-bold text-[#F8FAFC] font-display tabular-nums tracking-tight">
                  <AnimatedNumber value={kpi.value} decimals={kpi.decimals} suffix={kpi.suffix} />
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#10B981]">
                  {kpi.trend.startsWith('-') ? (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  )}
                  {kpi.trend}
                </span>
              </div>

              <p className="mt-2 text-xs text-[#94A3B8]">{kpi.note}</p>
            </div>
          );
        })}
      </section>

      {/* Smart Alerts Section */}
      {alerts.length > 0 && (
        <section className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                Emerging Pattern & Recurrence Alerts
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Computed directly from active grievance clusters in the workspace dataset
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('intelligence')}
              className="text-xs font-medium text-[#38BDF8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
            >
              Inspect Clusters in Detection Engine →
            </button>
          </div>

          <div className="divide-y divide-slate-800/80">
            {alerts.slice(0, 4).map((alert) => {
              const sevColor =
                alert.severity === 'Critical'
                  ? 'text-[#EF4444]'
                  : alert.severity === 'High'
                    ? 'text-[#F59E0B]'
                    : 'text-[#38BDF8]';
              return (
                <div
                  key={alert.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1 font-semibold ${sevColor}`}>
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {alert.severity}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#94A3B8]">{alert.department}</span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono text-[#94A3B8] tabular-nums">{alert.timestamp}</span>
                    </div>
                    <p className="text-sm font-medium text-[#F8FAFC]">{alert.title}</p>
                    <p className="text-xs text-[#94A3B8]">
                      {alert.patternDetected} <span className="text-slate-500">({alert.supportingData})</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('root-cause-lab')}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1120] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Investigate
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissAlert(alert.id)}
                      aria-label="Dismiss alert"
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Charts Grid Row 1: Trend & Repeat vs First-Time */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                A. Monthly Complaint Volume Trend
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Total incoming grievances and estimated prevented load
              </p>
            </div>
            <span className="text-xs font-mono text-[#38BDF8] tabular-nums">
              {monthlyData.length}-mo view
            </span>
          </div>
          <ComplaintTrendChart data={monthlyData} />
        </div>

        <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              B. Repeat vs. First-Time Complaints
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Tracking recurrence contraction as systemic fixes roll out
            </p>
          </div>
          <RepeatVsFirstChart data={monthlyData} />
        </div>
      </section>

      {/* Charts Grid Row 2: Root Cause Distribution & Prevention Impact */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              D. Root Cause Distribution
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Primary systemic failure drivers across {filteredComplaints.length} active records
            </p>
          </div>
          <RootCauseDonutChart data={rootCauseData} />
        </div>

        <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                E. Prevention Impact (Before vs. After)
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Observed & projected cluster drop following preventive interventions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('prevention-engine')}
              className="text-xs text-[#10B981] hover:underline cursor-pointer whitespace-nowrap"
            >
              Manage Actions →
            </button>
          </div>
          <PreventionImpactChart data={PREVENTION_IMPACT_CLUSTERS} />
        </div>
      </section>

      {/* Chart Row 3: Department x Category Heatmap */}
      <section className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              C. Department × Category Recurrence Heatmap
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Click any department row or cell to open detailed Department Insights
            </p>
          </div>
          <span className="text-xs text-[#94A3B8]">
            Privacy Note: Personal complainant identifiers are masked across all analytics.
          </span>
        </div>
        <DepartmentHeatmap
          complaints={filteredComplaints}
          mode="category"
          onSelectDepartment={onInspectDepartment}
        />
      </section>
    </div>
  );
}
