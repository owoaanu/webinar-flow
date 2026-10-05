import { writable, get } from 'svelte/store';
import { api, showToast, type WebinarDetail, type WebinarItem, type SubscriberList, type EmailTemplate } from '../api';

export type Stage = 'library' | 'upload' | 'clarify' | 'workspace' | 'publish';

export const currentStage = writable<Stage>('library');
export const activeWebinar = writable<WebinarDetail | null>(null);
export const webinars = writable<WebinarItem[]>([]);
export const subscriberLists = writable<SubscriberList[]>([]);
export const emailTemplates = writable<EmailTemplate[]>([]);
export const isGlobalLoading = writable<boolean>(false);
export const loadingMessage = writable<string>('Processing...');

// Auto-save debounce state
let syncTimeout: ReturnType<typeof setTimeout> | null = null;
let pendingChanges: Partial<WebinarDetail> = {};

export function showSpinner(msg: string = 'Processing...') {
  loadingMessage.set(msg);
  isGlobalLoading.set(true);
}

export function hideSpinner() {
  isGlobalLoading.set(false);
}

export async function loadInitialData() {
  try {
    const [lists, templates] = await Promise.all([
      api.getLists().catch(() => []),
      api.getTemplates().catch(() => [])
    ]);
    subscriberLists.set(lists);
    emailTemplates.set(templates);
  } catch (err) {
    console.error('Failed to load initial metadata:', err);
  }
}

export async function selectWebinar(id: number) {
  showSpinner('Loading webinar workspace...');
  try {
    const data = await api.getWebinar(id);
    activeWebinar.set(data);
    
    // Map backend current_stage or default to workspace if already generated
    const stageMap: Record<string, Stage> = {
      upload: 'upload',
      clarify: 'clarify',
      workspace: 'workspace',
      publish: 'publish'
    };
    currentStage.set(stageMap[data.current_stage || 'workspace'] || 'workspace');
  } catch (err: any) {
    showToast('error', 'Load Failed', err.message || 'Could not load webinar.');
  } finally {
    hideSpinner();
  }
}

export function queueAutoSave(updates: Partial<WebinarDetail>) {
  const current = get(activeWebinar);
  if (!current || current.campaign_status === 'sent') return;

  // Merge into in-memory store
  activeWebinar.update(w => (w ? { ...w, ...updates } : null));

  // Merge into pending
  pendingChanges = { ...pendingChanges, ...updates };

  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(async () => {
    const changesToSync = { ...pendingChanges };
    pendingChanges = {};
    try {
      await api.updateWebinar(current.id, changesToSync);
    } catch (err) {
      console.warn('Auto-save failed:', err);
    }
  }, 4000); // 4-second debounced sync
}
