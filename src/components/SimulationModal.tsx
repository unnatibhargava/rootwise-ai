import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  MapPin,
  Play,
  RotateCcw,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { Complaint, PreventiveAction } from '../types/rootwise';

interface SimulationModalProps {
  open: boolean;
  onClose: () => void;
  onCommitSimulation: (newComplaints: Complaint[], newAction: PreventiveAction) => void;
}

const SIMULATED_INCOMING: Complaint[] = [
  {
    id: 'SIM-901',
    title: 'Ward 7 Oak Lane morning waste pickup skipped again.',
    description: 'Sanitation truck bypassed Oak Lane blocks 2 and 3; bins overflowing since Tuesday.',
    department: 'Waste Management',
    category: 'Waste Collection',
    location: 'Ward 7 · East Corridor',
    date: '2026-11-29',
    status: 'Open',
    repeatIndicator: 'High Recurrence',
    severity: 'High',
    rootCauseTag: 'Process delays',
    clusterId: 'CL-WASTE-W7',
    simulated: true,
  },
  {
    id: 'SIM-902',
    title: 'Overflowing residential bin cluster near Ward 7 Bus Stop.',
    description: 'Second missed collection cycle this week along East Corridor feeder street.',
    department: 'Waste Management',
    category: 'Waste Collection',
    location: 'Ward 7 · East Corridor',
    date: '2026-11-29',
    status: 'Open',
    repeatIndicator: 'Recurring System Issue',
    severity: 'Critical',
    rootCauseTag: 'Process delays',
    clusterId: 'CL-WASTE-W7',
    simulated: true,
  },
  {
    id: 'SIM-903',
    title: 'Garbage collection missed on Pine & Cedar junction in Ward 7.',
    description: 'Residents report third skipped truck pass in 12 days despite closed prior ticket.',
    department: 'Waste Management',
    category: 'Waste Collection',
    location: 'Ward 7 · East Corridor',
    date: '2026-11-29',
    status: 'Reopened',
    repeatIndicator: 'Recurring System Issue',
    severity: 'High',
    rootCauseTag: 'Process delays',
    clusterId: 'CL-WASTE-W7',
    simulated: true,
  },
];

const SIMULATED_ACTION: PreventiveAction = {
  id: 'PRV-SIM-77',
  title: 'Ward 7 Route Scheduling, Missed-Stop Alerts & Contractor Verification',
  rootCause: 'Unverified sanitation truck route skips and lack of automated missed-collection dispatch along Ward 7 East Corridor.',
  preventiveAction: 'Investigate route scheduling, enforce GPS checkpoint verification, and deploy automated same-day missed-service backup alerts.',
  department: 'Waste Management',
  ownerRole: 'Sanitation Fleet & Contractor Compliance Lead',
  priority: 'Critical',
  estimatedTime: '2 weeks',
  requiredResources: 'Route GPS checkpoints + contractor SLA alert hook',
  monitoringMetric: 'Verified stop completion % & 14-day repeat complaints in Ward 7',
  successCriteria: 'Hypothetical target: reduce Ward 7 repeat waste complaints by ~65% over 60 days.',
  followUpDate: '2026-12-18',
  status: 'In Progress',
  createdAt: '2026-11-29',
  aiGenerated: true,
  linkedClusterId: 'CL-WASTE-W7',
};

const STEPS = [
  '1. Streaming Incoming Citizen Complaints',
  '2. Detecting Semantic & Location Convergence',
  '3. Triggering Smart Recurrence Alert',
  '4. Synthesizing Root-Cause Hypothesis',
  '5. Proposing Preventive System Fix & Projection',
];

