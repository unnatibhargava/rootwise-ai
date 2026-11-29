import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  CheckCircle2,
  GitBranch,
  HelpCircle,
  Microscope,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Complaint,
  PreventiveAction,
  RepeatCluster,
  RootCauseLabReport,
} from '../types/rootwise';
import {
  detectRepeatClusters,
  runRootCauseLabWithFallback,
} from '../utils/intelligenceEngine';

interface RootCauseLabViewProps {
  complaints: Complaint[];
  selectedClusterId: string | null;
  onSelectClusterId: (id: string) => void;
  onCreateAction: (action: PreventiveAction) => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function RootCauseLabView({
  complaints,
  selectedClusterId,
  onSelectClusterId,
  onCreateAction,
  onToast,
}: RootCauseLabViewProps) {
  const clusters: RepeatCluster[] = detectRepeatClusters(complaints);
  const activeCluster =
    clusters.find((c) => c.id === selectedClusterId) ?? clusters[0] ?? null;

  const [report, setReport] = useState<RootCauseLabReport | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [methodTab, setMethodTab] = useState<'tree' | 'whys' | 'fishbone' | 'evidence'>('tree');

  const handleRunAnalysis = async (clusterToAnalyze: RepeatCluster | null = activeCluster) => {
    if (!clusterToAnalyze) return;
    setIsRunning(true);
    const result = await runRootCauseLabWithFallback(clusterToAnalyze);
    setReport(result);
    setIsRunning(false);

    if (result.source === 'local-fallback') {
      onToast('Gemini API unavailable — Local 5-Whys & Ishikawa analysis generated.', 'info');
    } else {
      onToast('AI Root Cause Lab report generated.', 'success');
    }
  };

  useEffect(() => {
    if (activeCluster && (!report || report.clusterId !== activeCluster.id)) {
      handleRunAnalysis(activeCluster);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCluster?.id]);

  const handleSendSolutionToPrevention = () => {
    if (!report || !activeCluster) return;
    const newAction: PreventiveAction = {
      id: `PRV-${Math.floor(300 + Math.random() * 600)}`,
      title: `System Fix: ${activeCluster.label}`,
      rootCause: report.possibleRootCause,
      preventiveAction: report.causeTree.preventiveSolution,
      department: activeCluster.department,
      ownerRole: `${activeCluster.department} Operations Lead`,
      priority: activeCluster.recurrenceRisk >= 80 ? 'Critical' : 'High',
      estimatedTime: '3 weeks',
      requiredResources: 'Process audit checklist & field tracking verification',
      monitoringMetric: `30-day repeat ${activeCluster.category.toLowerCase()} rate`,
      successCriteria: `Reduce cluster recurrence in ${activeCluster.locations[0]} by 60% over 90 days.`,
      followUpDate: '2026-12-28',
      status: 'Pending',
      createdAt: '2026-11-29',
      aiGenerated: true,
      linkedClusterId: activeCluster.id,
    };
    onCreateAction(newAction);
    onToast('Preventive solution converted to tracked Prevention Engine action.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">Root Cause Lab</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Discover the hidden system failures behind repeated complaints. All findings are treated as hypotheses until verified.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeCluster?.id ?? ''}
            onChange={(e) => onSelectClusterId(e.target.value)}
            aria-label="Select complaint cluster"
            className="rounded-lg bg-[#172033] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8] max-w-xs"
          >
            {clusters.map((cl) => (
              <option key={cl.id} value={cl.id}>
                {cl.label} ({cl.clusterSize} records)
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isRunning || !activeCluster}
            onClick={() => handleRunAnalysis(activeCluster)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-[#0B1120] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            {isRunning ? 'Running Analysis...' : 'Run Root Cause Analysis'}
          </button>
        </div>
      </div>

      {/* Cluster Quick Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {clusters.map((cl) => (
          <button
            key={cl.id}
            type="button"
            onClick={() => onSelectClusterId(cl.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeCluster?.id === cl.id
                ? 'bg-[#172033] border-[#38BDF8] text-[#F8FAFC]'
                : 'bg-[#111827] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            {cl.department.split(' ')[0]} · {cl.clusterSize} reports · {cl.recurrenceRisk}% risk
          </button>
        ))}
      </div>

      {isRunning ? (
        <div className="rounded-xl bg-[#172033] border border-slate-800 p-8 space-y-4 animate-pulse">
          <div className="h-6 w-64 bg-slate-800 rounded" />
          <div className="h-24 w-full bg-slate-800/70 rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-36 bg-slate-800/70 rounded-lg" />
            <div className="h-36 bg-slate-800/70 rounded-lg" />
            <div className="h-36 bg-slate-800/70 rounded-lg" />
          </div>
        </div>
      ) : !report || !activeCluster ? (
        <div className="rounded-xl bg-[#172033] border border-slate-800 p-12 text-center space-y-2">
          <Microscope className="w-8 h-8 text-[#38BDF8] mx-auto" />
          <p className="text-sm text-[#F8FAFC]">No recurring clusters available for analysis.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Fallback / Verification Banner */}
          {report.source === 'local-fallback' && (
            <div className="rounded-lg bg-[#172033] border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span>
                Gemini API unavailable ({report.fallbackReason || 'key not configured'}) — Displaying Local Rule-Based 5-Whys & Ishikawa analysis.
              </span>
            </div>
          )}

          {/* Method Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
              {[
                { id: 'tree', label: 'Visual Cause Tree' },
                { id: 'whys', label: '5 Whys Chain' },
                { id: 'fishbone', label: 'Ishikawa / Fishbone' },
                { id: 'evidence', label: 'Evidence & Gaps' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMethodTab(tab.id as typeof methodTab)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    methodTab === tab.id
                      ? 'bg-[#172033] text-[#F8FAFC] border border-slate-700'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSendSolutionToPrevention}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#172033] hover:bg-slate-800 border border-[#10B981]/50 text-xs font-medium text-[#10B981] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Convert Solution to Prevention Action
            </button>
          </div>

          {/* 1. Visual Root Cause Tree */}
          {methodTab === 'tree' && (
            <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Systemic Root Cause Tree · {report.clusterTitle}
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Tracing symptom recurrence down to probable system failure and preventive remediation
                  </p>
                </div>
                <span className="text-xs font-mono text-[#38BDF8]">
                  {activeCluster.clusterSize} Evidence Records · {activeCluster.department}
                </span>
              </div>

              <div className="max-w-3xl mx-auto flex flex-col items-center space-y-2 py-2">
                {/* Node 1: Repeated Complaint */}
                <div className="w-full rounded-lg bg-[#0B1120] border border-[#EF4444]/40 p-4 text-center">
                  <div className="text-[11px] font-mono text-[#EF4444]">01. Repeated Complaint Symptom</div>
                  <div className="text-sm font-semibold text-[#F8FAFC] mt-1">
                    {report.causeTree.repeatedComplaint}
                  </div>
                </div>

                <ArrowDown className="w-5 h-5 text-slate-500" />

                {/* Node 2: Observed Pattern */}
                <div className="w-full rounded-lg bg-[#0B1120] border border-[#F59E0B]/40 p-4 text-center">
                  <div className="text-[11px] font-mono text-[#F59E0B]">02. Observed Cluster Pattern</div>
                  <div className="text-sm font-medium text-[#F8FAFC] mt-1">
                    {report.causeTree.observedPattern}
                  </div>
                </div>

                <ArrowDown className="w-5 h-5 text-slate-500" />

                {/* Node 3: Contributing Factors (3-branch parallel) */}
                <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-3">
                  {report.causeTree.contributingFactors.slice(0, 3).map((factor, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-[#0B1120] border border-slate-700 p-3.5 text-center"
                    >
                      <div className="text-[11px] font-mono text-[#38BDF8]">
                        Contributing Factor {idx + 1}
                      </div>
                      <div className="text-xs text-[#F8FAFC] mt-1 leading-relaxed">{factor}</div>
                    </div>
                  ))}
                </div>

                <ArrowDown className="w-5 h-5 text-slate-500" />

                {/* Node 4: Likely System Failure */}
                <div className="w-full rounded-lg bg-[#0B1120] border border-[#38BDF8]/50 p-4 text-center">
                  <div className="text-[11px] font-mono text-[#38BDF8]">
                    04. Likely System Failure (Hypothesis — Needs Verification)
                  </div>
                  <div className="text-sm font-semibold text-[#F8FAFC] mt-1">
                    {report.causeTree.likelySystemFailure}
                  </div>
                </div>

                <ArrowDown className="w-5 h-5 text-[#10B981]" />

                {/* Node 5: Preventive Solution */}
                <div className="w-full rounded-lg bg-[#10B981]/10 border border-[#10B981]/50 p-4 text-center">
                  <div className="text-[11px] font-mono text-[#10B981]">05. Recommended Preventive Solution</div>
                  <div className="text-sm font-semibold text-[#F8FAFC] mt-1">
                    {report.causeTree.preventiveSolution}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. 5 Whys Chain */}
          {methodTab === 'whys' && (
            <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-6 space-y-5">
              <div className="border-b border-slate-800 pb-3">
                <div className="text-xs font-mono text-[#F59E0B]">Symptom Statement</div>
                <p className="text-base font-semibold text-[#F8FAFC] mt-1">{report.symptom}</p>
              </div>

              <div className="space-y-3">
                {report.fiveWhys.map((w) => (
                  <div
                    key={w.step}
                    className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-start gap-3"
                  >
                    <span className="font-mono text-xs font-semibold text-[#38BDF8] shrink-0 w-16">
                      WHY {w.step}
                    </span>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-[#94A3B8]">{w.question}</p>
                      <p className="text-sm text-[#F8FAFC]">{w.finding}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg bg-[#10B981]/10 border border-[#10B981]/40 p-4 space-y-1">
                <div className="text-xs font-mono text-[#10B981]">
                  Possible Systemic Root Cause (Hypothesis)
                </div>
                <p className="text-sm font-semibold text-[#F8FAFC]">{report.possibleRootCause}</p>
              </div>
            </div>
          )}

          {/* 3. Ishikawa / Fishbone Matrix */}
          {methodTab === 'fishbone' && (
            <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">
                    Ishikawa (Fishbone) Factor Breakdown
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Multi-domain contributing causes feeding into: {report.clusterTitle}
                  </p>
                </div>
                <GitBranch className="w-5 h-5 text-[#38BDF8]" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {report.fishbone.map((bone) => (
                  <div
                    key={bone.category}
                    className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 space-y-2.5"
                  >
                    <h3 className="text-xs font-semibold text-[#38BDF8] font-mono">
                      {bone.category}
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[#F8FAFC]">
                      {bone.factors.map((f, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-slate-500 mt-0.5">•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Evidence & Missing Verification */}
          {methodTab === 'evidence' && (
            <div className="space-y-4">
              {report.hypotheses.map((h, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-mono text-[#38BDF8]">
                        Hypothesis {i + 1} · Confidence: {h.confidence} · Evidence Count: {h.evidence.length}
                      </span>
                      <h3 className="text-base font-semibold text-[#F8FAFC] mt-1">{h.cause}</h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 space-y-2">
                      <div className="font-semibold text-[#10B981] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Supporting Complaint Evidence
                      </div>
                      <ul className="space-y-1 text-[#F8FAFC]">
                        {h.evidence.map((ev, idx) => (
                          <li key={idx} className="font-mono text-[11px]">{ev}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 space-y-2">
                      <div className="font-semibold text-[#F59E0B] flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5" />
                        Missing Evidence & Verification Step
                      </div>
                      <ul className="space-y-1 text-[#94A3B8]">
                        {h.missing_evidence.map((m, idx) => (
                          <li key={idx}>• {m}</li>
                        ))}
                      </ul>
                      <p className="text-[#F8FAFC] pt-1 border-t border-slate-800">
                        <strong>Recommended Verification:</strong> {h.verification_step}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              <div className="rounded-xl bg-[#111827] border border-slate-800 p-4 text-xs text-[#94A3B8] space-y-1">
                <div className="font-semibold text-[#F8FAFC]">Responsible AI Limitations</div>
                {report.limitations.map((lim, idx) => (
                  <p key={idx}>• {lim}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
