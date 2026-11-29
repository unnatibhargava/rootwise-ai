import {
  DEPARTMENTS,
  HISTORICAL_BASELINE,
  ROOT_CAUSE_CATEGORIES,
} from '../data/seedData';
import {
  Complaint,
  CopilotMessage,
  Department,
  IntelligenceReportData,
  PreventiveAction,
  RelatedComplaintMatch,
  RepeatCluster,
  RootCauseCategory,
  RootCauseLabReport,
  Severity,
  SmartAlert,
  StructuredComplaintAnalysis,
} from '../types/rootwise';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'near', 'has', 'have', 'been', 'this', 'that', 'our', 'their', 'from', 'by',
  'it', 'not', 'but', 'still', 'despite', 'every', 'again', 'very', 'too',
]);

const SYNONYM_MAP: Record<string, string> = {
  light: 'lighting',
  lights: 'lighting',
  streetlight: 'lighting',
  streetlights: 'lighting',
  lamp: 'lighting',
  dark: 'lighting',
  unlit: 'lighting',
  bulb: 'lighting',
  ballast: 'lighting',
  water: 'water',
  pump: 'water',
  pressure: 'water',
  supply: 'water',
  tanker: 'water',
  tap: 'water',
  garbage: 'waste',
  trash: 'waste',
  waste: 'waste',
  bin: 'waste',
  bins: 'waste',
  collection: 'waste',
  pickup: 'waste',
  sanitation: 'waste',
  pothole: 'road',
  potholes: 'road',
  asphalt: 'road',
  road: 'road',
  patch: 'road',
  crater: 'road',
  drain: 'drainage',
  drainage: 'drainage',
  stormwater: 'drainage',
  flooding: 'drainage',
  culvert: 'drainage',
  scholarship: 'scholarship',
  stipend: 'scholarship',
  aid: 'scholarship',
  disbursement: 'scholarship',
  wifi: 'network',
  internet: 'network',
  network: 'network',
  portal: 'portal',
  queue: 'queue',
  wait: 'queue',
  registration: 'queue',
  opd: 'queue',
};

export function maskPII(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED-EMAIL]')
    .replace(/(\+?\d[\d\s\-()]{7,}\d)/g, '[REDACTED-PHONE]')
    .replace(/\b\d{9,16}\b/g, '[REDACTED-ID]');
}

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
    .map((w) => SYNONYM_MAP[w] ?? w);
  return new Set(words);
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.abs(Math.round((a - b) / (1000 * 60 * 60 * 24)));
}

export function findRelatedComplaints(
  target: Pick<Complaint, 'id' | 'title' | 'description' | 'department' | 'category' | 'location' | 'date'>,
  allComplaints: Complaint[],
  minScore = 32
): RelatedComplaintMatch[] {
  const targetTokens = tokenize(`${target.title} ${target.description} ${target.category}`);
  const targetZone = target.location.split('·')[0]?.trim().toLowerCase() ?? '';

  const matches: RelatedComplaintMatch[] = [];

  for (const item of allComplaints) {
    if (item.id && target.id && item.id === target.id) continue;

    const itemTokens = tokenize(`${item.title} ${item.description} ${item.category}`);
    let intersection = 0;
    for (const t of targetTokens) {
      if (itemTokens.has(t)) intersection++;
    }
    const union = new Set([...targetTokens, ...itemTokens]).size || 1;
    const jaccard = intersection / union;

    let score = Math.round(jaccard * 58);
    const reasons: string[] = [];

    if (jaccard >= 0.16) {
      reasons.push(`Text & issue-theme overlap (${Math.round(jaccard * 100)}%)`);
    }

    const itemZone = item.location.split('·')[0]?.trim().toLowerCase() ?? '';
    if (item.location.toLowerCase() === target.location.toLowerCase()) {
      score += 24;
      reasons.push('Exact location match');
    } else if (targetZone && itemZone && (itemZone.includes(targetZone) || targetZone.includes(itemZone))) {
      score += 14;
      reasons.push('Shared ward/sector proximity');
    }

    if (item.category === target.category) {
      score += 18;
      reasons.push('Same grievance category');
    }

    if (item.department === target.department) {
      score += 8;
    }

    const diffDays = daysBetween(target.date, item.date);
    if (diffDays <= 14) {
      score += 12;
      reasons.push(`Temporal proximity (${diffDays}d apart)`);
    } else if (diffDays <= 35) {
      score += 6;
      reasons.push(`Recent window (${diffDays}d apart)`);
    }

    const boundedScore = Math.min(97, score);
    if (boundedScore >= minScore && reasons.length > 0) {
      matches.push({
        complaint: item,
        similarityScore: boundedScore,
        reasons,
      });
    }
  }

  return matches.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 6);
}

