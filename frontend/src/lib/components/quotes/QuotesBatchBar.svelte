<script lang="ts">
  import {
    selectedQuoteIndices,
    toggleSelectAll,
    selectVerbatimQuotes,
    openStudio,
    downloadBatchQuotesZip,
    copySelectedQuotesText
  } from '../../stores/quotes';
  import type { QuoteItem } from '../../api';

  interface Props {
    quotes: QuoteItem[];
  }

  let { quotes }: Props = $props();

  let selectedCount = $derived($selectedQuoteIndices.size);
  let totalCount = $derived(quotes.length);
  let verbatimCount = $derived(quotes.filter(q => q.verbatim).length);
  let allSelected = $derived(selectedCount > 0 && selectedCount === totalCount);
  let isIndeterminate = $derived(selectedCount > 0 && selectedCount < totalCount);

  function handleBatchOpenStudio() {
    if (selectedCount === 0) return;
    const firstIdx = Array.from($selectedQuoteIndices).sort((a, b) => a - b)[0];
    openStudio(firstIdx);
  }

  function handleClearSelection() {
    selectedQuoteIndices.set(new Set());
  }
</script>

<div class="quotes-batch-bar card glass-card p-3 mb-4 sticky top-20 z-40" role="region" aria-label="Quote batch selection and actions">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <!-- Left: Selection Toggles -->
    <div class="flex items-center gap-3 flex-wrap">
      <label class="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          class="styled-checkbox"
          checked={allSelected}
          indeterminate={isIndeterminate}
          onchange={() => toggleSelectAll(totalCount)}
          aria-label="Select all quotes"
        />
        <span class="text-sm font-semibold text-main">Select All ({totalCount})</span>
      </label>

      {#if verbatimCount > 0 && verbatimCount < totalCount}
        <button
          type="button"
          class="btn-apple-secondary btn-tiny"
          onclick={() => selectVerbatimQuotes(quotes)}
          title="Select only quotes verified as 100% verbatim against transcript"
        >
          <i class="ti ti-circle-check text-[var(--accent-green)] mr-1"></i>
          <span>Select Verbatim ({verbatimCount})</span>
        </button>
      {/if}

      {#if selectedCount > 0}
        <button
          type="button"
          class="btn-apple-secondary btn-tiny text-dimmed hover:text-main"
          onclick={handleClearSelection}
          title="Clear active selection"
        >
          <i class="ti ti-x mr-1"></i>
          <span>Clear ({selectedCount})</span>
        </button>
      {/if}

      <span class="badge {selectedCount > 0 ? 'badge-gold' : 'badge-default'} font-mono text-xs">
        {selectedCount} of {totalCount} selected
      </span>
    </div>

    <!-- Right: Batch Actions -->
    <div class="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        class="btn-apple-secondary btn-small"
        disabled={selectedCount === 0}
        onclick={() => copySelectedQuotesText(quotes)}
        title="Copy selected quotes as formatted text to clipboard"
      >
        <i class="ti ti-copy mr-1"></i>
        <span>Copy Selected Text</span>
      </button>

      <button
        type="button"
        class="btn-apple-secondary btn-small"
        disabled={selectedCount === 0}
        onclick={handleBatchOpenStudio}
        title="Open Graphic Studio starting with selected quotes"
      >
        <i class="ti ti-photo-edit mr-1"></i>
        <span>Design Studio</span>
      </button>

      <button
        type="button"
        class="btn-apple-primary btn-small"
        disabled={selectedCount === 0}
        onclick={() => downloadBatchQuotesZip(quotes)}
        title="Generate ZIP package containing all high-res 1024x1024 quote PNGs"
      >
        <i class="ti ti-file-zip mr-1"></i>
        <span>Download Selected ({selectedCount}) as ZIP</span>
      </button>
    </div>
  </div>
</div>
