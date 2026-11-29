import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  GitMerge,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  DEPARTMENTS,
  SAMPLE_CSV_BATCH,
} from '../data/seedData';
import {
  Complaint,
  Department,
  PreventiveAction,
  RelatedComplaintMatch,
  RepeatCluster,
  Severity,
  StructuredComplaintAnalysis,
} from '../types/rootwise';
import {
  analyzeComplaintWithFallback,
  detectRepeatClusters,
  maskPII,
} from '../utils/intelligenceEngine';

interface ComplaintIntelligenceViewProps {
  complaints: Complaint[];
  prefilledComplaint?: Complaint | null;
  onAddComplaint: (c: Complaint) => void;
  onImportBatch: (items: Complaint[]) => void;
  onCreateAction: (action: PreventiveAction) => void;
  onOpenClusterInLab: (clusterId: string) => void;
  onToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const EXAMPLE_PROMPTS: {
  title: string;
  description: string;
  department: Department;
  category: string;
  location: string;
  severity: Severity;
}[] = [
  {
    title: 'Streetlight near the school has stopped working again.',
    description: 'Crosswalk poles outside North School failed again 10 days after bulb replacement.',
    department: 'Electrical Maintenance',
    category: 'Street Lighting',
    location: 'Sector 4 · North School Rd',
    severity: 'High',
  },
  {
    title: 'Water supply has been interrupted for the third time this month.',
    description: 'Zero tap pressure between 6:30 AM and 9:45 AM in Block C with no outage advisory.',
    department: 'Water Supply',
    category: 'Water Outage & Pressure',
    location: 'Sector 4 · North Zone',
    severity: 'Critical',
  },
  {
    title: 'Scholarship application is still pending despite submitting documents.',
    description: 'All verified academic transcripts were uploaded six weeks ago yet portal remains stalled.',
    department: 'Education',
    category: 'Scholarship & Aid Processing',
    location: 'North Campus · Admin Block',
    severity: 'High',
  },
  {
    title: 'Road pothole repaired last month has appeared again.',
    description: 'Temporary asphalt patch disintegrated at bus turning lane after light evening rain.',
    department: 'Roads & Infrastructure',
    category: 'Road Surface & Potholes',
    location: 'East Avenue · Junction 3',
    severity: 'Critical',
  },
  {
    title: 'Waste collection in our area is repeatedly skipped.',
    description: 'Sanitation collection vehicle missed Pine Street and East Corridor twice this week.',
    department: 'Waste Management',
    category: 'Waste Collection',
    location: 'Ward 7 · East Corridor',
    severity: 'High',
  },
  {
    title: 'Hospital registration queue is excessively long every morning.',
    description: 'Patients wait over 80 minutes between 8 AM and 10 AM due to single-desk intake.',
    department: 'Healthcare',
    category: 'Hospital Queue & Triage',
    location: 'General Hospital · OPD Wing',
    severity: 'High',
  },
];

export function ComplaintIntelligenceView({
  complaints,
  prefilledComplaint,
  onAddComplaint,
  onImportBatch,
  onCreateAction,
  onOpenClusterInLab,
  onToast,
}: ComplaintIntelligenceViewProps) {
  const [activeTab, setActiveTab] = useState<'intake' | 'clusters'>('intake');
  const [title, setTitle] = useState(EXAMPLE_PROMPTS[0].title);
  const [description, setDescription] = useState(EXAMPLE_PROMPTS[0].description);
  const [department, setDepartment] = useState<Department>(EXAMPLE_PROMPTS[0].department);
  const [category, setCategory] = useState(EXAMPLE_PROMPTS[0].category);
  const [location, setLocation] = useState(EXAMPLE_PROMPTS[0].location);
  const [severity, setSeverity] = useState<Severity>(EXAMPLE_PROMPTS[0].severity);
  const [date, setDate] = useState('2026-11-29');

  useEffect(() => {
    if (!prefilledComplaint) return;
    setActiveTab('intake');
    setTitle(prefilledComplaint.title);
    setDescription(prefilledComplaint.description);
    setDepartment(prefilledComplaint.department);
    setCategory(prefilledComplaint.category);
    setLocation(prefilledComplaint.location);
    setSeverity(prefilledComplaint.severity);
    setDate(prefilledComplaint.date);
  }, [prefilledComplaint]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<StructuredComplaintAnalysis | null>(null);
  const [relatedMatches, setRelatedMatches] = useState<RelatedComplaintMatch[]>([]);
  const [submittedRecord, setSubmittedRecord] = useState<Complaint | null>(null);

  const clusters: RepeatCluster[] = detectRepeatClusters(complaints);

  const handleApplyExample = (ex: (typeof EXAMPLE_PROMPTS)[number]) => {
    setTitle(ex.title);
    setDescription(ex.description);
    setDepartment(ex.department);
    setCategory(ex.category);
    setLocation(ex.location);
    setSeverity(ex.severity);
  };

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onToast('Please enter both a complaint title and description.', 'warning');
      return;
    }

    setIsAnalyzing(true);
    const { analysis: result, related } = await analyzeComplaintWithFallback(
      {
        title: title.trim(),
        description: description.trim(),
        department,
        category,
        location: location.trim() || 'Central Ward',
        severity,
        date,
      },
      complaints
    );

    setAnalysis(result);
    setRelatedMatches(related);

    const newRecord: Complaint = {
      id: `CMP-${1042 + complaints.length}`,
      title: maskPII(title.trim()),
      description: maskPII(description.trim()),
      department,
      category,
      location: location.trim() || 'Central Ward',
      date,
      status: 'Investigating',
      repeatIndicator:
        result.repeat_risk >= 75
          ? 'Recurring System Issue'
          : result.repeat_risk >= 55
            ? 'High Recurrence'
            : related.length > 0
              ? 'Potential Repeat'
              : 'First-Time',
      severity: result.severity || severity,
      clusterId: related[0]?.complaint.clusterId,
    };

    setSubmittedRecord(newRecord);
    setIsAnalyzing(false);

    if (result.source === 'local-fallback') {
      onToast('Gemini API unavailable — Local Rule-Based Analysis applied.', 'info');
    } else {
      onToast('AI root-cause & recurrence analysis completed.', 'success');
    }
  };