export function detectRepeatClusters(complaints: Complaint[]): RepeatCluster[] {
  const byKey = new Map<string, Complaint[]>();

  for (const c of complaints) {
    const key = c.clusterId || `${c.department}::${c.category}`;
    const existing = byKey.get(key) ?? [];
    existing.push(c);
    byKey.set(key, existing);
  }

  const clusters: RepeatCluster[] = [];

  for (const [key, items] of byKey.entries()) {
    if (items.length < 2) continue;
    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
    const span = daysBetween(sorted[0].date, sorted[sorted.length - 1].date);
    const locations = Array.from(new Set(items.map((i) => i.location)));
    const primary = sorted[sorted.length - 1];

    // Estimate pairwise text + location coherence
    let simTotal = 0;
    let pairs = 0;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const t1 = tokenize(`${items[i].title} ${items[i].description}`);
        const t2 = tokenize(`${items[j].title} ${items[j].description}`);
        let inter = 0;
        for (const t of t1) if (t2.has(t)) inter++;
        const uni = new Set([...t1, ...t2]).size || 1;
        const locBonus = items[i].location === items[j].location ? 0.35 : 0.1;
        simTotal += Math.min(0.96, inter / uni + locBonus + 0.2);
        pairs++;
      }
    }
    const avgSim = pairs > 0 ? Math.round((simTotal / pairs) * 100) : 65;

    const hasReopened = items.some((i) => i.status === 'Reopened');
    const highSevCount = items.filter((i) => i.severity === 'Critical' || i.severity === 'High').length;
    const recurrenceRisk = Math.min(
      96,
      Math.round(45 + items.length * 8 + (hasReopened ? 12 : 0) + highSevCount * 4)
    );

    let badge: RepeatCluster['badge'] = 'Potential Repeat';
    if (items.length >= 4 || hasReopened) {
      badge = 'Recurring System Issue';
    } else if (items.length === 3 && span <= 45) {
      badge = 'High Recurrence';
    } else if (span <= 21) {
      badge = 'Emerging Pattern';
    }

    const labelMap: Record<string, string> = {
      'CL-LIGHT-LIB': 'Library & School Corridor Streetlight Outages',
      'CL-WATER-S4': 'Sector 4 Morning Water Pressure & Pump Trips',
      'CL-WASTE-W7': 'Ward 7 East Corridor Skipped Waste Routes',
      'CL-EDU-SCHOLAR': 'North Campus Scholarship Verification Stalls',
      'CL-ROAD-EAST': 'East Avenue Junction 3 Pothole Resurfacing Failures',
      'CL-EDU-WIFI': 'Library Reading Hall Peak-Hour Wi-Fi Drops',
      'CL-DRAIN-S9': 'South Underpass Rainwater Drainage Blockages',
      'CL-HOSP-QUEUE': 'General Hospital Morning OPD Queue Congestion',
    };

    clusters.push({
      id: key,
      label: labelMap[key] ?? `${primary.category} · ${locations[0]}`,
      department: primary.department,
      category: primary.category,
      locations,
      complaints: sorted.reverse(),
      clusterSize: items.length,
      timeSpanDays: Math.max(1, span),
      recurrenceRisk,
      badge,
      averageSimilarity: avgSim,
      rootCauseTag: primary.rootCauseTag,
    });
  }

  return clusters.sort((a, b) => b.recurrenceRisk - a.recurrenceRisk);
}

export function computeWorkspaceMetrics(
  complaints: Complaint[],
  actions: PreventiveAction[]
) {
  const deltaComplaints = complaints.length - HISTORICAL_BASELINE.seedComplaintCount;
  const currentRepeats = complaints.filter((c) => c.repeatIndicator !== 'First-Time').length;
  const deltaRepeats = currentRepeats - HISTORICAL_BASELINE.seedRepeatCount;

  const totalGrievances = Math.max(complaints.length, HISTORICAL_BASELINE.totalGrievances + deltaComplaints);
  const repeatComplaints = Math.max(currentRepeats, HISTORICAL_BASELINE.repeatComplaints + deltaRepeats);
  const repeatRate = totalGrievances > 0 ? Number(((repeatComplaints / totalGrievances) * 100).toFixed(1)) : 0;

  const clusters = detectRepeatClusters(complaints);
  const rootCausesIdentified = Math.max(
    clusters.length,
    HISTORICAL_BASELINE.rootCausesIdentified + Math.max(0, clusters.length - 8)
  );

  const activeActions = actions.filter((a) => a.status !== 'Completed').length +
    actions.filter((a) => a.status === 'Completed').length;
  const completedActions = actions.filter((a) => a.status === 'Completed').length;

  // Keep baseline 12 active actions at initial state (all 12 initial actions tracked in engine)
  const preventiveActionsActive = Math.max(
    actions.filter((a) => a.status !== 'Completed').length,
    HISTORICAL_BASELINE.activePreventiveActions + (actions.length - HISTORICAL_BASELINE.seedActiveActionCount)
  );

  const estimatedPrevented =
    HISTORICAL_BASELINE.estimatedComplaintsPrevented + Math.max(0, completedActions - 4) * 14;

  return {
    totalGrievances,
    repeatComplaints,
    repeatRate,
    rootCausesIdentified,
    preventiveActionsActive,
    estimatedPrevented,
    clusters,
  };
}