export function SimulationModal({
  open,
  onClose,
  onCommitSimulation,
}: SimulationModalProps) {
  const [step, setStep] = useState(0);
  const [committed, setCommitted] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep(0);
      setCommitted(false);
      return;
    }

    const timers: number[] = [];
    for (let s = 1; s <= 5; s++) {
      const t = window.setTimeout(() => {
        setStep(s);
      }, s * 950);
      timers.push(t);
    }

    return () => timers.forEach(clearTimeout);
  }, [open]);

  if (!open) return null;

  const handleApplyToDashboard = () => {
    if (!committed) {
      onCommitSimulation(SIMULATED_INCOMING, SIMULATED_ACTION);
      setCommitted(true);
    }
    onClose();
  };

  const handleReplay = () => {
    setStep(0);
    for (let s = 1; s <= 5; s++) {
      window.setTimeout(() => setStep(s), s * 850);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-xl bg-[#111827] border border-slate-700 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-[#0B1120]">
          <div>
            <div className="text-xs font-mono text-[#10B981]">
              Live Intelligence Simulation · Simulated Scenario (Demo)
            </div>
            <h2 className="text-lg font-bold text-[#F8FAFC]">
              Real-Time Recurrence Detection to Preventive Action
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Progress Steps */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {STEPS.map((label, idx) => {
              const active = step >= idx + 1;
              return (
                <div
                  key={label}
                  className={`rounded-lg border px-3 py-2 text-[11px] font-medium transition-all duration-300 ${
                    active
                      ? 'bg-[#172033] border-[#10B981]/60 text-[#F8FAFC]'
                      : 'bg-[#0B1120] border-slate-800 text-slate-500'
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>

          {/* Step 1 & 2: Incoming Complaints + Cluster Highlight */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl bg-[#172033] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F8FAFC] flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#38BDF8]" />
                  Simulated Incoming Grievance Stream
                </span>
                <span className="font-mono text-[#38BDF8] tabular-nums">
                  {step >= 1 ? `${Math.min(3, step)} / 3 received` : 'Waiting...'}
                </span>
              </div>

              <div className="space-y-2">
                {SIMULATED_INCOMING.map((item, idx) => {
                  const visible = step >= 1;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg bg-[#0B1120] border border-slate-800 p-3 text-xs transition-all duration-500 ${
                        visible ? 'opacity-100 translate-y-0' : 'opacity-20 translate-y-1'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          <span className="font-mono text-[#38BDF8] mr-1.5">{item.id}</span>
                          {item.title}
                        </span>
                        <span className="font-mono text-[#F59E0B] shrink-0">{item.severity}</span>
                      </div>
                      <p className="text-[#94A3B8] mt-1">{item.description}</p>
                      {step >= 2 && (
                        <div className="mt-1.5 text-[11px] font-mono text-[#10B981]">
                          Matched Cluster CL-WASTE-W7 · {84 + idx * 3}% similarity · Ward 7
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 3 & 4: Location Alert + Root Cause */}
            <div className="lg:col-span-5 space-y-4">
              <div
                className={`rounded-xl border p-4 space-y-2 transition-all duration-300 ${
                  step >= 3
                    ? 'bg-[#EF4444]/10 border-[#EF4444]/40 opacity-100'
                    : 'bg-[#172033] border-slate-800 opacity-40'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[#EF4444]">
                  <AlertTriangle className="w-4 h-4" />
                  Recurrence Alert Triggered
                </div>
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  3 new waste collection skips converged in Ward 7 · East Corridor
                </p>
                <p className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Affected: Waste Management · Ward 7 East Corridor
                </p>
              </div>

              <div
                className={`rounded-xl border p-4 space-y-2 transition-all duration-300 ${
                  step >= 4
                    ? 'bg-[#172033] border-[#38BDF8]/50 opacity-100'
                    : 'bg-[#172033] border-slate-800 opacity-40'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                  <GitBranch className="w-4 h-4" />
                  Root-Cause Synthesis (Hypothesis)
                </div>
                <p className="text-xs text-[#F8FAFC] leading-relaxed">
                  Multiple reports along the same feeder corridor over consecutive days point to <strong>route scheduling gaps and unverified contractor stop completions</strong>, rather than isolated driver errors.
                </p>
              </div>
            </div>
          </div>

          {/* Step 5: Proposed Preventive Action + Before vs After Hypothetical Simulation */}
          <div
            className={`rounded-xl border p-5 space-y-4 transition-all duration-500 ${
              step >= 5
                ? 'bg-[#172033] border-[#10B981]/50 opacity-100'
                : 'bg-[#172033] border-slate-800 opacity-30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#10B981]">
                <ShieldCheck className="w-4 h-4" />
                Proposed Preventive Action & Hypothetical Outcome Projection
              </div>
              <span className="text-[11px] font-mono text-[#F59E0B]">
                Simulated Hypothetical Estimate — Not Actual Outcomes
              </span>
            </div>

            <p className="text-sm text-[#F8FAFC] bg-[#0B1120] border border-slate-800 rounded-lg p-3.5">
              “Investigate route scheduling, missed collection tracking and contractor accountability.”
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg bg-[#0B1120] border border-[#EF4444]/30 p-4 space-y-2">
                <div className="font-semibold text-[#EF4444]">Before Prevention (Observed Baseline)</div>
                <ul className="space-y-1.5 text-[#94A3B8]">
                  <li>• High recurrence in Ward 7 East Corridor</li>
                  <li>• Multiple repeated missed-pickup complaints across 14 days</li>
                  <li>• Reactive one-off truck dispatches after resident escalation</li>
                </ul>
              </div>

              <div className="rounded-lg bg-[#0B1120] border border-[#10B981]/35 p-4 space-y-2">
                <div className="font-semibold text-[#10B981]">After Hypothetical Prevention (Projected)</div>
                <ul className="space-y-1.5 text-[#F8FAFC]">
                  <li>• Scheduled collection monitoring with checkpoint verification</li>
                  <li>• Automated missed-service alerts triggering same-day backup sweep</li>
                  <li>• Hypothetical projection: ~65% drop in repeat complaints over 60 days</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-[#0B1120] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#94A3B8]">
            Applying this simulation adds 3 sample Ward 7 complaints & 1 tracked preventive action to your live workspace.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={step < 3}
              onClick={handleApplyToDashboard}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-[#0B1120] font-semibold text-xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Apply Simulation to Live Dashboard
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
