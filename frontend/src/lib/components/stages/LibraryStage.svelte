<script lang="ts">
  import { onMount } from 'svelte';
  import { webinars, activeWebinar, currentStage, showSpinner, hideSpinner } from '../../stores/webinar';
  import { api, showToast, type WebinarListItem } from '../../api';

  let searchQuery = $state<string>('');
  let filterStatus = $state<'all' | 'draft' | 'staged' | 'sent'>('all');
  let filterSeries = $state<string>('all');
  let sortBy = $state<'newest' | 'oldest' | 'episode' | 'title'>('newest');
  let viewMode = $state<'grid' | 'list'>('grid');
  let searchInputEl = $state<HTMLInputElement | null>(null);
  let isLoading = $state<boolean>($webinars.length === 0);

  onMount(async () => {
    try {
      const data = await api.getWebinars();
      webinars.set(data);
    } catch (err: any) {
      showToast('error', 'Failed to load webinars', err.message);
    } finally {
      isLoading = false;
    }
  });

  let totalCount = $derived($webinars.length);
  let draftCount = $derived($webinars.filter(w => !w.campaign_status || w.campaign_status === 'draft').length);
  let stagedCount = $derived($webinars.filter(w => w.campaign_status === 'staged').length);
  let sentCount = $derived($webinars.filter(w => w.campaign_status === 'sent').length);

  // Extract unique series from titles / metadata
  let seriesList = $derived(['all', 'MRG 1010', 'MRG 2010', 'MRG 3010', 'MRG 4010']);

  function getEpisodeDisplay(w: WebinarListItem): string {
    if (w.episode_number) return w.episode_number;
    const match = (w.title || '').match(/(?:ep|episode)[_\s-]*([0-9]+)/i);
    return match ? match[1] : '';
  }

  let filteredWebinars = $derived(
    $webinars
      .filter(w => {
        const q = searchQuery.toLowerCase().trim();
        const ep = getEpisodeDisplay(w);
        const matchesSearch =
          !q ||
          (w.title && w.title.toLowerCase().includes(q)) ||
          ep.includes(q) ||
          ((w as any).email_subject && (w as any).email_subject.toLowerCase().includes(q));

        const status = w.campaign_status || 'draft';
        const matchesStatus = filterStatus === 'all' || status === filterStatus;

        let matchesSeries = true;
        if (filterSeries !== 'all') {
          matchesSeries = (w.title || '').toUpperCase().includes(filterSeries.toUpperCase());
        }

        return matchesSearch && matchesStatus && matchesSeries;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
        } else if (sortBy === 'oldest') {
          return new Date(a.updated_at || 0).getTime() - new Date(b.updated_at || 0).getTime();
        } else if (sortBy === 'episode') {
          const epA = parseInt((getEpisodeDisplay(a) || '0').replace(/[^0-9]/g, '')) || a.id;
          const epB = parseInt((getEpisodeDisplay(b) || '0').replace(/[^0-9]/g, '')) || b.id;
          return epB - epA;
        } else if (sortBy === 'title') {
          return (a.title || '').localeCompare(b.title || '');
        }
        return 0;
      })
  );

  async function selectWebinar(webinarItem: WebinarListItem) {
    showSpinner('Loading webinar workspace...');
    try {
      const fullDetail = await api.getWebinar(webinarItem.id);
      activeWebinar.set(fullDetail);
      currentStage.set('workspace');
    } catch (err: any) {
      showToast('error', 'Load Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  function startNew() {
    activeWebinar.set(null);
    currentStage.set('upload');
  }

  async function duplicateItem(id: number, e: MouseEvent) {
    e.stopPropagation();
    showSpinner('Duplicating webinar session...');
    try {
      const original = await api.getWebinar(id);
      const newRecord = await api.createWebinar({
        title: `${original.title} (Copy)`
      });
      await api.updateWebinar(newRecord.webinar_id, {
        transcript_text: original.transcript_text,
        big_idea: original.big_idea,
        action_focus: original.action_focus,
        clarification_answers: original.clarification_answers,
        questions: original.questions,
        sign_off_name: original.sign_off_name,
        episode_number: original.episode_number,
        google_meet_link: original.google_meet_link,
        episode_date_time: original.episode_date_time,
        email_subject: original.email_subject,
        email_body_markdown: original.email_body_markdown,
        template_id: original.template_id,
        list_ids: original.list_ids,
        quotes: original.quotes,
        video_recommendations: original.video_recommendations,
        current_stage: 'workspace'
      });
      const refreshed = await api.getWebinars();
      webinars.set(refreshed);
      showToast('success', 'Duplicated', 'Session cloned successfully.');
    } catch (err: any) {
      showToast('error', 'Duplicate Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  async function deleteItem(id: number, e: MouseEvent) {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this webinar and its assets?')) return;

    showSpinner('Deleting webinar...');
    try {
      await api.deleteWebinar(id);
      webinars.update(list => list.filter(w => w.id !== id));
      showToast('success', 'Deleted', 'Webinar removed successfully.');
    } catch (err: any) {
      showToast('error', 'Delete Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  function formatDate(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  }

  function getCleanTitle(w: WebinarListItem): string {
    if (!w.title) return `Webinar Session #${w.id}`;
    let t = w.title;
    t = t.replace(/\.[a-zA-Z0-9]+$/, '');
    t = t.replace(/\(.*GMT.*\)/i, '');
    t = t.replace(/-en-asr$/i, '');
    t = t.replace(/-Subtitle_transcript$/i, '');
    t = t.trim();
    return t;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === '/' && document.activeElement !== searchInputEl) {
      e.preventDefault();
      searchInputEl?.focus();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="library-container" role="main" aria-label="Webinar Campaigns Library">
  <!-- Top Hero Header -->
  <div class="library-hero-header mb-8">
    <div class="flex items-center justify-between gap-4 flex-wrap">
      <div>
        <div class="flex items-center gap-2 mb-1">
          <span class="apple-category-eyebrow">
            <i class="ti ti-sparkles mr-1"></i> Content Studio &bull; Multi-Series Engine
          </span>
        </div>
        <h1 class="library-main-title">Webinar Campaigns</h1>
        <p class="library-subtitle">
          Intelligent follow-up automation: transcript synthesis, actionable quotes, video cuts, and Listmonk broadcasts.
        </p>
      </div>
      <div class="flex items-center gap-3">
        <button class="btn-apple-primary" onclick={startNew}>
          <i class="ti ti-plus"></i>
          <span>New Webinar</span>
        </button>
      </div>
    </div>
  </div>

  <!-- Apple KPI Metric Overview Grid -->
  <section class="kpi-grid mb-8" aria-label="Campaign Metrics Overview">
    <!-- Stat 1: Total -->
    <div class="kpi-card glass-panel">
      <div class="kpi-icon-badge gold-glow">
        <i class="ti ti-video"></i>
      </div>
      <div class="kpi-meta">
        <span class="kpi-label">Total Sessions</span>
        <span class="kpi-number">{totalCount}</span>
        <span class="kpi-subtext">All Webinar Series</span>
      </div>
    </div>

    <!-- Stat 2: Sent -->
    <div class="kpi-card glass-panel">
      <div class="kpi-icon-badge green-glow">
        <i class="ti ti-send"></i>
      </div>
      <div class="kpi-meta">
        <span class="kpi-label">Broadcasts Sent</span>
        <span class="kpi-number">{sentCount}</span>
        <span class="kpi-subtext">Delivered via Listmonk</span>
      </div>
    </div>

    <!-- Stat 3: Staged -->
    <div class="kpi-card glass-panel">
      <div class="kpi-icon-badge blue-glow">
        <i class="ti ti-clock"></i>
      </div>
      <div class="kpi-meta">
        <span class="kpi-label">Staged Ready</span>
        <span class="kpi-number">{stagedCount}</span>
        <span class="kpi-subtext">Awaiting Approval</span>
      </div>
    </div>

    <!-- Stat 4: Drafts -->
    <div class="kpi-card glass-panel">
      <div class="kpi-icon-badge amber-glow">
        <i class="ti ti-edit"></i>
      </div>
      <div class="kpi-meta">
        <span class="kpi-label">Draft Sessions</span>
        <span class="kpi-number">{draftCount}</span>
        <span class="kpi-subtext">In-Progress Workflows</span>
      </div>
    </div>
  </section>

  <!-- Apple Floating Filter & Search Toolbar -->
  <div class="apple-toolbar glass-panel mb-8 flex items-center justify-between gap-4 flex-wrap">
    <!-- Left: Search Box -->
    <div class="apple-search-box flex-1 min-w-[240px]">
      <i class="ti ti-search search-icon"></i>
      <input
        bind:this={searchInputEl}
        type="text"
        bind:value={searchQuery}
        placeholder="Search webinars by title or keyword..."
        aria-label="Search webinars by title"
      />
      {#if searchQuery}
        <button
          type="button"
          class="clear-search-btn"
          onclick={() => (searchQuery = '')}
          title="Clear search"
          aria-label="Clear search input"
        >
          <i class="ti ti-x"></i>
        </button>
      {:else}
        <span class="search-kbd-hint">/</span>
      {/if}
    </div>

    <!-- Center: Apple Status Segmented Control -->
    <div class="apple-segmented-control" role="tablist" aria-label="Filter webinars by status">
      <button
        type="button"
        role="tab"
        aria-selected={filterStatus === 'all'}
        class="segment-btn {filterStatus === 'all' ? 'active' : ''}"
        onclick={() => (filterStatus = 'all')}
      >
        <span>All</span>
        <span class="segment-badge">{totalCount}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={filterStatus === 'draft'}
        class="segment-btn {filterStatus === 'draft' ? 'active' : ''}"
        onclick={() => (filterStatus = 'draft')}
      >
        <span>Drafts</span>
        <span class="segment-badge">{draftCount}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={filterStatus === 'staged'}
        class="segment-btn {filterStatus === 'staged' ? 'active' : ''}"
        onclick={() => (filterStatus = 'staged')}
      >
        <span>Staged</span>
        <span class="segment-badge">{stagedCount}</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={filterStatus === 'sent'}
        class="segment-btn {filterStatus === 'sent' ? 'active' : ''}"
        onclick={() => (filterStatus = 'sent')}
      >
        <span>Sent</span>
        <span class="segment-badge">{sentCount}</span>
      </button>
    </div>

    <!-- Right: Series Filter & Sort Dropdown & View Mode Switcher -->
    <div class="flex items-center gap-2">
      <!-- Series Dropdown -->
      <select bind:value={filterSeries} class="apple-select-input" aria-label="Filter by Series">
        <option value="all">All Series</option>
        <option value="MRG 1010">MRG 1010</option>
        <option value="MRG 2010">MRG 2010</option>
        <option value="MRG 3010">MRG 3010</option>
        <option value="MRG 4010">MRG 4010</option>
      </select>

      <!-- Sort Dropdown -->
      <select bind:value={sortBy} class="apple-select-input" aria-label="Sort webinars by">
        <option value="newest">Newest First</option>
        <option value="oldest">Oldest First</option>
        <option value="episode">Episode Number</option>
        <option value="title">Title (A-Z)</option>
      </select>

      <!-- View Switcher -->
      <div class="apple-view-toggle">
        <button
          type="button"
          class="view-toggle-btn {viewMode === 'grid' ? 'active' : ''}"
          onclick={() => (viewMode = 'grid')}
          title="Grid Card View"
          aria-label="Switch to Grid View"
        >
          <i class="ti ti-layout-grid"></i>
        </button>
        <button
          type="button"
          class="view-toggle-btn {viewMode === 'list' ? 'active' : ''}"
          onclick={() => (viewMode = 'list')}
          title="Compact List View"
          aria-label="Switch to List View"
        >
          <i class="ti ti-list"></i>
        </button>
      </div>
    </div>
  </div>

  <!-- Webinar Items Display -->
  {#if isLoading && $webinars.length === 0}
    <div class="webinar-grid">
      {#each [1, 2, 3, 4] as _}
        <div class="webinar-apple-card glass-panel animate-pulse p-6">
          <div class="flex items-center justify-between mb-4">
            <div class="h-5 w-24 bg-[rgba(255,255,255,0.08)] rounded-md"></div>
            <div class="h-5 w-20 bg-[rgba(255,255,255,0.08)] rounded-full"></div>
          </div>
          <div class="h-6 w-3/4 bg-[rgba(255,255,255,0.12)] rounded-md mb-3"></div>
          <div class="h-4 w-full bg-[rgba(255,255,255,0.06)] rounded-md mb-2"></div>
          <div class="h-4 w-2/3 bg-[rgba(255,255,255,0.06)] rounded-md mb-6"></div>
          <div class="flex items-center justify-between pt-4 border-t border-[var(--border-color)]">
            <div class="h-4 w-28 bg-[rgba(255,255,255,0.06)] rounded-md"></div>
            <div class="h-6 w-16 bg-[rgba(255,255,255,0.08)] rounded-md"></div>
          </div>
        </div>
      {/each}
    </div>
  {:else if filteredWebinars.length === 0}
    <div class="apple-empty-card glass-panel text-center py-16 px-6">
      <div class="empty-icon-circle mx-auto mb-4" aria-hidden="true">
        <i class="ti ti-folder-off"></i>
      </div>
      <h2 class="text-xl font-semibold mb-2 text-main">No Webinars Found</h2>
      <p class="text-dimmed text-sm mb-6 max-w-md mx-auto">
        {searchQuery ? `No recordings matched "${searchQuery}". Try adjusting your keywords or clearing the active filter.` : 'Get started by creating your first session or loading a sample transcript.'}
      </p>
      <button class="btn-apple-primary" onclick={startNew}>
        <i class="ti ti-plus"></i>
        <span>Create First Session</span>
      </button>
    </div>
  {:else if viewMode === 'grid'}
    <!-- Grid Cards Layout -->
    <div class="webinar-grid">
      {#each filteredWebinars as webinar (webinar.id)}
        {@const isSent = webinar.campaign_status === 'sent'}
        {@const isStaged = webinar.campaign_status === 'staged'}
        {@const quotesCount = (webinar as any).quotes?.length || 0}
        {@const videosCount = (webinar as any).video_recommendations?.length || 0}
        {@const epNum = getEpisodeDisplay(webinar)}
        
        <div
          class="webinar-apple-card glass-panel"
          onclick={() => selectWebinar(webinar)}
          onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && selectWebinar(webinar)}
          tabindex="0"
          role="button"
          aria-label={`Open workspace for ${webinar.title || 'Webinar session'}`}
        >
          <!-- Top Row: Series Code + Status Pill -->
          <div class="card-header-row flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <span class="series-pill">MRG 1010</span>
              <span class="episode-pill">Episode {epNum || '—'}</span>
            </div>

            <div class="flex items-center gap-2">
              {#if isSent}
                <span class="apple-badge badge-sent">
                  <span class="pulse-dot green"></span> Broadcast Sent
                </span>
              {:else if isStaged}
                <span class="apple-badge badge-staged">
                  <span class="pulse-dot blue"></span> Staged Ready
                </span>
              {:else}
                <span class="apple-badge badge-draft">
                  <span class="pulse-dot amber"></span> Draft
                </span>
              {/if}
            </div>
          </div>

          <!-- Title -->
          <h2 class="webinar-card-title text-main font-semibold mb-2" title={webinar.title}>
            {getCleanTitle(webinar)}
          </h2>

          <!-- Date Subtext -->
          <div class="webinar-date-row flex items-center gap-1.5 text-xs text-dimmed mb-4">
            <i class="ti ti-calendar"></i>
            <span>{formatDate(webinar.updated_at)}</span>
            {#if (webinar as any).email_subject}
              <span class="bullet-sep">&bull;</span>
              <span class="truncate max-w-[190px]" title={(webinar as any).email_subject}>{(webinar as any).email_subject}</span>
            {/if}
          </div>

          <!-- Feature Badges Strip -->
          <div class="card-features-strip flex items-center gap-2 mb-5">
            <span class="feature-chip" title="Actionable Quotes Extracted">
              <i class="ti ti-quote accent-gold"></i>
              <span>{quotesCount} Quotes</span>
            </span>

            <span class="feature-chip" title="Short-Form Video Highlights">
              <i class="ti ti-video accent-gold"></i>
              <span>{videosCount} Clips</span>
            </span>

            {#if (webinar as any).campaign_id}
              <span class="feature-chip staged-chip" title={`Staged in Listmonk Campaign #${(webinar as any).campaign_id}`}>
                <i class="ti ti-mail-check text-[var(--accent-green)]"></i>
                <span>Camp #{(webinar as any).campaign_id}</span>
              </span>
            {/if}
          </div>

          <!-- Card Footer Action -->
          <div class="card-footer-row flex items-center justify-between pt-3 border-t border-[var(--border-color)]">
            <span class="open-action-link flex items-center gap-1 text-sm font-semibold text-gold">
              <span>Open Workspace</span>
              <i class="ti ti-arrow-right open-arrow"></i>
            </span>

            <div class="flex items-center gap-1">
              <button
                type="button"
                class="card-action-btn"
                onclick={(e) => duplicateItem(webinar.id, e)}
                title="Duplicate session"
                aria-label="Duplicate session"
              >
                <i class="ti ti-copy"></i>
              </button>
              <button
                type="button"
                class="card-action-btn delete-btn"
                onclick={(e) => deleteItem(webinar.id, e)}
                title="Delete webinar"
                aria-label="Delete webinar"
              >
                <i class="ti ti-trash"></i>
              </button>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <!-- Compact macOS List / Table View -->
    <div class="apple-table-container glass-panel overflow-x-auto">
      <table class="apple-table w-full text-left text-sm">
        <thead>
          <tr>
            <th>Episode / Series</th>
            <th>Webinar Title</th>
            <th>Status</th>
            <th>Quotes</th>
            <th>Clips</th>
            <th>Date</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {#each filteredWebinars as webinar (webinar.id)}
            {@const isSent = webinar.campaign_status === 'sent'}
            {@const isStaged = webinar.campaign_status === 'staged'}
            {@const quotesCount = (webinar as any).quotes?.length || 0}
            {@const videosCount = (webinar as any).video_recommendations?.length || 0}
            {@const epNum = getEpisodeDisplay(webinar)}
            
            <tr
              class="apple-table-row cursor-pointer"
              onclick={() => selectWebinar(webinar)}
              tabindex="0"
              role="button"
              onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && selectWebinar(webinar)}
            >
              <td>
                <div class="flex items-center gap-1.5">
                  <span class="series-pill">MRG 1010</span>
                  <span class="episode-pill">Ep {epNum || '—'}</span>
                </div>
              </td>
              <td>
                <span class="font-semibold text-main block">{getCleanTitle(webinar)}</span>
                {#if (webinar as any).email_subject}
                  <span class="text-xs text-dimmed truncate block max-w-sm">{(webinar as any).email_subject}</span>
                {/if}
              </td>
              <td>
                {#if isSent}
                  <span class="apple-badge badge-sent">
                    <span class="pulse-dot green"></span> Sent
                  </span>
                {:else if isStaged}
                  <span class="apple-badge badge-staged">
                    <span class="pulse-dot blue"></span> Staged
                  </span>
                {:else}
                  <span class="apple-badge badge-draft">
                    <span class="pulse-dot amber"></span> Draft
                  </span>
                {/if}
              </td>
              <td>
                <span class="feature-chip"><i class="ti ti-quote accent-gold mr-1"></i> {quotesCount}</span>
              </td>
              <td>
                <span class="feature-chip"><i class="ti ti-video accent-gold mr-1"></i> {videosCount}</span>
              </td>
              <td class="text-dimmed text-xs">
                {formatDate(webinar.updated_at)}
              </td>
              <td class="text-right">
                <div class="flex items-center justify-end gap-1.5" role="group" aria-label="Webinar Actions">
                  <button
                    type="button"
                    class="btn-apple-secondary btn-tiny"
                    onclick={(e) => { e.stopPropagation(); selectWebinar(webinar); }}
                  >
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    class="card-action-btn"
                    onclick={(e) => duplicateItem(webinar.id, e)}
                    title="Duplicate session"
                  >
                    <i class="ti ti-copy"></i>
                  </button>
                  <button
                    type="button"
                    class="card-action-btn delete-btn"
                    onclick={(e) => deleteItem(webinar.id, e)}
                    title="Delete webinar"
                  >
                    <i class="ti ti-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

<style>
  .apple-select-input {
    background: var(--input-bg);
    border: 1px solid var(--border-color);
    color: var(--text-main);
    padding: 0.5rem 0.85rem;
    border-radius: var(--border-radius);
    font-size: 0.85rem;
    min-height: 38px;
    cursor: pointer;
    outline: none;
    transition: var(--transition-smooth);
  }
  .apple-select-input:focus {
    border-color: var(--gold-500);
  }
  .card-action-btn {
    width: 38px;
    height: 38px;
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-color);
    color: var(--text-dimmed);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: var(--transition-smooth);
    font-size: 1rem;
  }
  .card-action-btn:hover {
    color: var(--text-main);
    background: rgba(255, 255, 255, 0.12);
  }
  .card-action-btn.delete-btn:hover {
    color: var(--accent-red);
    background: rgba(255, 90, 90, 0.15);
    border-color: rgba(255, 90, 90, 0.3);
  }
  .btn-tiny {
    padding: 0.35rem 0.75rem;
    font-size: 0.75rem;
    min-height: 32px;
  }
</style>