export function generateSmartAlerts(
  complaints: Complaint[],
  dismissedIds: string[]
): SmartAlert[] {
  const clusters = detectRepeatClusters(complaints);
  const alerts: SmartAlert[] = [];

  for (const cluster of clusters.slice(0, 6)) {
    const newest = cluster.complaints[0];
    const recent14 = cluster.complaints.filter((c) => daysBetween('2026-11-29', c.date) <= 21);
    const reopenedCount = cluster.complaints.filter((c) => c.status === 'Reopened').length;

    let title = `${cluster.clusterSize} related ${cluster.category.toLowerCase()} reports in ${cluster.locations[0]}`;
    let patternDetected = `${cluster.clusterSize} complaints clustered over ${cluster.timeSpanDays} days (${cluster.averageSimilarity}% text/location similarity).`;

    if (cluster.id === 'CL-WATER-S4') {
      title = `Sector 4 water interruption reports spiked (${recent14.length} in recent window)`;
      patternDetected = `${cluster.clusterSize} recurring pressure & pump outage reports concentrated in Sector 4 · North Zone.`;
    } else if (cluster.id === 'CL-ROAD-EAST') {
      title = `${cluster.clusterSize} road surface failures reported at East Avenue Junction 3`;
      patternDetected = `${reopenedCount > 0 ? 'Previously closed repair reopened. ' : ''}Repeated pothole degradation after rainfall in the same corridor.`;
    } else if (cluster.id === 'CL-WASTE-W7') {
      title = `Waste collection skips recurring across Ward 7 · East Corridor`;
      patternDetected = `${cluster.clusterSize} missed-pickup reports aligned along the same sanitation route segment.`;
    } else if (cluster.id === 'CL-EDU-SCHOLAR') {
      title = `Scholarship processing stalls affecting multiple applicants`;
      patternDetected = `${cluster.clusterSize} complaints cite verified documents stuck between departmental review and payout sync.`;
    } else if (reopenedCount > 0) {
      title = `Previously resolved ${cluster.category.toLowerCase()} issue reopened (${cluster.locations[0]})`;
      patternDetected = `Symptom-level repair did not prevent recurrence within ${cluster.timeSpanDays} days.`;
    }

    const id = `ALERT-${cluster.id}`;
    if (dismissedIds.includes(id)) continue;

    alerts.push({
      id,
      severity: cluster.recurrenceRisk >= 85 ? 'Critical' : cluster.recurrenceRisk >= 72 ? 'High' : 'Medium',
      title,
      patternDetected,
      supportingData: `${cluster.clusterSize} records (${cluster.complaints.map((c) => c.id).slice(0, 4).join(', ')})`,
      suggestedAction: `Inspect ${cluster.department} workflow in Root Cause Lab & assign preventive monitoring.`,
      department: cluster.department,
      timestamp: newest?.date ?? '2026-11-28',
    });
  }

  return alerts;
}

function inferRootCauseTag(text: string, department: Department): RootCauseCategory {
  const lower = text.toLowerCase();
  if (lower.includes('pump') || lower.includes('light') || lower.includes('patch') || lower.includes('inspection')) {
    return 'Maintenance negligence';
  }
  if (lower.includes('portal') || lower.includes('sync') || lower.includes('gateway') || lower.includes('timer')) {
    return 'System failure';
  }
  if (lower.includes('queue') || lower.includes('skipped') || lower.includes('pending') || lower.includes('delay')) {
    return 'Process delays';
  }
  if (lower.includes('notice') || lower.includes('sms') || lower.includes('checklist') || lower.includes('unclear')) {
    return 'Communication gaps';
  }
  if (lower.includes('staff') || lower.includes('counter') || lower.includes('pharmacist')) {
    return 'Staff shortages';
  }
  if (department === 'Roads & Infrastructure') return 'Infrastructure failure';
  return 'Process delays';
}

export async function analyzeComplaintWithFallback(
  complaint: Omit<Complaint, 'id' | 'status' | 'repeatIndicator'>,
  allComplaints: Complaint[]
): Promise<{ analysis: StructuredComplaintAnalysis; related: RelatedComplaintMatch[] }> {
  const related = findRelatedComplaints(
    { ...complaint, id: 'NEW-TEMP' },
    allComplaints,
    28
  );

  try {
    const res = await fetch('/api/ai/analyze-complaint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        complaint: {
          ...complaint,
          title: maskPII(complaint.title),
          description: maskPII(complaint.description),
        },
        relatedComplaints: related.map((r) => ({
          id: r.complaint.id,
          title: r.complaint.title,
          location: r.complaint.location,
          date: r.complaint.date,
          department: r.complaint.department,
        })),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gemini analysis unavailable');
    }

    return {
      analysis: {
        summary: data.summary || complaint.title,
        category: data.category || complaint.category,
        severity: (['Low', 'Medium', 'High', 'Critical'].includes(data.severity)
          ? data.severity
          : complaint.severity) as Severity,
        repeat_risk: typeof data.repeat_risk === 'number' ? Math.min(100, Math.max(0, data.repeat_risk)) : 65,
        pattern: data.pattern || 'Potential thematic similarity detected with historical records.',
        suggested_investigation:
          data.suggested_investigation || 'Audit maintenance logs and dispatch records for the reported zone.',
        root_cause_hypotheses: Array.isArray(data.root_cause_hypotheses) ? data.root_cause_hypotheses : [],
        recommended_preventive_actions: Array.isArray(data.recommended_preventive_actions)
          ? data.recommended_preventive_actions
          : [],
        limitations: Array.isArray(data.limitations)
          ? data.limitations
          : ['Hypotheses require field verification before operational changes.'],
        source: 'gemini-ai',
      },
      related,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'AI service unreachable';
    const inferredCause = inferRootCauseTag(`${complaint.title} ${complaint.description}`, complaint.department);
    const baseRisk = related.length >= 3 ? 84 : related.length === 2 ? 71 : related.length === 1 ? 54 : 26;

    const fallback: StructuredComplaintAnalysis = {
      summary: `Recurring-risk assessment for "${maskPII(complaint.title)}" in ${complaint.location} under ${complaint.department}.`,
      category: complaint.category,
      severity: complaint.severity,
      repeat_risk: baseRisk,
      pattern:
        related.length > 0
          ? `Detected ${related.length} potentially related historical complaints sharing location or issue signals (${related.map((r) => r.complaint.id).join(', ')}).`
          : 'No strong historical cluster matched yet; logged as an emerging baseline observation.',
      suggested_investigation: `Review the last 45 days of work orders and SLA completion logs in ${complaint.location} for ${complaint.category}.`,
      root_cause_hypotheses: [
        {
          cause: `Possible ${inferredCause.toLowerCase()} driving repeated service disruption in ${complaint.location}.`,
          evidence:
            related.length > 0
              ? related.slice(0, 3).map((r) => `${r.complaint.id}: ${r.complaint.title} (${r.complaint.date})`)
              : [`Incoming complaint report (${complaint.date}) at ${complaint.location}`],
          confidence: related.length >= 2 ? 'Medium' : 'Low',
          contributing_factors: [
            'Reactive ticket closure without post-fix durability verification',
            `Lack of localized threshold alerting in ${complaint.department}`,
          ],
          missing_evidence: [
            'Field technician inspection logs or component failure telemetry',
            'Historical repair turnaround timestamps for this specific asset',
          ],
          verification_step: `Inspect the asset/workflow at ${complaint.location} and cross-check prior closure notes before finalizing action.`,
        },
      ],
      recommended_preventive_actions: [
        {
          action: `Establish scheduled preventive audit and 30-day recurrence tracking for ${complaint.category} in ${complaint.location}.`,
          department: complaint.department,
          priority: complaint.severity === 'Critical' ? 'High' : 'Medium',
          timeframe: '2–4 weeks',
          monitoring_metric: `Repeat ${complaint.category.toLowerCase()} complaints within 30 days`,
          success_criteria: 'Reduce repeat complaints in this zone by at least 50% over 60 days.',
        },
      ],
      limitations: [
        'Generated using Local Rule-Based Intelligence fallback because Gemini API is currently unavailable.',
        'All root-cause statements are preliminary hypotheses requiring human verification.',
      ],
      source: 'local-fallback',
      fallbackReason: reason,
    };

    return { analysis: fallback, related };
  }
}

