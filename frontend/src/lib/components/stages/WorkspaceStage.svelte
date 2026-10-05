<script lang="ts">
  import { activeWebinar, currentStage, queueAutoSave } from '../../stores/webinar';
  import EmailCampaignTab from './EmailCampaignTab.svelte';
  import QuotesTab from '../quotes/QuotesTab.svelte';
  import VideosTab from './VideosTab.svelte';

  type TabType = 'quotes' | 'email' | 'videos';
  let activeTab = $state<TabType>('quotes');

  let webinar = $derived($activeWebinar);
  let quotesCount = $derived(webinar?.quotes?.length || 0);
  let videosCount = $derived(webinar?.video_recommendations?.length || 0);
  let isEditingTitle = $state<boolean>(false);
  let editableTitle = $state<string>('');
  let isEditingEpisode = $state<boolean>(false);
  let editableEpisode = $state<string>('');

  $effect(() => {
    if (webinar) {
      editableTitle = webinar.title || '';
      editableEpisode = webinar.episode_number || '';
    }
  });

  function saveTitle() {
    isEditingTitle = false;
    if (webinar && editableTitle.trim() && editableTitle !== webinar.title) {
      activeWebinar.update(w => (w ? { ...w, title: editableTitle.trim() } : null));
      queueAutoSave({ title: editableTitle.trim() });
    }
  }

  function handleTitleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      saveTitle();
    } else if (e.key === 'Escape') {
      editableTitle = webinar?.title || '';
      isEditingTitle = false;
    }
  }

  function saveEpisode() {
    isEditingEpisode = false;
    const cleanEp = editableEpisode.trim();
    if (webinar && cleanEp && cleanEp !== webinar.episode_number) {
      activeWebinar.update(w => (w ? { ...w, episode_number: cleanEp } : null));
      queueAutoSave({ episode_number: cleanEp });
    }
  }

  function handleEpisodeKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      saveEpisode();
    } else if (e.key === 'Escape') {
      editableEpisode = webinar?.episode_number || '';
      isEditingEpisode = false;
    }
  }
</script>

