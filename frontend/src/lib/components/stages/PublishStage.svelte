<script lang="ts">
  import { onMount } from 'svelte';
  import { activeWebinar, currentStage, showSpinner, hideSpinner } from '../../stores/webinar';
  import { api, showToast } from '../../api';

  let webinar = $derived($activeWebinar);
  let testEmail = $state<string>('');
  let isApproved = $state<boolean>(false);
  let testSent = $state<boolean>(false);

  // Pre-flight validation checks
  let hasSubject = $derived(!!webinar?.email_subject && webinar.email_subject.trim().length > 0);
  let isStaged = $derived(!!webinar?.campaign_id && webinar.campaign_id > 0);
  let hasLists = $derived(!!webinar?.list_ids && webinar.list_ids.length > 0);
  let hasQuotes = $derived(!!webinar?.quotes && webinar.quotes.length > 0);
  let allChecksPassed = $derived(hasSubject && isStaged && hasLists);

  onMount(() => {
    try {
      const savedEmail = localStorage.getItem('wf_last_test_email');
      if (savedEmail) testEmail = savedEmail;
    } catch {}
  });

  async function handleSendTest() {
    if (!webinar?.campaign_id) {
      showToast('warning', 'Campaign Not Staged', 'Please stage the campaign first in Workspace.');
      return;
    }
    if (!testEmail.trim() || !testEmail.includes('@')) {
      showToast('warning', 'Invalid Email', 'Please enter a valid test recipient email address.');
      return;
    }

    try {
      localStorage.setItem('wf_last_test_email', testEmail.trim());
    } catch {}

    showSpinner(`Sending test email to ${testEmail}...`);
    try {
      await api.sendTestEmail(webinar.campaign_id, testEmail.trim());
      testSent = true;
      showToast('success', 'Test Email Sent', `Sent preview email to ${testEmail}.`);
    } catch (err: any) {
      showToast('error', 'Test Send Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  async function handleApproveAndSend() {
    if (!webinar?.campaign_id) return;
    if (!isApproved) {
      showToast('warning', 'Approval Required', 'Please check the approval box before launching.');
      return;
    }

    showSpinner('Broadcasting campaign to all subscribers...');
    try {
      await api.sendCampaignNow(webinar.campaign_id, webinar.id);
      activeWebinar.update(w => (w ? { ...w, campaign_status: 'sent' } : null));
      showToast('success', 'Campaign Sent!', 'Campaign broadcast has started successfully.');
    } catch (err: any) {
      showToast('error', 'Send Failed', err.message);
    } finally {
      hideSpinner();
    }
  }
</script>

<div class="publish-stage max-w-4xl mx-auto space-y-6" role="main" aria-label="Campaign Launch Cockpit">
  <!-- Minimalist Hero Status Card -->
  <div class="card glass-card p-6 {webinar?.campaign_status === 'sent' ? 'border-[var(--accent-green)]' : ''}">
    <div class="flex items-center justify-between flex-wrap gap-3 mb-3">
      <div class="flex items-center gap-2">
        <span class="series-pill">MRG 1010</span>
        <span class="episode-pill">Episode {webinar?.episode_number || '7'}</span>
      </div>
      <div>
        {#if webinar?.campaign_status === 'sent'}
          <span class="apple-badge badge-sent">
            <span class="pulse-dot green"></span> Broadcast Dispatched
          </span>
        {:else if isStaged}
          <span class="apple-badge badge-staged">
            <span class="pulse-dot blue"></span> Staged (Listmonk #{webinar?.campaign_id})
          </span>
        {:else}
          <span class="apple-badge badge-draft">
            <span class="pulse-dot amber"></span> Pre-Flight Check
          </span>
        {/if}
      </div>
    </div>

    <div>
      <div class="apple-category-eyebrow mb-1">
        <i class="ti ti-rocket mr-1"></i>
        {webinar?.campaign_status === 'sent' ? 'Dispatched' : 'Pre-Flight Verification'}
      </div>
      <h1 class="text-xl sm:text-2xl font-semibold text-main mb-1.5">
        {webinar?.campaign_status === 'sent' ? 'Campaign Successfully Dispatched' : 'Campaign Verification & Launch Cockpit'}
      </h1>
      <p class="text-xs sm:text-sm text-dimmed leading-relaxed">
        {webinar?.campaign_status === 'sent'
          ? `Broadcast dispatched to ${webinar?.list_ids?.length || 0} subscriber list(s). Quotes and media assets are saved in your library archive.`
          : 'Perform final pre-flight verification, test inbox deliverability, and trigger the mass broadcast.'}
      </p>
    </div>
  </div>

  <!-- 4-Tile Minimalist Inspection Grid -->
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
    <!-- Tile 1: Subject Line Health -->
    <div class="card glass-card p-4 flex flex-col justify-between">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-dimmed uppercase tracking-wider">Subject</span>
        <i class="ti {hasSubject ? 'ti-circle-check text-[var(--accent-green)]' : 'ti-alert-circle text-[var(--gold-400)]'} text-base"></i>
      </div>
      <div>
        <div class="text-base font-semibold text-main font-mono mb-0.5">
          {hasSubject ? `${webinar?.email_subject?.length || 0} chars` : 'Missing'}
        </div>
        <p class="text-[11px] text-dimmed truncate">
          {hasSubject ? webinar?.email_subject : 'No subject set'}
        </p>
      </div>
    </div>

    <!-- Tile 2: Listmonk Staging Status -->
    <div class="card glass-card p-4 flex flex-col justify-between">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-dimmed uppercase tracking-wider">Listmonk</span>
        <i class="ti {isStaged ? 'ti-circle-check text-[var(--accent-green)]' : 'ti-alert-circle text-[var(--gold-400)]'} text-base"></i>
      </div>
      <div>
        <div class="text-base font-semibold text-main font-mono mb-0.5">
          {isStaged ? `Draft #${webinar?.campaign_id}` : 'Unstaged'}
        </div>
        <p class="text-[11px] text-dimmed truncate">
          {isStaged ? 'Synchronized' : 'Stage in workspace'}
        </p>
      </div>
    </div>

    <!-- Tile 3: Audience Reach -->
    <div class="card glass-card p-4 flex flex-col justify-between">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-dimmed uppercase tracking-wider">Audience</span>
        <i class="ti {hasLists ? 'ti-circle-check text-[var(--accent-green)]' : 'ti-alert-circle text-[var(--gold-400)]'} text-base"></i>
      </div>
      <div>
        <div class="text-base font-semibold text-main font-mono mb-0.5">
          {webinar?.list_ids?.length || 0} List(s)
        </div>
        <p class="text-[11px] text-dimmed truncate">
          {hasLists ? 'Active targets' : 'Select lists'}
        </p>
      </div>
    </div>

    <!-- Tile 4: Quotes Ready -->
    <div class="card glass-card p-4 flex flex-col justify-between">
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-dimmed uppercase tracking-wider">Quotes</span>
        <i class="ti {hasQuotes ? 'ti-circle-check text-[var(--accent-green)]' : 'ti-alert-circle text-[var(--gold-400)]'} text-base"></i>
      </div>
      <div>
        <div class="text-base font-semibold text-main font-mono mb-0.5">
          {webinar?.quotes?.length || 0} Quotes
        </div>
        <p class="text-[11px] text-dimmed truncate">
          {hasQuotes ? 'High-res cards' : 'Extract quotes'}
        </p>
      </div>
    </div>
  </div>

  {#if webinar?.campaign_status !== 'sent'}
    <!-- Deliverability Test Sandbox Card -->
    <div class="card glass-card p-6">
      <div class="flex items-center justify-between mb-1.5">
        <h2 class="text-sm font-semibold text-main flex items-center gap-2">
          <i class="ti ti-mail-fast text-[var(--gold-400)]"></i>
          <span>Inbox Deliverability Test</span>
        </h2>
        <span class="badge badge-default text-xs font-mono">Recommended</span>
      </div>
      <p class="text-xs text-dimmed mb-3.5 leading-relaxed">
        Send a live preview rendering directly to your personal inbox to inspect formatting and mobile presentation.
      </p>

      <div class="flex flex-wrap sm:flex-nowrap items-center gap-3">
        <div class="relative flex-1">
          <i class="ti ti-at absolute left-3.5 top-1/2 -translate-y-1/2 text-dimmed text-sm pointer-events-none"></i>
          <input
            type="email"
            bind:value={testEmail}
            placeholder="your.email@example.com"
            class="studio-input pl-10"
            aria-label="Test email recipient"
          />
        </div>
        <button
          type="button"
          class="btn-apple-secondary whitespace-nowrap"
          onclick={handleSendTest}
          disabled={!isStaged}
          title={isStaged ? 'Send test message' : 'Stage campaign in workspace first'}
        >
          <i class="ti ti-send"></i>
          <span>Send Test</span>
        </button>
      </div>

      {#if testSent}
        <div class="mt-3 p-2.5 rounded-xl bg-[rgba(74,222,128,0.1)] border border-[rgba(74,222,128,0.25)] text-xs text-[var(--accent-green)] flex items-center gap-2">
          <i class="ti ti-circle-check text-base"></i>
          <span>Test dispatched to {testEmail}! Check your inbox.</span>
        </div>
      {/if}
    </div>

    <!-- Final Authorization Gate -->
    <div class="card glass-card p-6">
      <div class="flex items-center justify-between mb-3">
        <h2 class="text-base font-semibold text-main flex items-center gap-2">
          <i class="ti ti-shield-lock text-[var(--gold-400)]"></i>
          <span>Broadcast Authorization</span>
        </h2>
        <div>
          {#if allChecksPassed}
            <span class="badge badge-success text-xs">Ready to Dispatch</span>
          {:else}
            <span class="badge badge-gold text-xs">Checklist Incomplete</span>
          {/if}
        </div>
      </div>

      <label class="flex items-start gap-3.5 cursor-pointer p-4 rounded-xl bg-[rgba(0,0,0,0.25)] border border-[var(--border-color)] hover:border-[rgba(197,160,89,0.3)] transition-colors">
        <input
          type="checkbox"
          bind:checked={isApproved}
          disabled={!allChecksPassed}
          class="styled-checkbox mt-0.5"
          aria-label="Authorize broadcast sending"
        />
        <div class="text-sm {allChecksPassed ? 'text-main' : 'text-dimmed'} leading-relaxed">
          <strong class="block font-semibold mb-0.5">I authorize broadcast to all active subscribers.</strong>
          <span class="text-xs text-dimmed">I have verified the email copy, reviewed preview rendering, and confirmed this campaign is ready.</span>
        </div>
      </label>

      {#if !allChecksPassed}
        <div class="mt-3 p-3 rounded-xl bg-[rgba(197,160,89,0.1)] border border-[rgba(197,160,89,0.25)] text-xs text-gold flex items-center gap-2">
          <i class="ti ti-alert-triangle text-base flex-shrink-0"></i>
          <span>Missing requirements: {hasSubject ? '' : '• Subject line '} {isStaged ? '' : '• Listmonk staging '} {hasLists ? '' : '• Target list selection '}. Resolve these in Workspace.</span>
        </div>
      {/if}

      <div class="flex justify-between items-center mt-5 pt-3 border-t border-[var(--border-color)]">
        <button type="button" class="btn-apple-secondary" onclick={() => currentStage.set('workspace')}>
          <i class="ti ti-arrow-left"></i>
          <span>Back</span>
        </button>
        <button
          type="button"
          class="btn-apple-primary"
          disabled={!isApproved || !allChecksPassed}
          onclick={handleApproveAndSend}
          title={isApproved ? 'Launch broadcast' : 'Check authorization checkbox first'}
        >
          <i class="ti ti-rocket"></i>
          <span>Approve & Dispatch Broadcast</span>
        </button>
      </div>
    </div>
  {:else}
    <!-- Sent State Post-Launch Hub -->
    <div class="card glass-card p-8 text-center space-y-4">
      <div class="status-circle-large mx-auto bg-success" aria-hidden="true">
        <i class="ti ti-check text-3xl"></i>
      </div>
      <div>
        <h2 class="text-xl font-semibold text-main mb-1">Broadcast Successfully Dispatched</h2>
        <p class="text-sm text-dimmed max-w-lg mx-auto leading-relaxed">
          Listmonk has queued and started sending your message to all selected lists.
        </p>
      </div>

      <div class="flex justify-center items-center gap-3 pt-3">
        <button type="button" class="btn-apple-secondary" onclick={() => currentStage.set('workspace')}>
          <i class="ti ti-quote"></i>
          <span>Review Quotes</span>
        </button>
        <button type="button" class="btn-apple-primary" onclick={() => currentStage.set('library')}>
          <i class="ti ti-layout-grid"></i>
          <span>Webinar Library</span>
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .status-circle-large {
    width: 68px;
    height: 68px;
    border-radius: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bg-success {
    background: rgba(74, 222, 128, 0.15);
    color: var(--accent-green);
    border: 1px solid rgba(74, 222, 128, 0.35);
    box-shadow: 0 0 24px rgba(74, 222, 128, 0.2);
  }
</style>
