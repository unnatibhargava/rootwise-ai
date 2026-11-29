export type Department =
  | 'Water Supply'
  | 'Electrical Maintenance'
  | 'Roads & Infrastructure'
  | 'Waste Management'
  | 'Education'
  | 'Healthcare'
  | 'Public Administration';

export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus = 'Open' | 'Investigating' | 'Action Planned' | 'Resolved' | 'Reopened';

export type RepeatIndicator =
  | 'First-Time'
  | 'Potential Repeat'
  | 'High Recurrence'
  | 'Recurring System Issue';

export type RootCauseCategory =
  | 'Infrastructure failure'
  | 'Process delays'
  | 'Staff shortages'
  | 'Communication gaps'
  | 'Policy confusion'
  | 'System failure'
  | 'Maintenance negligence';

export type NavSection =
  | 'overview'
  | 'intelligence'
  | 'root-cause-lab'
  | 'prevention-engine'
  | 'departments'
  | 'explorer'
  | 'copilot';

export interface Complaint {
  id: string;
  title: string;
  description: string;
  department: Department;
  category: string;
  location: string;
  date: string; // YYYY-MM-DD
  status: ComplaintStatus;
  repeatIndicator: RepeatIndicator;
  severity: Severity;
  rootCauseTag?: RootCauseCategory;
  clusterId?: string;
  simulated?: boolean;
}

export interface RootCauseHypothesis {
  cause: string;
  evidence: string[];
  confidence: 'Low' | 'Medium' | 'High';
  contributing_factors: string[];
  missing_evidence: string[];
  verification_step: string;
}

export interface RecommendedActionAI {
  action: string;
  department: string;
  priority: 'Low' | 'Medium' | 'High';
  timeframe: string;
  monitoring_metric: string;
  success_criteria: string;
}

export interface StructuredComplaintAnalysis {
  summary: string;
  category: string;
  severity: Severity;
  repeat_risk: number; // 0 to 100
  pattern: string;
  suggested_investigation: string;
  root_cause_hypotheses: RootCauseHypothesis[];
  recommended_preventive_actions: RecommendedActionAI[];
  limitations: string[];
  source: 'gemini-ai' | 'local-fallback';
  fallbackReason?: string;
}

export interface RelatedComplaintMatch {
  complaint: Complaint;
  similarityScore: number; // 0 to 100
  reasons: string[];
}

export interface RepeatCluster {
  id: string;
  label: string;
  department: Department;
  category: string;
  locations: string[];
  complaints: Complaint[];
  clusterSize: number;
  timeSpanDays: number;
  recurrenceRisk: number;
  badge: 'Potential Repeat' | 'High Recurrence' | 'Emerging Pattern' | 'Recurring System Issue';
  averageSimilarity: number;
  rootCauseTag?: RootCauseCategory;
}

export interface RootCauseLabReport {
  clusterId: string;
  clusterTitle: string;
  symptom: string;
  fiveWhys: {
    step: number;
    question: string;
    finding: string;
  }[];
  possibleRootCause: string;
  causeTree: {
    repeatedComplaint: string;
    observedPattern: string;
    contributingFactors: string[];
    likelySystemFailure: string;
    preventiveSolution: string;
  };
  fishbone: {
    category: 'People' | 'Process' | 'Infrastructure' | 'Systems & Tools' | 'Policy' | 'Environment';
    factors: string[];
  }[];
  hypotheses: RootCauseHypothesis[];
  limitations: string[];
  generatedAt: string;
  source: 'gemini-ai' | 'local-fallback';
  fallbackReason?: string;
}

export type PreventionStatus = 'Pending' | 'In Progress' | 'Completed' | 'Needs Review';

export interface PreventiveAction {
  id: string;
  title: string;
  rootCause: string;
  preventiveAction: string;
  department: Department;
  ownerRole: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  estimatedTime: string;
  requiredResources: string;
  monitoringMetric: string;
  successCriteria: string;
  followUpDate: string; // YYYY-MM-DD
  status: PreventionStatus;
  createdAt: string;
  aiGenerated?: boolean;
  linkedClusterId?: string;
}

export interface SmartAlert {
  id: string;
  severity: Severity;
  title: string;
  patternDetected: string;
  supportingData: string;
  suggestedAction: string;
  department: Department;
  timestamp: string;
  dismissed?: boolean;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: 'gemini-ai' | 'local-fallback';
  evidenceRefs?: string[];
  insufficientEvidence?: boolean;
}

export interface IntelligenceReportData {
  generatedAt: string;
  dateRangeLabel: string;
  departmentScope: string;
  executiveSummary: string;
  topRecurringComplaints: {
    title: string;
    department: string;
    count: number;
    locations: string;
  }[];
  emergingPatterns: string[];
  rootCauseHypotheses: {
    hypothesis: string;
    confidence: string;
    evidenceCount: number;
    verificationNeeded: string;
  }[];
  departmentsAffected: {
    department: string;
    total: number;
    repeatRate: string;
    primaryFocus: string;
  }[];
  recommendedPreventiveActions: {
    action: string;
    department: string;
    timeframe: string;
    metric: string;
  }[];
  risksAndLimitations: string[];
  metricsToMonitor: string[];
  thirtyDayPlan: {
    week: string;
    focus: string;
    deliverable: string;
  }[];
  source: 'gemini-ai' | 'local-fallback';
  fallbackReason?: string;
}
