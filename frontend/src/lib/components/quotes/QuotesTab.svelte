<script lang="ts">
  import { activeWebinar, showSpinner, hideSpinner } from '../../stores/webinar';
  import { api, showToast } from '../../api';
  import QuotesBatchBar from './QuotesBatchBar.svelte';
  import QuoteCard from './QuoteCard.svelte';
  import QuoteStudioModal from './QuoteStudioModal.svelte';

  let quotes = $derived($activeWebinar?.quotes || []);
  let verbatimCount = $derived(quotes.filter(q => q.verbatim).length);
  let averageScore = $derived(
    quotes.length > 0
      ? Math.round(quotes.reduce((sum, q) => sum + (q.score || 0), 0) / quotes.length)
      : 0
  );

  async function handleRegenerateQuotes() {
    if (!$activeWebinar) return;

    showSpinner('Extracting another 10 actionable quotes with Gemini AI...');
    try {
      const candidateQuotes = await api.regenerateQuotes($activeWebinar.id);
      activeWebinar.update(w => (w ? { ...w, quotes: candidateQuotes } : null));
      showToast('success', 'Quotes Regenerated', 'Successfully extracted 10 new actionable quotes.');
    } catch (err: any) {
      showToast('error', 'Regeneration Failed', err.message);
    } finally {
      hideSpinner();
    }
  }
</script>

<div class="quotes-workspace-tab space-y-6" role="region" aria-label="Actionable Quotes Management">
  <!-- Quotes Intro & KPI Summary Card -->
  <div class="card glass-card p-6">
    <div class="flex items-center justify-between flex-wrap gap-4">
      <div>
        
        <h2 class="text-lg font-semibold text-main">10 Actionable Quotes</h2>
        <p class="text-xs text-dimmed max-w-xl">
          Extracted verbatim and scored against the original audio transcript. 100% score indicates exact transcript fidelity for graphic card overlays.
        </p>
      </div>

      <div class="flex items-center gap-3 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="badge {verbatimCount >= 8 ? 'badge-success' : 'badge-gold'} font-mono text-xs">
            <i class="ti ti-circle-check mr-1"></i> {verbatimCount}/{quotes.length} Verified ({averageScore}% Avg Match)
          </span>
        </div>

        <button type="button" class="btn-apple-secondary btn-small" onclick={handleRegenerateQuotes}>
          <i class="ti ti-refresh"></i>
          <span>Extract Another 10 Quotes</span>
        </button>
      </div>
    </div>
  </div>

  <!-- Selective Batch Toolbar (Sticky Floating Pill) -->
  {#if quotes.length > 0}
    <QuotesBatchBar {quotes} />
  {/if}

  <!-- Quotes Grid -->
  {#if quotes.length > 0}
    <div class="quotes-grid grid grid-cols-1 md:grid-cols-2 gap-4">
      {#each quotes as quote, idx (quote.id || idx)}
        <QuoteCard {quote} index={idx} />
      {/each}
    </div>
  {:else}
    <div class="card glass-card p-12 text-center">
      <div class="modal-icon-badge mx-auto mb-3" aria-hidden="true">
        <i class="ti ti-quote text-2xl accent-gold"></i>
      </div>
      <h3 class="text-base font-semibold text-main mb-1">No Quotes Generated Yet</h3>
      <p class="text-xs text-dimmed mb-4">Run the clarification stage or extract quotes from your transcript.</p>
      <button class="btn-apple-primary btn-small" onclick={handleRegenerateQuotes}>
        <i class="ti ti-sparkles"></i>
        <span>Extract 10 Quotes</span>
      </button>
    </div>
  {/if}

  <!-- Quote Studio Modal -->
  <QuoteStudioModal />
</div>
