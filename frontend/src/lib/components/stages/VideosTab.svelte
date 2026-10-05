<script lang="ts">
  import { activeWebinar, showSpinner, hideSpinner } from '../../stores/webinar';
  import { api, showToast } from '../../api';

  let webinar = $derived($activeWebinar);
  let videos = $derived(webinar?.video_recommendations || []);
  let copiedHookIndex = $state<number | null>(null);

  function cleanTime(t: string | undefined): string {
    if (!t || t === 'N/A') return '';
    let clean = t.split('.')[0].split(',')[0].trim();
    if (clean.startsWith('00:') && clean.length > 5) {
      clean = clean.substring(3);
    }
    return clean;
  }

  function formatTimeDisplay(v: any): string {
    if (v.start_time && v.end_time && v.start_time !== 'N/A' && v.end_time !== 'N/A') {
      return `${cleanTime(v.start_time)} - ${cleanTime(v.end_time)}`;
    }
    if (v.timestamps) {
      const match = v.timestamps.match(/(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*(?:-->|-|to)\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)/);
      if (match) {
        return `${cleanTime(match[1])} - ${cleanTime(match[2])}`;
      }
      return v.timestamps;
    }
    return '00:00 - 01:00';
  }

  async function handleRegenerateVideos() {
    if (!webinar) return;

    showSpinner('Regenerating short-form video recommendations with Gemini AI...');
    try {
      const recs = await api.regenerateVideos(webinar.id);
      activeWebinar.update(w => (w ? { ...w, video_recommendations: recs } : null));
      showToast('success', 'Recommendations Updated', 'Extracted fresh video clip suggestions.');
    } catch (err: any) {
      showToast('error', 'Regeneration Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  async function handleCopyHook(hookText: string, idx: number) {
    try {
      await navigator.clipboard.writeText(hookText);
      copiedHookIndex = idx;
      showToast('info', 'Hook Copied', `Clip #${idx + 1} opening hook copied to clipboard.`);
      setTimeout(() => {
        if (copiedHookIndex === idx) copiedHookIndex = null;
      }, 2000);
    } catch {
      showToast('warning', 'Clipboard Error', 'Could not copy hook.');
    }
  }

  async function handleCopyAllClips() {
    if (videos.length === 0) return;
    const text = videos.map((v, i) => {
      const timeStr = formatTimeDisplay(v);
      const narrative = v.narrative_arc || v.target_takeaway || 'N/A';
      const action = v.action_point ? `\nAction: ${v.action_point}` : '';
      const visual = v.editing_tips || v.visual_hook || 'N/A';
      return `Clip #${i + 1}: ${v.title}\nTime: ${timeStr}\nHook: "${v.hook}"\nNarrative: ${narrative}${action}\nEditing/Visual Tips: ${visual}\n`;
    }).join('\n---\n\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('success', 'All Clips Copied', 'Formatted clip cue sheet copied to clipboard.');
    } catch {
      showToast('warning', 'Clipboard Error', 'Could not copy clips.');
    }
  }
</script>

<div class="videos-tab space-y-6" role="region" aria-label="Short-form video clip recommendations">
  <!-- Intro & KPI Card -->
  <div class="card glass-card p-6">
    <div class="flex items-center justify-between flex-wrap gap-4">
      <div>
        <div class="flex items-center gap-2 mb-1">
          <span class="apple-category-eyebrow">
            <i class="ti ti-video mr-1"></i> Short-Form Production &bull; 9:16 Vertical
          </span>
        </div>
        <h2 class="text-lg font-semibold text-main">Short-Form Video Highlights</h2>
        <p class="text-xs text-dimmed max-w-xl">
          High-retention 30-90 second vertical video moments extracted from transcript timestamps for Instagram Reels, YouTube Shorts, and TikTok.
        </p>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        {#if videos.length > 0}
          <button type="button" class="btn-apple-secondary btn-small" onclick={handleCopyAllClips} title="Copy all clip specs to clipboard">
            <i class="ti ti-copy mr-1"></i>
            <span>Copy All ({videos.length}) Cue Sheet</span>
          </button>
        {/if}
        <button type="button" class="btn-apple-secondary btn-small" onclick={handleRegenerateVideos}>
          <i class="ti ti-refresh mr-1"></i>
          <span>Extract New Cuts</span>
        </button>
      </div>
    </div>
  </div>

  <!-- Video Recommendations Grid -->
  {#if videos.length === 0}
    <div class="card glass-card p-12 text-center">
      <div class="modal-icon-badge mx-auto mb-3" aria-hidden="true">
        <i class="ti ti-video accent-gold text-2xl"></i>
      </div>
      <h3 class="text-base font-semibold text-main mb-1">No Video Clip Suggestions Yet</h3>
      <p class="text-xs text-dimmed mb-4">Click below to extract high-engagement vertical cuts from your transcript.</p>
      <button class="btn-apple-primary btn-small" onclick={handleRegenerateVideos}>
        <i class="ti ti-sparkles mr-1"></i>
        <span>Generate Suggestions</span>
      </button>
    </div>
  {:else}
    <div class="space-y-4">
      {#each videos as video, idx (idx)}
        <div class="card glass-card p-6 video-clip-card">
          <!-- Top Row: Title, Aspect Ratio Badge, Audio Timestamp -->
          <div class="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div class="flex items-center gap-2.5 flex-wrap">
              <span class="badge badge-gold font-mono text-xs">Clip #{idx + 1}</span>
              <span class="series-pill-mini">9:16 Vertical</span>
              <h3 class="text-base font-semibold text-main">{video.title}</h3>
            </div>

            <div class="flex items-center gap-2">
              <span class="badge badge-default font-mono text-xs" title="Video Start and End Time">
                <i class="ti ti-clock mr-1 text-[var(--gold-400)]"></i> {formatTimeDisplay(video)}
              </span>

              <button
                type="button"
                class="card-action-btn {copiedHookIndex === idx ? 'btn-copied' : ''}"
                onclick={() => handleCopyHook(video.hook, idx)}
                title={copiedHookIndex === idx ? 'Hook Copied!' : 'Copy hook text'}
                aria-label="Copy hook text for Clip #{idx + 1}"
              >
                <i class="ti {copiedHookIndex === idx ? 'ti-check text-[var(--accent-green)]' : 'ti-copy'}"></i>
              </button>
            </div>
          </div>

          <!-- Opening Hook Callout Box -->
          <div class="p-4 rounded-xl mb-4 bg-[rgba(0,0,0,0.25)] border border-[var(--border-color)]">
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-xs font-semibold text-[var(--gold-400)] uppercase tracking-wider flex items-center gap-1.5">
                <i class="ti ti-flame"></i> Opening Hook (First 3-5 Seconds)
              </span>
              <button
                type="button"
                class="text-[11px] btn-ghost text-dimmed hover:text-[var(--gold-400)] bg-transparent border-0 cursor-pointer flex items-center gap-1 transition-colors"
                onclick={() => handleCopyHook(video.hook, idx)}
              >
                <i class="ti ti-copy"></i>
                <span>Copy Hook</span>
              </button>
            </div>
            <p class="text-sm italic text-main leading-relaxed font-medium">
              &ldquo;{video.hook}&rdquo;
            </p>
          </div>

          <!-- Narrative Arc, Action Point & Visual Tips Grid -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <!-- Narrative Arc / Story Context -->
            <div class="p-4 rounded-xl bg-[rgba(0,0,0,0.18)] border border-[var(--border-color)] flex flex-col justify-between">
              <div>
                <span class="font-semibold text-[var(--gold-400)] block mb-1.5 flex items-center gap-1.5">
                  <i class="ti ti-book"></i> Story & Biblical Reality
                </span>
                <p class="text-dimmed leading-relaxed">
                  {video.narrative_arc || video.target_takeaway || 'High-resonance narrative exploring gospel truths.'}
                </p>
              </div>
            </div>

            <!-- Action Point -->
            <div class="p-4 rounded-xl bg-[rgba(0,0,0,0.18)] border border-[var(--border-color)] flex flex-col justify-between">
              <div>
                <span class="font-semibold text-[var(--gold-400)] block mb-1.5 flex items-center gap-1.5">
                  <i class="ti ti-target"></i> Actionable Step
                </span>
                <p class="text-dimmed leading-relaxed">
                  {video.action_point || 'Specific spiritual or practical micro-step for viewers.'}
                </p>
              </div>
            </div>

            <!-- Visual & Editing Direction -->
            <div class="p-4 rounded-xl bg-[rgba(0,0,0,0.18)] border border-[var(--border-color)] flex flex-col justify-between">
              <div>
                <span class="font-semibold text-[var(--gold-400)] block mb-1.5 flex items-center gap-1.5">
                  <i class="ti ti-wand"></i> Kinetic & Editing Tips
                </span>
                <p class="text-dimmed leading-relaxed">
                  {video.editing_tips || video.visual_hook || 'High-contrast kinetic captions and punch zooms on key phrases.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .series-pill-mini {
    background: rgba(197, 160, 89, 0.12);
    color: var(--gold-400);
    border: 1px solid rgba(197, 160, 89, 0.25);
    padding: 0.1rem 0.45rem;
    border-radius: 6px;
    font-family: var(--font-heading);
    font-size: 0.72rem;
    font-weight: 600;
  }
  .card-action-btn {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-color);
    color: var(--text-dimmed);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: var(--transition-smooth);
  }
  .card-action-btn:hover {
    color: var(--text-main);
    background: rgba(255, 255, 255, 0.12);
  }
</style>