  const handleSaveToDatabase = () => {
    if (!submittedRecord) return;
    const alreadyExists = complaints.some((c) => c.id === submittedRecord.id);
    if (alreadyExists) {
      onToast('This complaint is already saved in the workspace.', 'info');
      return;
    }
    onAddComplaint(submittedRecord);
    onToast(`Saved ${submittedRecord.id} to Complaint Explorer.`, 'success');
  };

  const handlePromoteToPrevention = () => {
    if (!analysis || analysis.recommended_preventive_actions.length === 0) return;
    const rec = analysis.recommended_preventive_actions[0];
    const hyp = analysis.root_cause_hypotheses[0];

    const newAction: PreventiveAction = {
      id: `PRV-${Math.floor(300 + Math.random() * 600)}`,
      title: rec.action.slice(0, 72),
      rootCause: hyp?.cause ?? analysis.pattern,
      preventiveAction: rec.action,
      department: DEPARTMENTS.includes(rec.department as Department)
        ? (rec.department as Department)
        : department,
      ownerRole: `${department} Operations Lead`,
      priority: (['Low', 'Medium', 'High', 'Critical'].includes(rec.priority)
        ? rec.priority
        : 'High') as PreventiveAction['priority'],
      estimatedTime: rec.timeframe || '3 weeks',
      requiredResources: 'Audit checklist & supervisor review',
      monitoringMetric: rec.monitoring_metric || `30-day repeat ${category.toLowerCase()} rate`,
      successCriteria: rec.success_criteria || 'Reduce recurring cluster complaints by 50% in 60 days.',
      followUpDate: '2026-12-28',
      status: 'Pending',
      createdAt: date,
      aiGenerated: true,
    };

    onCreateAction(newAction);
    onToast('Preventive action added to Prevention Engine.', 'success');
  };