export async function runRootCauseLabWithFallback(
  cluster: RepeatCluster
): Promise<RootCauseLabReport> {
  try {
    const res = await fetch('/api/ai/root-cause-lab', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clusterLabel: cluster.label,
        department: cluster.department,
        category: cluster.category,
        complaints: cluster.complaints.map((c) => ({
          id: c.id,
          title: maskPII(c.title),
          description: maskPII(c.description),
          location: c.location,
          date: c.date,
          severity: c.severity,
        })),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gemini Root Cause Lab unavailable');
    }

    return {
      clusterId: cluster.id,
      clusterTitle: cluster.label,
      symptom: data.symptom || cluster.label,
      fiveWhys: Array.isArray(data.fiveWhys) ? data.fiveWhys : [],
      possibleRootCause: data.possibleRootCause || 'Systemic preventive control gap (hypothesis).',
      causeTree: data.causeTree || {
        repeatedComplaint: cluster.label,
        observedPattern: `${cluster.clusterSize} reports over ${cluster.timeSpanDays} days`,
        contributingFactors: ['Reactive dispatch', 'Missing recurrence tracking'],
        likelySystemFailure: 'Absence of preventive monitoring process',
        preventiveSolution: 'Scheduled inspection & automated SLA escalation',
      },
      fishbone: Array.isArray(data.fishbone) ? data.fishbone : [],
      hypotheses: Array.isArray(data.hypotheses) ? data.hypotheses : [],
      limitations: Array.isArray(data.limitations)
        ? data.limitations
        : ['Hypotheses require departmental field verification.'],
      generatedAt: new Date().toISOString(),
      source: 'gemini-ai',
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'AI service unreachable';
    return buildLocalRootCauseReport(cluster, reason);
  }
}

function buildLocalRootCauseReport(cluster: RepeatCluster, reason: string): RootCauseLabReport {
  const evidenceIds = cluster.complaints.map((c) => `${c.id} (${c.date})`);
  const primaryLoc = cluster.locations.join(', ');

  const templates: Record<string, Partial<RootCauseLabReport>> = {
    'CL-WATER-S4': {
      symptom: `Repeated morning water supply interruptions and low pressure across ${primaryLoc}.`,
      fiveWhys: [
        { step: 1, question: 'Why are residents filing repeated water complaints?', finding: 'Morning supply drops to zero or low trickle during peak hours (6–10 AM).' },
        { step: 2, question: 'Why is the morning distribution schedule inconsistent?', finding: 'Booster pumps trip or lose head pressure without prior stabilization.' },
        { step: 3, question: 'Why do booster pump trips recur within weeks?', finding: 'Pump servicing and voltage relay checks happen only after failure reports.' },
        { step: 4, question: 'Why are maintenance needs not caught before outage?', finding: 'Pump pressure logs and maintenance requests are not systematically tracked.' },
        { step: 5, question: 'Why is there no continuous tracking?', finding: 'Hypothesis: Reactive maintenance workflow instead of scheduled preventive telemetry monitoring.' },
      ],
      possibleRootCause: 'Reactive pump maintenance and missing proactive outage communication (hypothesis requiring field audit).',
      causeTree: {
        repeatedComplaint: 'Repeated morning water supply & pressure outages',
        observedPattern: `${cluster.clusterSize} reports in Sector 4 over ${cluster.timeSpanDays} days`,
        contributingFactors: [
          'Delayed booster pump servicing',
          'Substation voltage dips tripping relays',
          'No citizen ETA notification protocol',
        ],
        likelySystemFailure: 'Reactive maintenance without preventive pressure monitoring',
        preventiveSolution: 'Automated pump pressure telemetry + scheduled weekly audits + outage SMS alerts',
      },
    },
    'CL-LIGHT-LIB': {
      symptom: `Recurring streetlight failures along ${primaryLoc} leaving pedestrian zones dark.`,
      fiveWhys: [
        { step: 1, question: 'Why do streetlight complaints keep returning in the same corridor?', finding: 'Poles go dark again within 2–3 weeks of repair.' },
        { step: 2, question: 'Why do recently repaired poles fail rapidly?', finding: 'Individual bulbs or ballasts are swapped without inspecting shared relay timers or wiring.' },
        { step: 3, question: 'Why are upstream electrical faults missed?', finding: 'Field tickets close upon single-lamp replacement without root diagnostics.' },
        { step: 4, question: 'Why is there no pattern flag on repeat poles?', finding: 'Tickets are logged by text location rather than pole asset IDs.' },
        { step: 5, question: 'Why does the system allow unverified fixes?', finding: 'Hypothesis: Reactive ticket closure without asset-level lifecycle inspection.' },
      ],
      possibleRootCause: 'Component-level patchwork without pole asset tracking or scheduled preventive electrical inspection.',
      causeTree: {
        repeatedComplaint: 'Streetlights near Library & School repeatedly dark',
        observedPattern: `${cluster.clusterSize} reports clustered across Library Block & North School Rd`,
        contributingFactors: [
          'Astronomical timer drift',
          'Recurring ballast/junction faults',
          'No pole-level asset ID history',
        ],
        likelySystemFailure: 'Reactive spot-fixing instead of scheduled corridor inspections',
        preventiveSolution: 'QR pole asset tagging + monthly inspection cycle + 30-day repeat warranty check',
      },
    },
  };

  const preset = templates[cluster.id];
  const inferredCause = cluster.rootCauseTag ?? 'Process delays';

  return {
    clusterId: cluster.id,
    clusterTitle: cluster.label,
    symptom: preset?.symptom ?? `Repeated ${cluster.category.toLowerCase()} complaints concentrated in ${primaryLoc}.`,
    fiveWhys: preset?.fiveWhys ?? [
      { step: 1, question: `Why do ${cluster.category.toLowerCase()} complaints repeat?`, finding: `Citizens in ${primaryLoc} report the same disruption within ${cluster.timeSpanDays} days.` },
      { step: 2, question: 'Why did prior ticket closures not hold?', finding: 'Tickets appear resolved symptomatically without verifying underlying service durability.' },
      { step: 3, question: 'Why does the underlying operational gap persist?', finding: `Likely ${inferredCause.toLowerCase()} across ${cluster.department} handoffs.` },
      { step: 4, question: 'Why was the recurrence not intercepted earlier?', finding: 'Complaints were handled individually without automated spatial/thematic clustering.' },
      { step: 5, question: 'What is the probable systemic root cause?', finding: `Hypothesis: Absence of a preventive audit loop and SLA recurrence threshold in ${cluster.department}.` },
    ],
    possibleRootCause:
      preset?.possibleRootCause ??
      `Probable ${inferredCause.toLowerCase()} paired with reactive ticket closure in ${cluster.department}.`,
    causeTree: preset?.causeTree ?? {
      repeatedComplaint: cluster.label,
      observedPattern: `${cluster.clusterSize} correlated records across ${cluster.timeSpanDays} days`,
      contributingFactors: [
        `Localized stress in ${primaryLoc}`,
        `${inferredCause} in operational handoff`,
        'Lack of post-resolution recurrence check',
      ],
      likelySystemFailure: `Reactive resolution loop lacking preventive ${cluster.department} controls`,
      preventiveSolution: `Scheduled verification audits + recurrence alert threshold + owner SLA tracking`,
    },
    fishbone: [
      { category: 'People', factors: ['Single-shift peak coverage bottlenecks', 'Manual handoff between intake and field crews'] },
      { category: 'Process', factors: ['Ticket closed on quick fix without 30-day check', 'Missing escalation SLA for stalled items'] },
      { category: 'Infrastructure', factors: [`Aging field assets or capacity limits in ${primaryLoc}`] },
      { category: 'Systems & Tools', factors: ['No automated cluster detection at intake', 'Disconnected status updates to citizens'] },
      { category: 'Policy', factors: ['Unclear preventive maintenance cadence'] },
      { category: 'Environment', factors: ['Seasonal rainfall or peak-hour demand spikes'] },
    ],
    hypotheses: [
      {
        cause: `${inferredCause} causing recurring breakdowns in ${cluster.category} at ${primaryLoc}.`,
        evidence: evidenceIds,
        confidence: cluster.clusterSize >= 4 ? 'High' : 'Medium',
        contributing_factors: [
          `${cluster.clusterSize} complaints logged in the same cluster window`,
          `Average text & location similarity of ${cluster.averageSimilarity}%`,
        ],
        missing_evidence: [
          'Internal technician repair logs & material quality receipts',
          'Shift staffing attendance or asset telemetry during incident timestamps',
        ],
        verification_step: `Audit closed work orders for ${evidenceIds.slice(0, 2).join(' and ')} with ${cluster.department} lead.`,
      },
    ],
    limitations: [
      'Generated via Local Rule-Based Analysis fallback because Gemini API is currently unavailable.',
      'Root cause findings are investigative hypotheses and must not be treated as confirmed facts without field verification.',
    ],
    generatedAt: new Date().toISOString(),
    source: 'local-fallback',
    fallbackReason: reason,
  };
}

export async function generatePreventionPlanWithFallback(
  clusters: RepeatCluster[],
  existingActions: PreventiveAction[]
): Promise<{ actions: Omit<PreventiveAction, 'id' | 'createdAt' | 'status'>[]; source: 'gemini-ai' | 'local-fallback'; fallbackReason?: string }> {
  try {
    const res = await fetch('/api/ai/prevention-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clustersSummary: clusters.slice(0, 6).map((cl) => ({
          id: cl.id,
          label: cl.label,
          department: cl.department,
          size: cl.clusterSize,
          locations: cl.locations,
          risk: cl.recurrenceRisk,
        })),
        existingActions: existingActions.map((a) => ({
          title: a.title,
          department: a.department,
          status: a.status,
        })),
      }),
    });

    const data = await res.json();
    if (!res.ok || !Array.isArray(data.plans)) {
      throw new Error(data.error || 'Gemini prevention planner unavailable');
    }

    const mapped = data.plans.map((p: Record<string, string>) => {
      const dept = DEPARTMENTS.includes(p.department as Department)
        ? (p.department as Department)
        : 'Public Administration';
      const prio = (['Low', 'Medium', 'High', 'Critical'].includes(p.priority)
        ? p.priority
        : 'High') as PreventiveAction['priority'];
      return {
        title: p.title || 'Preventive Process Audit',
        rootCause: p.rootCause || 'Recurring operational bottleneck (hypothesis).',
        preventiveAction: p.preventiveAction || 'Implement scheduled monitoring and escalation.',
        department: dept,
        ownerRole: p.ownerRole || 'Department Operations Lead',
        priority: prio,
        estimatedTime: p.estimatedTime || '3 weeks',
        requiredResources: p.requiredResources || 'Existing field team + tracking checklist',
        monitoringMetric: p.monitoringMetric || '30-day repeat complaint rate',
        successCriteria: p.successCriteria || 'Reduce repeat complaints by 50% in 60 days.',
        followUpDate: '2026-12-28',
        aiGenerated: true,
      };
    });

    return { actions: mapped, source: 'gemini-ai' };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'AI service unreachable';
    const topClusters = clusters.slice(0, 2);
    const fallbackPlans = topClusters.map((cl) => ({
      title: `Preventive Audit: ${cl.label}`,
      rootCause: `Hypothesized ${cl.rootCauseTag?.toLowerCase() ?? 'system gap'} across ${cl.clusterSize} repeated complaints in ${cl.locations[0]}.`,
      preventiveAction: `Establish 14-day recurring inspection cadence, asset-level closure checklist, and automatic escalation on 2nd report within 30 days.`,
      department: cl.department,
      ownerRole: `${cl.department} Operations Lead`,
      priority: (cl.recurrenceRisk >= 80 ? 'Critical' : 'High') as PreventiveAction['priority'],
      estimatedTime: '2–3 weeks',
      requiredResources: 'Audit checklist, supervisor sign-off, alert threshold rule',
      monitoringMetric: `Repeat ${cl.category.toLowerCase()} complaints in ${cl.locations[0]}`,
      successCriteria: `Reduce cluster recurrence by 55% within 60 days of rollout.`,
      followUpDate: '2026-12-24',
      aiGenerated: true,
      linkedClusterId: cl.id,
    }));

    return {
      actions: fallbackPlans,
      source: 'local-fallback',
      fallbackReason: reason,
    };
  }
}

