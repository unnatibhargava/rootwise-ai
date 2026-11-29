import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileBarChart2,
  Printer,
  X,
} from 'lucide-react';
import {
  Complaint,
  IntelligenceReportData,
  PreventiveAction,
} from '../types/rootwise';
import { generateIntelligenceReportWithFallback } from '../utils/intelligenceEngine';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  complaints: Complaint[];
  actions: PreventiveAction[];
  departmentScope: string;
  dateRangeLabel: string;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export function ReportModal({
  open,
  onClose,
  complaints,
  actions,
  departmentScope,
  dateRangeLabel,
  onToast,
}: ReportModalProps) {
  const [report, setReport] = useState<IntelligenceReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    generateIntelligenceReportWithFallback(
      complaints,
      actions,
      departmentScope,
      dateRangeLabel
    ).then((res) => {
      if (!active) return;
      setReport(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [open, complaints, actions, departmentScope, dateRangeLabel]);

  if (!open) return null;

  const formatPlainText = (r: IntelligenceReportData) => {
    return `ROOTWISE AI — GRIEVANCE INTELLIGENCE REPORT
Generated: ${r.generatedAt}
Scope: ${r.departmentScope} | Period: ${r.dateRangeLabel}
Source: ${r.source === 'gemini-ai' ? 'Gemini AI Synthesis' : 'Local Rule-Based Engine'}

1. EXECUTIVE SUMMARY
${r.executiveSummary}

2. TOP RECURRING COMPLAINTS
${r.topRecurringComplaints.map((t) => `- ${t.title} (${t.department}) — ${t.count} records [${t.locations}]`).join('\n')}

3. EMERGING PATTERNS
${r.emergingPatterns.map((p) => `- ${p}`).join('\n')}

4. ROOT CAUSE HYPOTHESES (REQUIRES HUMAN VERIFICATION)
${r.rootCauseHypotheses.map((h) => `- ${h.hypothesis} [Confidence: ${h.confidence}, Evidence: ${h.evidenceCount}] -> Verify: ${h.verificationNeeded}`).join('\n')}

5. DEPARTMENTS AFFECTED
${r.departmentsAffected.map((d) => `- ${d.department}: ${d.total} records (${d.repeatRate} repeat rate)`).join('\n')}

6. RECOMMENDED PREVENTIVE ACTIONS
${r.recommendedPreventiveActions.map((a) => `- ${a.action} (${a.department}, ${a.timeframe}) | Metric: ${a.metric}`).join('\n')}

7. METRICS TO MONITOR
${r.metricsToMonitor.map((m) => `- ${m}`).join('\n')}

8. 30-DAY ACTION PLAN
${r.thirtyDayPlan.map((p) => `- ${p.week}: ${p.focus} — ${p.deliverable}`).join('\n')}

9. RISKS & LIMITATIONS
${r.risksAndLimitations.map((l) => `- ${l}`).join('\n')}`;
  };

  const handleCopy = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(formatPlainText(report));
    setCopied(true);
    onToast('Intelligence report copied to clipboard.', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!report) return;
    const blob = new Blob([formatPlainText(report)], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rootwise-intelligence-report.txt';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Downloaded rootwise-intelligence-report.txt.', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-xl bg-[#111827] border border-slate-700 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-800 bg-[#0B1120] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileBarChart2 className="w-5 h-5 text-[#38BDF8]" />
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC]">
                RootWise AI Intelligence Report
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {departmentScope} · {dateRangeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {report && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172033] hover:bg-slate-800 border border-slate-700 text-xs text-[#F8FAFC] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172033] hover:bg-slate-800 border border-slate-700 text-xs text-[#F8FAFC] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Export .TXT
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold text-xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-sm">
          {loading || !report ? (
            <div className="space-y-4 animate-pulse py-6">
              <div className="h-6 w-64 bg-slate-800 rounded" />
              <div className="h-24 bg-slate-800/70 rounded-lg" />
              <div className="h-40 bg-slate-800/70 rounded-lg" />
            </div>
          ) : (
            <>
              {report.source === 'local-fallback' && (
                <div className="rounded-lg bg-[#172033] border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span>
                    Gemini API unavailable ({report.fallbackReason || 'key not configured'}) — Generated executive report from live workspace records.
                  </span>
                </div>
              )}

              <section className="space-y-2">
                <h3 className="text-xs font-mono text-[#38BDF8]">01. Executive Summary</h3>
                <p className="text-sm text-[#F8FAFC] leading-relaxed bg-[#172033] border border-slate-800 rounded-lg p-4">
                  {report.executiveSummary}
                </p>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg bg-[#172033] border border-slate-800 p-4 space-y-2.5">
                  <h3 className="text-xs font-mono text-[#F59E0B]">02. Top Recurring Complaints</h3>
                  <div className="divide-y divide-slate-800">
                    {report.topRecurringComplaints.map((item, i) => (
                      <div key={i} className="py-2 text-xs">
                        <div className="font-semibold text-[#F8FAFC]">{item.title}</div>
                        <div className="text-[#94A3B8]">
                          {item.department} · {item.count} records · {item.locations}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-[#172033] border border-slate-800 p-4 space-y-2.5">
                  <h3 className="text-xs font-mono text-[#38BDF8]">03. Emerging Patterns</h3>
                  <ul className="space-y-2 text-xs text-[#E2E8F0]">
                    {report.emergingPatterns.map((p, i) => (
                      <li key={i}>• {p}</li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="rounded-lg bg-[#172033] border border-slate-800 p-4 space-y-3">
                <h3 className="text-xs font-mono text-[#10B981]">
                  04. Root Cause Hypotheses (Requires Human Verification)
                </h3>
                <div className="divide-y divide-slate-800">
                  {report.rootCauseHypotheses.map((h, i) => (
                    <div key={i} className="py-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">{h.hypothesis}</span>
                        <span className="font-mono text-[#38BDF8] shrink-0">
                          {h.confidence} ({h.evidenceCount} records)
                        </span>
                      </div>
                      <p className="text-[#94A3B8]">Verification needed: {h.verificationNeeded}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg bg-[#172033] border border-slate-800 p-4 space-y-2.5">
                  <h3 className="text-xs font-mono text-[#38BDF8]">05. Recommended Preventive Actions</h3>
                  <ul className="space-y-2 text-xs text-[#E2E8F0]">
                    {report.recommendedPreventiveActions.map((a, i) => (
                      <li key={i} className="border-b border-slate-800/80 pb-2 last:border-0 last:pb-0">
                        <div className="font-semibold text-[#F8FAFC]">{a.action}</div>
                        <div className="text-[#94A3B8]">
                          {a.department} · {a.timeframe} · Metric: {a.metric}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg bg-[#172033] border border-slate-800 p-4 space-y-2.5">
                  <h3 className="text-xs font-mono text-[#10B981]">06. 30-Day Action Plan</h3>
                  <div className="space-y-2 text-xs">
                    {report.thirtyDayPlan.map((step, i) => (
                      <div key={i} className="border-b border-slate-800/80 pb-2 last:border-0 last:pb-0">
                        <span className="font-mono text-[#38BDF8]">{step.week}: </span>
                        <span className="font-semibold text-[#F8FAFC]">{step.focus}</span>
                        <p className="text-[#94A3B8] mt-0.5">{step.deliverable}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 space-y-1.5">
                  <div className="font-semibold text-[#F8FAFC]">Metrics to Monitor</div>
                  {report.metricsToMonitor.map((m, i) => (
                    <p key={i} className="text-[#94A3B8]">• {m}</p>
                  ))}
                </div>
                <div className="rounded-lg bg-[#0B1120] border border-slate-800 p-4 space-y-1.5">
                  <div className="font-semibold text-[#F59E0B]">Risks & Methodological Limitations</div>
                  {report.risksAndLimitations.map((l, i) => (
                    <p key={i} className="text-[#94A3B8]">• {l}</p>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
