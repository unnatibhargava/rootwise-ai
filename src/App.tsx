import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  Building2,
  CheckCircle2,
  Database,
  GitBranch,
  LayoutDashboard,
  Menu,
  Microscope,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { DEPARTMENTS } from './data/seedData';
import {
  Complaint,
  CopilotMessage,
  Department,
  NavSection,
  PreventiveAction,
} from './types/rootwise';
import {
  generateSmartAlerts,
} from './utils/intelligenceEngine';
import {
  loadComplaints,
  loadCopilotHistory,
  loadDismissedAlerts,
  loadPreventiveActions,
  resetDemoWorkspace,
  saveComplaints,
  saveCopilotHistory,
  saveDismissedAlerts,
  savePreventiveActions,
} from './utils/storage';
import { OverviewView } from './components/OverviewView';
import { ComplaintIntelligenceView } from './components/ComplaintIntelligenceView';
import { RootCauseLabView } from './components/RootCauseLabView';
import { PreventionEngineView } from './components/PreventionEngineView';
import { DepartmentInsightsView } from './components/DepartmentInsightsView';
import { ComplaintExplorerView } from './components/ComplaintExplorerView';
import { CopilotView } from './components/CopilotView';
import { SimulationModal } from './components/SimulationModal';
import { ReportModal } from './components/ReportModal';

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'intelligence', label: 'Complaint Intelligence', icon: Sparkles },
  { id: 'root-cause-lab', label: 'Root Cause Lab', icon: Microscope },
  { id: 'prevention-engine', label: 'Prevention Engine', icon: ShieldCheck },
  { id: 'departments', label: 'Department Insights', icon: Building2 },
  { id: 'explorer', label: 'Complaint Explorer', icon: Database },
  { id: 'copilot', label: 'AI Copilot', icon: Bot },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [complaints, setComplaints] = useState<Complaint[]>(() => loadComplaints());
  const [actions, setActions] = useState<PreventiveAction[]>(() => loadPreventiveActions());
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>(() => loadDismissedAlerts());
  const [copilotHistory, setCopilotHistory] = useState<CopilotMessage[]>(() => loadCopilotHistory());

  // Global top bar filters
  const [globalSearch, setGlobalSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All Departments');
  const [dateRange, setDateRange] = useState<'30d' | '90d' | '6m'>('6m');

  // Popovers & Modals
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [simulationOpen, setSimulationOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // Cross-module selection states
  const [labClusterId, setLabClusterId] = useState<string | null>(null);
  const [selectedDeptDrawer, setSelectedDeptDrawer] = useState<Department | null>(null);
  const [inspectComplaint, setInspectComplaint] = useState<Complaint | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    saveComplaints(complaints);
  }, [complaints]);

  useEffect(() => {
    savePreventiveActions(actions);
  }, [actions]);

  useEffect(() => {
    saveDismissedAlerts(dismissedAlerts);
  }, [dismissedAlerts]);

  useEffect(() => {
    saveCopilotHistory(copilotHistory);
  }, [copilotHistory]);

  const showToast = (message: string, tone: 'success' | 'info' | 'warning' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const filteredComplaints = useMemo(() => {
    const cutoffDays = dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 200;
    const refTime = new Date('2026-11-29').getTime();

    return complaints.filter((c) => {
      if (departmentFilter !== 'All Departments' && c.department !== departmentFilter) {
        return false;
      }
      const cTime = new Date(c.date).getTime();
      if (!Number.isNaN(cTime)) {
        const diffDays = (refTime - cTime) / (1000 * 60 * 60 * 24);
        if (diffDays > cutoffDays) return false;
      }
      if (globalSearch.trim()) {
        const q = globalSearch.toLowerCase();
        const hay = `${c.id} ${c.title} ${c.description} ${c.location} ${c.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, departmentFilter, dateRange, globalSearch]);

  const alerts = useMemo(
    () => generateSmartAlerts(complaints, dismissedAlerts),
    [complaints, dismissedAlerts]
  );

  const handleDismissAlert = (id: string) => {
    setDismissedAlerts((prev) => [...prev, id]);
    showToast('Alert dismissed.', 'info');
  };

  const handleAddComplaint = (c: Complaint) => {
    setComplaints((prev) => [c, ...prev]);
  };

  const handleUpdateComplaint = (updated: Complaint) => {
    setComplaints((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleDeleteComplaint = (id: string) => {
    setComplaints((prev) => prev.filter((c) => c.id !== id));
  };

  const handleImportBatch = (batch: Complaint[]) => {
    setComplaints((prev) => [...batch, ...prev]);
  };

  const handleCreateAction = (action: PreventiveAction) => {
    setActions((prev) => [action, ...prev]);
  };

  const handleUpdateAction = (updated: PreventiveAction) => {
    setActions((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleDeleteAction = (id: string) => {
    setActions((prev) => prev.filter((a) => a.id !== id));
  };

  const handleCommitSimulation = (newComplaints: Complaint[], newAction: PreventiveAction) => {
    setComplaints((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const fresh = newComplaints.filter((n) => !existingIds.has(n.id));
      return [...fresh, ...prev];
    });
    setActions((prev) => {
      if (prev.some((a) => a.id === newAction.id)) return prev;
      return [newAction, ...prev];
    });
    showToast('Live simulation records & Ward 7 preventive action applied to workspace.', 'success');
  };

  const handleResetDemo = () => {
    const fresh = resetDemoWorkspace();
    setComplaints(fresh.complaints);
    setActions(fresh.actions);
    setDismissedAlerts([]);
    setCopilotHistory([]);
    setDepartmentFilter('All Departments');
    setDateRange('6m');
    setGlobalSearch('');
    setProfileOpen(false);
    showToast('Workspace reset to baseline demo dataset.', 'info');
  };

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const openClusterInLab = (clusterId: string) => {
    setLabClusterId(clusterId);
    setActiveSection('root-cause-lab');
  };

  const inspectDepartment = (dept: Department) => {
    setSelectedDeptDrawer(dept);
    setActiveSection('departments');
  };

  const dateRangeLabel =
    dateRange === '30d' ? 'Last 30 Days' : dateRange === '90d' ? 'Last 90 Days' : 'Past 6 Months';

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-[#111827] border-r border-slate-800/90 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 space-y-6 overflow-y-auto">
          {/* Brand */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center shrink-0">
                <GitBranch className="w-4 h-4 text-[#10B981]" />
              </div>
              <span className="text-base font-bold font-display tracking-tight text-[#F8FAFC] whitespace-nowrap">
                RootWise AI
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#172033] text-[#F8FAFC] border border-slate-700/80'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-slate-800/40'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#10B981]' : 'text-[#94A3B8]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Simulation CTA inside Sidebar */}
          <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-3.5 space-y-2.5">
            <p className="text-xs font-medium text-[#F8FAFC]">Interactive Live Demo</p>
            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              Watch complaints stream in, cluster automatically, and generate a prevention plan.
            </p>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSimulationOpen(true);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold text-xs transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Run Live Simulation
            </button>
          </div>
        </div>

        {/* Sidebar Footer: Privacy & Reset */}
        <div className="p-4 border-t border-slate-800/80 space-y-2.5 text-[11px] text-[#94A3B8]">
          <p className="leading-relaxed">
            Responsible AI: Findings are hypotheses requiring human verification. Demo data persists locally.
          </p>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Dataset
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-800/90 px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg bg-[#172033] border border-slate-800 text-[#F8FAFC] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative max-w-xs w-full hidden sm:block">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    setActiveSection('explorer');
                  }
                }}
                placeholder="Search complaints, wards, IDs..."
                className="w-full rounded-lg bg-[#111827] border border-slate-800 pl-9 pr-3 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
          </div>

          {/* Right Controls: Date Range, Dept Filter, Alerts, Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            <select
              value={dateRange}
              aria-label="Date range filter"
              onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
              className="hidden md:block rounded-lg bg-[#111827] border border-slate-800 px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8] cursor-pointer"
            >
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="6m">Past 6 Months</option>
            </select>

            <select
              value={departmentFilter}
              aria-label="Department filter"
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="hidden sm:block rounded-lg bg-[#111827] border border-slate-800 px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8] cursor-pointer max-w-[170px]"
            >
              <option value="All Departments">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label="Smart alerts"
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-800 text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#94A3B8]" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded bg-[#EF4444] text-[10px] font-mono font-semibold text-white tabular-nums">
                    {alerts.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#111827] border border-slate-700 shadow-2xl p-4 space-y-3 z-50">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Smart Recurrence Alerts ({alerts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setAlertsOpen(false)}
                      className="text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="text-xs text-[#94A3B8] py-4 text-center">
                      All emerging pattern alerts reviewed.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {alerts.map((al) => (
                        <div
                          key={al.id}
                          className="rounded-lg bg-[#172033] border border-slate-800 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#F59E0B]">{al.severity}</span>
                            <button
                              type="button"
                              onClick={() => handleDismissAlert(al.id)}
                              className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </div>
                          <p className="font-medium text-[#F8FAFC]">{al.title}</p>
                          <p className="text-[#94A3B8]">{al.patternDetected}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setAlertsOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-800 transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-md overflow-hidden bg-slate-800 shrink-0">
                  <img
                    src="/src/assets/images/avatar_admin_director_1795970309611.jpg"
                    alt="Operations Director profile"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                <span className="hidden md:block text-xs font-medium text-[#F8FAFC] whitespace-nowrap">
                  Operations Lead
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#111827] border border-slate-700 shadow-2xl p-4 space-y-3 z-50 text-xs">
                  <div className="border-b border-slate-800 pb-2.5">
                    <div className="font-semibold text-[#F8FAFC]">Civic Governance Admin</div>
                    <div className="text-[#94A3B8] mt-0.5">Demo Workspace · Local Persistence</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setReportOpen(true);
                    }}
                    className="w-full text-left py-1.5 text-[#F8FAFC] hover:text-[#38BDF8] cursor-pointer"
                  >
                    Generate Intelligence Report
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="w-full text-left py-1.5 text-[#F59E0B] hover:underline cursor-pointer"
                  >
                    Reset Demo Data to Defaults
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewView
              complaints={complaints}
              filteredComplaints={filteredComplaints}
              actions={actions}
              alerts={alerts}
              departmentFilter={departmentFilter}
              dateRange={dateRange}
              onDismissAlert={handleDismissAlert}
              onNavigate={handleNavigate}
              onInspectDepartment={inspectDepartment}
              onOpenSimulation={() => setSimulationOpen(true)}
              onOpenReport={() => setReportOpen(true)}
            />
          )}

          {activeSection === 'intelligence' && (
            <ComplaintIntelligenceView
              complaints={complaints}
              prefilledComplaint={inspectComplaint}
              onAddComplaint={handleAddComplaint}
              onImportBatch={handleImportBatch}
              onCreateAction={handleCreateAction}
              onOpenClusterInLab={openClusterInLab}
              onToast={showToast}
            />
          )}

          {activeSection === 'root-cause-lab' && (
            <RootCauseLabView
              complaints={complaints}
              selectedClusterId={labClusterId}
              onSelectClusterId={setLabClusterId}
              onCreateAction={handleCreateAction}
              onToast={showToast}
            />
          )}

          {activeSection === 'prevention-engine' && (
            <PreventionEngineView
              complaints={complaints}
              actions={actions}
              onCreateAction={handleCreateAction}
              onUpdateAction={handleUpdateAction}
              onDeleteAction={handleDeleteAction}
              onToast={showToast}
            />
          )}

          {activeSection === 'departments' && (
            <DepartmentInsightsView
              complaints={complaints}
              actions={actions}
              selectedDepartment={selectedDeptDrawer}
              onSelectDepartment={setSelectedDeptDrawer}
              onOpenClusterInLab={openClusterInLab}
            />
          )}

          {activeSection === 'explorer' && (
            <ComplaintExplorerView
              complaints={complaints}
              globalSearch={globalSearch}
              onAddComplaint={handleAddComplaint}
              onUpdateComplaint={handleUpdateComplaint}
              onDeleteComplaint={handleDeleteComplaint}
              onAnalyzeInIntelligence={(c) => {
                setInspectComplaint(c);
                setActiveSection('intelligence');
              }}
              onToast={showToast}
            />
          )}

          {activeSection === 'copilot' && (
            <CopilotView
              complaints={complaints}
              actions={actions}
              messages={copilotHistory}
              onUpdateMessages={setCopilotHistory}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Quick Floating Copilot Launcher when not on Copilot tab */}
      {activeSection !== 'copilot' && (
        <button
          type="button"
          onClick={() => handleNavigate('copilot')}
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#172033] hover:bg-slate-800 border border-[#38BDF8]/40 text-xs font-semibold text-[#F8FAFC] shadow-lg transition-transform hover:scale-105 cursor-pointer"
        >
          <Bot className="w-4 h-4 text-[#10B981]" />
          Ask RootWise Copilot
        </button>
      )}

      {/* Live Intelligence Simulation Modal */}
      <SimulationModal
        open={simulationOpen}
        onClose={() => setSimulationOpen(false)}
        onCommitSimulation={handleCommitSimulation}
      />

      {/* Intelligence Report Modal */}
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        complaints={filteredComplaints}
        actions={actions}
        departmentScope={departmentFilter}
        dateRangeLabel={dateRangeLabel}
        onToast={showToast}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-5 left-5 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#172033] border border-slate-700 shadow-xl text-xs text-[#F8FAFC]"
          >
            {t.tone === 'warning' ? (
              <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