export async function askCopilotWithFallback(
  question: string,
  complaints: Complaint[],
  actions: PreventiveAction[],
  history: CopilotMessage[]
): Promise<{ answer: string; source: 'gemini-ai' | 'local-fallback'; fallbackReason?: string }> {
  const clusters = detectRepeatClusters(complaints);
  const metrics = computeWorkspaceMetrics(complaints, actions);

  const deptStats = DEPARTMENTS.map((dept) => {
    const items = complaints.filter((c) => c.department === dept);
    const repeats = items.filter((c) => c.repeatIndicator !== 'First-Time').length;
    return {
      department: dept,
      total: items.length,
      repeats,
      repeatRate: items.length ? `${Math.round((repeats / items.length) * 100)}%` : '0%',
      open: items.filter((c) => c.status === 'Open' || c.status === 'Reopened').length,
    };
  });

  const datasetContext = {
    overviewMetrics: {
      totalGrievances: metrics.totalGrievances,
      repeatComplaints: metrics.repeatComplaints,
      repeatRate: `${metrics.repeatRate}%`,
      activePreventiveActions: metrics.preventiveActionsActive,
    },
    departmentBreakdown: deptStats,
    topClusters: clusters.slice(0, 8).map((cl) => ({
      label: cl.label,
      department: cl.department,
      size: cl.clusterSize,
      locations: cl.locations,
      recurrenceRisk: cl.recurrenceRisk,
      badge: cl.badge,
      sampleIds: cl.complaints.map((c) => c.id),
    })),
    recentComplaints: complaints.slice(0, 20).map((c) => ({
      id: c.id,
      title: maskPII(c.title),
      department: c.department,
      location: c.location,
      date: c.date,
      status: c.status,
      repeatIndicator: c.repeatIndicator,
      severity: c.severity,
    })),
    preventiveActions: actions.map((a) => ({
      id: a.id,
      title: a.title,
      department: a.department,
      status: a.status,
      priority: a.priority,
    })),
  };

  try {
    const res = await fetch('/api/ai/copilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        datasetContext,
        history: history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.answer) {
      throw new Error(data.error || 'Copilot API unavailable');
    }

    return { answer: data.answer, source: 'gemini-ai' };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'AI service unreachable';
    return {
      answer: buildLocalCopilotAnswer(question, complaints, clusters, actions),
      source: 'local-fallback',
      fallbackReason: reason,
    };
  }
}

