import {
  INITIAL_COMPLAINTS,
  INITIAL_PREVENTIVE_ACTIONS,
} from '../data/seedData';
import {
  Complaint,
  CopilotMessage,
  PreventiveAction,
} from '../types/rootwise';

const STORAGE_KEYS = {
  complaints: 'rootwise_complaints_v1',
  actions: 'rootwise_preventive_actions_v1',
  dismissedAlerts: 'rootwise_dismissed_alerts_v1',
  copilotHistory: 'rootwise_copilot_history_v1',
};

export function loadComplaints(): Complaint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.complaints);
    if (!raw) return INITIAL_COMPLAINTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_COMPLAINTS;
  } catch {
    return INITIAL_COMPLAINTS;
  }
}

export function saveComplaints(complaints: Complaint[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.complaints, JSON.stringify(complaints));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadPreventiveActions(): PreventiveAction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.actions);
    if (!raw) return INITIAL_PREVENTIVE_ACTIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PREVENTIVE_ACTIONS;
  } catch {
    return INITIAL_PREVENTIVE_ACTIONS;
  }
}

export function savePreventiveActions(actions: PreventiveAction[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.actions, JSON.stringify(actions));
  } catch {
    // Ignore storage errors
  }
}

export function loadDismissedAlerts(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.dismissedAlerts);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDismissedAlerts(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.dismissedAlerts, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

export function loadCopilotHistory(): CopilotMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.copilotHistory);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCopilotHistory(messages: CopilotMessage[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.copilotHistory, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore storage errors
  }
}

export function resetDemoWorkspace(): {
  complaints: Complaint[];
  actions: PreventiveAction[];
} {
  try {
    localStorage.removeItem(STORAGE_KEYS.complaints);
    localStorage.removeItem(STORAGE_KEYS.actions);
    localStorage.removeItem(STORAGE_KEYS.dismissedAlerts);
    localStorage.removeItem(STORAGE_KEYS.copilotHistory);
  } catch {
    // Ignore storage errors
  }
  return {
    complaints: INITIAL_COMPLAINTS,
    actions: INITIAL_PREVENTIVE_ACTIONS,
  };
}