  const handleImportSampleCsv = () => {
    const lines = SAMPLE_CSV_BATCH.trim().split('\n').slice(1);
    const imported: Complaint[] = lines.map((line, idx) => {
      const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || [];
      const clean = (s: string | undefined) => (s ?? '').replace(/^"|"$/g, '').trim();
      const dept = (DEPARTMENTS.includes(clean(matches[2]) as Department)
        ? clean(matches[2])
        : 'Public Administration') as Department;

      return {
        id: `CMP-${1100 + complaints.length + idx}`,
        title: clean(matches[0]) || 'Imported Civic Complaint',
        description: clean(matches[1]) || 'Imported via simulated CSV batch.',
        department: dept,
        category: clean(matches[3]) || 'Permit & Civic Records',
        location: clean(matches[4]) || 'Central Ward',
        severity: (['Low', 'Medium', 'High', 'Critical'].includes(clean(matches[5]))
          ? clean(matches[5])
          : 'Medium') as Severity,
        date: clean(matches[6]) || '2026-11-28',
        status: 'Open',
        repeatIndicator: 'High Recurrence',
      };
    });

    onImportBatch(imported);
    onToast(`Imported ${imported.length} sample CSV complaints and updated cluster recurrence.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-View Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">
            Complaint Intelligence & Repeat Detection
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Analyze incoming grievances side-by-side and cluster semantically similar issues without false duplicate labels.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 shrink-0 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('intake')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'intake'
                ? 'bg-[#172033] text-[#F8FAFC] border border-slate-700'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Smart Intake & AI Analysis
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('clusters')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'clusters'
                ? 'bg-[#172033] text-[#F8FAFC] border border-slate-700'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Repeat Detection Engine ({clusters.length})
          </button>
        </div>
      </div>

      {activeTab === 'intake' ? (
        <div className="space-y-6">
          {/* Quick Example Pills & CSV Import Bar */}
          <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#94A3B8] mr-1">Load sample case:</span>
              {EXAMPLE_PROMPTS.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleApplyExample(ex)}
                  className="px-2.5 py-1 rounded-md bg-[#0B1120] hover:bg-slate-800 border border-slate-800 text-xs text-[#F8FAFC] transition-colors cursor-pointer"
                >
                  {ex.category.split(' ')[0]} · {ex.location.split('·')[0].trim()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleImportSampleCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1120] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-[#38BDF8] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import Sample CSV Batch (4)
            </button>
          </div>

          {/* Side-by-side Input / Original vs AI Analysis */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left: Complaint Input Form */}
            <form
              onSubmit={handleAnalyze}
              className="xl:col-span-5 rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Grievance Intake Record
                </h2>
                <span className="text-[11px] font-mono text-[#10B981]">
                  Auto PII Masking Active
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Complaint Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Concise summary of the grievance"
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe observed issue, frequency, and impact..."
                    className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as Department)}
                      className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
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
                      className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
                    >
                      {COMPLAINT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label className="block text-xs text-[#94A3B8] mb-1">Location</label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">Severity</label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as Severity)}
                      className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">Complaint Date</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-[#F8FAFC] font-mono focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-[#0B1120] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {isAnalyzing ? 'Analyzing Patterns...' : 'Analyze Complaint with AI'}
                </button>
                {submittedRecord && (
                  <button
                    type="button"
                    onClick={handleSaveToDatabase}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#0B1120] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Save to Explorer
                  </button>
                )}
              </div>
            </form>

            {/* Right: Side-by-Side Structured AI Analysis Panel */}
            <div className="xl:col-span-7 rounded-xl bg-[#172033] border border-slate-800/90 p-5 space-y-5 min-h-[420px]">
              {isAnalyzing ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-5 w-48 bg-slate-800 rounded" />
                  <div className="h-16 w-full bg-slate-800/70 rounded-lg" />
                  <div className="grid grid-cols-3 gap-3">
                    <div className="h-16 bg-slate-800/70 rounded-lg" />
                    <div className="h-16 bg-slate-800/70 rounded-lg" />
                    <div className="h-16 bg-slate-800/70 rounded-lg" />
                  </div>
                  <div className="h-32 bg-slate-800/70 rounded-lg" />
                </div>
              ) : !analysis ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 px-4 space-y-3">
                  <Cpu className="w-10 h-10 text-[#38BDF8]" />
                  <h3 className="text-base font-semibold text-[#F8FAFC]">
                    Ready for Root-Cause & Recurrence Intelligence
                  </h3>
                  <p className="text-sm text-[#94A3B8] max-w-md">
                    Submit or select a sample complaint on the left to evaluate repeat probability, surface matching historical records, and generate verifiable root-cause hypotheses.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                        <span className="font-mono text-[#38BDF8]">
                          {analysis.source === 'gemini-ai' ? 'Gemini AI Structured Analysis' : 'Local Rule-Based Fallback'}
                        </span>
                        <span>·</span>
                        <span>{analysis.category}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#F8FAFC] mt-1">
                        {analysis.summary}
                      </h3>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <div className="text-[11px] text-[#94A3B8]">Priority</div>
                        <div className="text-sm font-semibold text-[#F59E0B]">{analysis.severity}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-[#94A3B8]">Repeat Risk</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-[#EF4444]">
                          {analysis.repeat_risk}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {analysis.source === 'local-fallback' && (
                    <div className="rounded-lg bg-[#0B1120] border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                      <span>
                        Gemini API is unavailable ({analysis.fallbackReason || 'key not configured'}). Showing structured local rule-based analysis using workspace records.
                      </span>
                    </div>
                  )}

                  {/* Pattern & Suggested Investigation */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold text-[#38BDF8]">Detected Pattern (Observed)</h4>
                      <p className="text-xs text-[#F8FAFC] leading-relaxed">{analysis.pattern}</p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold text-[#10B981]">Suggested Investigation</h4>
                      <p className="text-xs text-[#F8FAFC] leading-relaxed">{analysis.suggested_investigation}</p>
                    </div>
                  </div>

                  {/* Possible Related Complaints */}
                  <div className="space-y-2 border-t border-slate-800 pt-4">
                    <h4 className="text-xs font-semibold text-[#F8FAFC]">
                      Possible Related Historical Complaints ({relatedMatches.length})
                    </h4>
                    {relatedMatches.length === 0 ? (
                      <p className="text-xs text-[#94A3B8]">
                        No historical matches exceeded the similarity threshold.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-800/70">
                        {relatedMatches.slice(0, 4).map((m) => (
                          <div key={m.complaint.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <span className="font-mono text-[#38BDF8] mr-2">{m.complaint.id}</span>
                              <span className="text-[#F8FAFC]">{m.complaint.title}</span>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5">
                                {m.complaint.location} · {m.complaint.date} · {m.reasons.join(' / ')}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums text-[#F59E0B] shrink-0">
                              {m.similarityScore}% match
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Root Cause Hypotheses */}
                  <div className="space-y-2.5 border-t border-slate-800 pt-4">
                    <h4 className="text-xs font-semibold text-[#F8FAFC]">
                      Root Cause Hypotheses (Requires Human Verification)
                    </h4>
                    {analysis.root_cause_hypotheses.map((h, i) => (
                      <div key={i} className="rounded-lg bg-[#0B1120] border border-slate-800 p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-[#F8FAFC]">{h.cause}</p>
                          <span className="font-mono text-[#38BDF8] shrink-0">Confidence: {h.confidence}</span>
                        </div>
                        <p className="text-[#94A3B8]">
                          <strong className="text-[#F8FAFC] font-medium">Verification Step:</strong> {h.verification_step}
                        </p>
                        {h.missing_evidence.length > 0 && (
                          <p className="text-[#94A3B8]">
                            <strong className="text-[#F59E0B] font-medium">Missing Evidence:</strong> {h.missing_evidence.join('; ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Recommended Preventive Action */}
                  {analysis.recommended_preventive_actions.length > 0 && (
                    <div className="border-t border-slate-800 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <span className="font-semibold text-[#10B981]">Recommended Preventive Action</span>
                        <p className="text-[#F8FAFC]">
                          {analysis.recommended_preventive_actions[0].action}
                        </p>
                        <p className="text-[#94A3B8]">
                          Metric: {analysis.recommended_preventive_actions[0].monitoring_metric}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handlePromoteToPrevention}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B1120] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Send to Prevention Engine
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] text-[#94A3B8] border-t border-slate-800/80 pt-3">
                    Responsible AI Notice: {analysis.limitations.join(' ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Repeat Complaint Detection Engine */
        <div className="space-y-4">
          <div className="rounded-xl bg-[#172033] border border-slate-800/90 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
              <GitMerge className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>
                Clustering combines token/synonym text similarity, shared ward/sector location, category alignment, and temporal proximity. Clusters indicate <strong className="text-[#F8FAFC]">potential shared root causes</strong> — never labeled as confirmed duplicates without review.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {clusters.map((cl) => {
              const badgeStyle =
                cl.badge === 'Recurring System Issue'
                  ? 'text-[#EF4444] border-[#EF4444]/35 bg-[#EF4444]/10'
                  : cl.badge === 'High Recurrence'
                    ? 'text-[#F59E0B] border-[#F59E0B]/35 bg-[#F59E0B]/10'
                    : 'text-[#38BDF8] border-[#38BDF8]/35 bg-[#38BDF8]/10';

              return (
                <div
                  key={cl.id}
                  className="rounded-xl bg-[#172033] border border-slate-800/90 p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded border font-medium ${badgeStyle}`}>
                        {cl.badge}
                      </span>
                      <span className="font-mono tabular-nums text-[#94A3B8]">
                        {cl.averageSimilarity}% similarity · {cl.recurrenceRisk}% risk
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-[#F8FAFC]">{cl.label}</h3>
                    <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-2">
                      <span>{cl.department}</span>
                      <span>·</span>
                      <span>{cl.locations.join(', ')}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{cl.clusterSize} complaints over {cl.timeSpanDays}d</span>
                    </div>

                    <div className="divide-y divide-slate-800/70 pt-2">
                      {cl.complaints.slice(0, 3).map((item) => (
                        <div key={item.id} className="py-2 text-xs flex items-start justify-between gap-2">
                          <span className="text-[#F8FAFC]">
                            <span className="font-mono text-[#38BDF8] mr-1.5">{item.id}</span>
                            {item.title}
                          </span>
                          <span className="font-mono text-[#94A3B8] shrink-0">{item.date}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-[#94A3B8]">
                      Tag: <span className="text-[#F8FAFC]">{cl.rootCauseTag ?? 'Under review'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenClusterInLab(cl.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1120] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-[#10B981] transition-colors cursor-pointer"
                    >
                      Run Root Cause Lab
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