function buildLocalCopilotAnswer(
  question: string,
  complaints: Complaint[],
  clusters: RepeatCluster[],
  actions: PreventiveAction[]
): string {
  const q = question.toLowerCase();

  if (q.includes('water')) {
    const water = complaints.filter((c) => c.department === 'Water Supply');
    const s4 = water.filter((c) => c.location.includes('Sector 4'));
    return `**Observed Evidence**
- ${water.length} Water Supply records exist in the active dataset (${s4.length} concentrated in Sector 4 · North Zone: ${water.map((w) => w.id).join(', ')}).
- Recent incidents include morning supply interruptions (${water[0]?.date ?? 'Nov 2026'}) and evening booster pump trips.

**Pattern & Root-Cause Hypotheses (Requires Human Verification)**
- Complaints cluster around morning/evening peak hours without advance outage communication.
- Hypothesis: Reactive booster pump maintenance and substation voltage dips rather than scheduled pressure telemetry.

**Recommended Preventive Next Steps**
- Advance action PRV-202 (Pump Telemetry & Proactive Outage Alerts) to verify pressure trends and send automated SMS outage ETAs.`;
  }

  if (q.includes('streetlight') || q.includes('light')) {
    const elec = complaints.filter((c) => c.department === 'Electrical Maintenance');
    return `**Observed Evidence**
- ${elec.length} Electrical Maintenance grievances are logged (${elec.map((e) => e.id).join(', ')}), primarily around Ward 12 · Library Block and Sector 4 · North School Rd.
- Multiple records describe lights failing again within weeks of repair.

**Pattern & Root-Cause Hypotheses (Requires Human Verification)**
- Spot repairs replace bulbs/ballasts without inspecting astronomical timers or shared relays.
- Hypothesis: Lack of pole-level asset tracking and monthly corridor preventive inspections.

**Recommended Preventive Next Steps**
- Track pole asset IDs, calibrate dusk timers, and enforce a 30-day post-repair warranty check under PRV-201.`;
  }

  if (q.includes('student') || q.includes('scholarship') || q.includes('education')) {
    const edu = complaints.filter((c) => c.department === 'Education');
    return `**Observed Evidence**
- ${edu.length} Education complaints are present (${edu.map((e) => e.id).join(', ')}).
- Two distinct systemic clusters affect students: North Campus scholarship verification stalls and Ward 12 Library Wi-Fi drops during exam study hours.

**Pattern & Root-Cause Hypotheses (Requires Human Verification)**
- Scholarship records stall silently between physical verification and bank sync (Communication gaps / System failure).
- Library Wi-Fi drops suggest DHCP lease exhaustion and peak-hour AP saturation.

**Recommended Preventive Next Steps**
- Complete PRV-204 (7-day auto-escalation SLA & stage visibility on scholarship portal) and monitor post-upgrade Wi-Fi stability (PRV-207).`;
  }

  if (q.includes('30-day') || q.includes('plan') || q.includes('prevention')) {
    const pending = actions.filter((a) => a.status !== 'Completed');
    return `**Observed Evidence**
- There are ${clusters.length} active repeat clusters and ${pending.length} open/in-progress preventive actions across ${DEPARTMENTS.length} departments.

**30-Day Prevention Priorities (Grounded in Active Clusters)**
- **Week 1–2:** Deploy Sector 4 water pump telemetry alerts (PRV-202) and Ward 7 waste route GPS stop checks (PRV-203).
- **Week 2–3:** Enforce dual-counter morning OPD triage (PRV-206) and Scholarship 7-day auto-escalation (PRV-204).
- **Week 3–4:** Audit East Avenue hot-mix repair standards (PRV-205) and Ward 12 streetlight monthly checks (PRV-201).`;
  }

  if (q.includes('department') || q.includes('unresolved') || q.includes('biggest') || q.includes('repeat') || q.includes('90 days') || q.includes('cluster')) {
    const top3 = clusters.slice(0, 3);
    return `**Observed Evidence**
- Top recurring clusters by recurrence risk score:
${top3.map((c) => `  - **${c.label}** (${c.department}): ${c.clusterSize} records over ${c.timeSpanDays} days, ${c.recurrenceRisk}% recurrence risk [${c.complaints.map((x) => x.id).join(', ')}]`).join('\n')}
- Unresolved Open/Reopened items are concentrated in Electrical Maintenance, Water Supply, Roads & Infrastructure, and Education.

**Pattern & Root-Cause Hypotheses (Requires Human Verification)**
- Across departments, the dominant failure mode is symptom-level ticket closure without tracking asset/route recurrence within 30 days.

**Recommended Preventive Next Steps**
- Prioritize Root Cause Lab verification on ${top3[0]?.label ?? 'the top cluster'} and track 30-day repeat rates rather than raw ticket closure speed.`;
  }

  return `**Observed Evidence**
- Active dataset contains ${complaints.length} detailed grievance records across ${DEPARTMENTS.length} departments and ${clusters.length} recurring complaint clusters.
- Note: The available dataset does not contain specific evidence directly addressing "${maskPII(question)}" beyond general departmental patterns (Water Supply, Electrical Maintenance, Roads & Infrastructure, Waste Management, Education, Healthcare, Public Administration).

**Available Data Scope**
- Ask about specific active clusters (water supply, streetlights, scholarships, library Wi-Fi, potholes, drainage, waste collection, hospital queues) or 30-day prevention priorities for deeper evidence-grounded analysis.`;
}