<div class="workspace-stage max-w-5xl mx-auto space-y-6" role="main" aria-label="Webinar Content Workspace">
  <!-- Apple Top Navigation Bar -->
  <div class="flex items-center justify-between text-xs text-dimmed">
    <button
      type="button"
      class="btn-apple-secondary btn-tiny-nav"
      onclick={() => currentStage.set('library')}
    >
      <i class="ti ti-arrow-left"></i>
      <span>Back to Library</span>
    </button>

    <div class="flex items-center gap-2">
      <button
        type="button"
        class="btn-apple-secondary btn-tiny-nav"
        onclick={() => currentStage.set('clarify')}
        title="Edit Big Idea and transcript clarifications"
      >
        <i class="ti ti-adjustments"></i>
        <span>Edit Strategy & Clarifications</span>
      </button>
    </div>
  </div>

  <!-- Apple Liquid Glass Studio Header Card -->
  <div class="card glass-card p-6 border-t-2 border-t-[rgba(197,160,89,0.35)]">
    <div class="flex items-center justify-between flex-wrap gap-4">
      <div class="flex-1 min-w-[280px]">
        <div class="flex items-center gap-2 mb-2.5 flex-wrap">
          <span class="series-pill">MRG 1010</span>

          <!-- Interactive Episode Number Editor -->
          {#if isEditingEpisode}
            <div class="flex items-center gap-1 bg-[rgba(255,255,255,0.06)] px-2 py-0.5 rounded-full border border-[var(--gold-400)]">
              <span class="text-[11px] text-[var(--gold-400)] font-semibold">Ep</span>
              <input
                type="text"
                bind:value={editableEpisode}
                onblur={saveEpisode}
                onkeydown={handleEpisodeKeydown}
                class="bg-transparent border-0 text-xs font-semibold text-main w-12 text-center focus:outline-none"
                placeholder="7"
                aria-label="Edit episode number"
              />
              <button
                type="button"
                class="btn-apple-primary p-0.5 w-5 h-5 flex items-center justify-center rounded-full text-[10px]"
                onclick={saveEpisode}
                title="Save episode number"
                aria-label="Save episode number"
              >
                <i class="ti ti-check"></i>
              </button>
            </div>
          {:else}
            <div
              class="episode-pill group cursor-pointer flex items-center gap-1.5 hover:border-[var(--gold-400)] transition-colors"
              onclick={() => (isEditingEpisode = true)}
              role="button"
              tabindex="0"
              onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (isEditingEpisode = true)}
              title="Click to edit episode number"
              aria-label={`Episode ${webinar?.episode_number || '7'}. Click to edit.`}
            >
              <span>Episode {webinar?.episode_number || '7'}</span>
              <i class="ti ti-pencil text-dimmed opacity-0 group-hover:opacity-100 transition-opacity text-[10px]" title="Edit episode"></i>
            </div>
          {/if}

          {#if webinar?.campaign_status === 'sent'}
            <span class="apple-badge badge-sent">
              <span class="pulse-dot green"></span> Broadcast Sent
            </span>
          {:else if webinar?.campaign_status === 'staged'}
            <span class="apple-badge badge-staged">
              <span class="pulse-dot blue"></span> Staged (Campaign #{webinar?.campaign_id})
            </span>
          {:else}
            <span class="apple-badge badge-draft">
              <span class="pulse-dot amber"></span> Draft In-Progress
            </span>
          {/if}
        </div>

        <!-- Interactive Title Editor -->
        {#if isEditingTitle}
          <div class="flex items-center gap-2 mt-1">
            <input
              type="text"
              bind:value={editableTitle}
              onblur={saveTitle}
              onkeydown={handleTitleKeydown}
              class="studio-input text-lg font-semibold flex-1"
              aria-label="Edit session title"
            />
            <button
              type="button"
              class="btn-apple-primary btn-tiny"
              onclick={saveTitle}
              title="Save session title"
              aria-label="Save session title"
            >
              <i class="ti ti-check"></i>
            </button>
          </div>
        {:else}
          <div
            class="flex items-center gap-2.5 group cursor-pointer"
            onclick={() => (isEditingTitle = true)}
            role="button"
            tabindex="0"
            onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (isEditingTitle = true)}
          >
            <h1 class="text-xl sm:text-2xl font-semibold text-main leading-tight group-hover:text-[var(--gold-400)] transition-colors">
              {webinar?.title || 'Webinar Follow-Up Workspace'}
            </h1>
            <i class="ti ti-pencil text-dimmed opacity-0 group-hover:opacity-100 transition-opacity text-sm" title="Edit session title"></i>
          </div>
        {/if}
      </div>

      <div class="flex items-center gap-3">
        {#if webinar?.campaign_status === 'sent'}
          <div class="sent-warning-banner">
            <span><i class="ti ti-check-circle"></i> Broadcast Dispatched</span>
          </div>
        {:else}
          <button
            type="button"
            class="btn-apple-primary"
            onclick={() => currentStage.set('publish')}
            title="Review pre-flight checklist and dispatch broadcast"
          >
            <i class="ti ti-rocket"></i>
            <span>Ready to Publish</span>
          </button>
        {/if}
      </div>
    </div>
  </div>

  <!-- Apple Segmented Sub-Tabs Navigation -->
  <div class="flex justify-center my-6">
    <div class="apple-segmented-control workspace-subtabs" role="tablist" aria-label="Workspace content sections">
      <button
        type="button"
        role="tab"
        id="tab-quotes"
        aria-selected={activeTab === 'quotes'}
        aria-controls="panel-quotes"
        class="segment-btn {activeTab === 'quotes' ? 'active' : ''}"
        onclick={() => (activeTab = 'quotes')}
      >
        <i class="ti ti-quote"></i>
        <span>Actionable Quotes</span>
        <span class="segment-badge">{quotesCount}</span>
      </button>

      <button
        type="button"
        role="tab"
        id="tab-email"
        aria-selected={activeTab === 'email'}
        aria-controls="panel-email"
        class="segment-btn {activeTab === 'email' ? 'active' : ''}"
        onclick={() => (activeTab = 'email')}
      >
        <i class="ti ti-mail"></i>
        <span>Email Campaign</span>
        {#if webinar?.campaign_id}
          <span class="pulse-dot blue ml-1" title="Staged in Listmonk"></span>
        {/if}
      </button>

      <button
        type="button"
        role="tab"
        id="tab-videos"
        aria-selected={activeTab === 'videos'}
        aria-controls="panel-videos"
        class="segment-btn {activeTab === 'videos' ? 'active' : ''}"
        onclick={() => (activeTab = 'videos')}
      >
        <i class="ti ti-video"></i>
        <span>Video Clips</span>
        <span class="segment-badge">{videosCount}</span>
      </button>
    </div>
  </div>

  <!-- Tab Contents with Svelte Conditional Rendering (Guaranteed zero-leak tab switching) -->
  <div class="workspace-tab-viewport">
    {#if activeTab === 'quotes'}
      <div
        role="tabpanel"
        id="panel-quotes"
        aria-labelledby="tab-quotes"
        class="animate-fade-in"
      >
        <QuotesTab />
      </div>
    {:else if activeTab === 'email'}
      <div
        role="tabpanel"
        id="panel-email"
        aria-labelledby="tab-email"
        class="animate-fade-in"
      >
        <EmailCampaignTab />
      </div>
    {:else if activeTab === 'videos'}
      <div
        role="tabpanel"
        id="panel-videos"
        aria-labelledby="tab-videos"
        class="animate-fade-in"
      >
        <VideosTab />
      </div>
    {/if}
  </div>
</div>

<style>
  .btn-tiny-nav {
    padding: 0.35rem 0.85rem;
    font-size: 0.75rem;
    border-radius: 9999px;
  }
  .workspace-subtabs {
    min-width: 420px;
    max-width: 100%;
    padding: 0.3rem;
  }
  .animate-fade-in {
    animation: fadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }
</style>