export async function generateIntelligenceReportWithFallback(
  complaints: Complaint[],
  actions: PreventiveAction[],
  departmentScope: string,
  dateRangeLabel: string
): Promise<IntelligenceReportData> {
  const clusters = detectRepeatClusters(complaints);
  const metrics = computeWorkspaceMetrics(complaints, actions);

  const deptAffected = DEPARTMENTS.map((dept) => {
    const items = complaints.filter((c) => c.department === dept);
    const repeats = items.filter((c) => c.repeatIndicator !== 'First-Time').length;
    const rate = items.length ? ((repeats / items.length) * 100).toFixed(1) : '0.0';
    return {
      department: dept,
      total: items.length,
      repeatRate: `${rate}%`,
      primaryFocus: items[0]?.category ?? 'General Services',
    };
  });

  const topRecurring = clusters.slice(0, 4).map((c) => ({
    title: c.label,
    department: c.department,
    count: c.clusterSize,
    locations: c.locations.join(', '),
  }));

  const hypotheses = clusters.slice(0, 4).map((c) => ({
    hypothesis: `Probable ${c.rootCauseTag?.toLowerCase() ?? 'systemic delay'} driving ${c.label}`,
    confidence: c.recurrenceRisk >= 85 ? 'High' : 'Medium',
    evidenceCount: c.clusterSize,
    verificationNeeded: `Audit ${c.department} work orders & field logs for ${c.locations[0]}`,
  }));

  const recommended = actions
    .filter((a) => a.status !== 'Completed')
    .slice(0, 4)
    .map((a) => ({
      action: a.title,
      department: a.department,
      timeframe: a.estimatedTime,
      metric: a.monitoringMetric,
    }));

  try {
    const res = await fetch('/api/ai/intelligence-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summaryPayload: {
          departmentScope,
          dateRangeLabel,
          metrics: {
            totalGrievances: metrics.totalGrievances,
            repeatComplaints: metrics.repeatComplaints,
            repeatRate: metrics.repeatRate,
            activePreventiveActions: metrics.preventiveActionsActive,
          },
          topRecurring,
          deptAffected,
          hypotheses,
        },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gemini report generation unavailable');
    }

    return {
      generatedAt: new Date().toLocaleString(),
      dateRangeLabel,
      departmentScope,
      executiveSummary: data.executiveSummary,
      topRecurringComplaints: topRecurring,
      emergingPatterns: Array.isArray(data.emergingPatterns) ? data.emergingPatterns : [],
      rootCauseHypotheses: hypotheses,
      departmentsAffected: deptAffected,
      recommendedPreventiveActions: recommended,
      risksAndLimitations: Array.isArray(data.risksAndLimitations) ? data.risksAndLimitations : [],
      metricsToMonitor: Array.isArray(data.metricsToMonitor) ? data.metricsToMonitor : [],
      thirtyDayPlan: Array.isArray(data.thirtyDayPlan) ? data.thirtyDayPlan : [],
      source: 'gemini-ai',
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'AI service unreachable';
    return {
      generatedAt: new Date().toLocaleString(),
      dateRangeLabel,
      departmentScope,
      executiveSummary: `Across ${metrics.totalGrievances.toLocaleString()} tracked grievances (${metrics.repeatRate}% repeat rate), RootWise AI identified ${clusters.length} active recurrence clusters concentrated in infrastructure maintenance, scheduled route execution, and digital workflow handoffs. Shifting from symptom-level ticket closure to preventive monitoring across ${metrics.preventiveActionsActive} active initiatives is projected to reduce repeat volume across high-density corridors.`,
      topRecurringComplaints: topRecurring,
      emergingPatterns: clusters.slice(0, 4).map(
        (c) => `${c.badge}: ${c.label} (${c.clusterSize} correlated records over ${c.timeSpanDays} days).`
      ),
      rootCauseHypotheses: hypotheses,
      departmentsAffected: deptAffected,
      recommendedPreventiveActions: recommended,
      risksAndLimitations: [
        'Report synthesized via Local Rule-Based Engine because Gemini API is currently unavailable.',
        'Raw department totals are unnormalized for citizen service volume and should not be used punitively.',
        'All root-cause hypotheses require human field verification before policy or contractor penalties.',
      ],
      metricsToMonitor: [
        '30-day repeat complaint rate by location cluster',
        'Time between ticket closure and complaint reopening',
        'Preventive inspection completion compliance (%)',
        'Citizen notification lead time prior to planned service maintenance',
      ],
      thirtyDayPlan: [
        { week: 'Week 1', focus: 'Field Verification & Telemetry', deliverable: 'Verify top 3 high-recurrence clusters (Water Sector 4, Ward 12 Lights, Ward 7 Waste).' },
        { week: 'Week 2', focus: 'Workflow & Route Safeguards', deliverable: 'Enable automated missed-stop alerts and 7-day scholarship stage escalations.' },
        { week: 'Week 3', focus: 'Peak Capacity Calibration', deliverable: 'Deploy dual-counter morning OPD triage and hot-mix road repair QA sign-off.' },
        { week: 'Week 4', focus: '30-Day Recurrence Audit', deliverable: 'Compare cluster complaint velocity against baseline and update Prevention Engine.' },
      ],
      source: 'local-fallback',
      fallbackReason: reason,
    };
  }
}

export function getRootCauseDistribution(complaints: Complaint[]) {
  const counts = new Map<RootCauseCategory, number>();
  for (const cat of ROOT_CAUSE_CATEGORIES) {
    counts.set(cat, 0);
  }
  for (const c of complaints) {
    const tag = c.rootCauseTag ?? inferRootCauseTag(`${c.title} ${c.description}`, c.department);
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return ROOT_CAUSE_CATEGORIES.map((category) => ({
    category,
    count: counts.get(category) ?? 0,
  })).sort((a, b) => b.count - a.count);
}
