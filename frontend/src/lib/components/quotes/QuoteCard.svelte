<script lang="ts">
  import { selectedQuoteIndices, toggleQuoteSelection, openStudio, downloadSingleQuotePng, copyQuoteImageToClipboard } from '../../stores/quotes';
  import { showToast, type QuoteItem } from '../../api';

  interface Props {
    quote: QuoteItem;
    index: number;
  }

  let { quote, index }: Props = $props();

  let isSelected = $derived($selectedQuoteIndices.has(index));
  let displayText = $derived(quote.custom_quote !== undefined ? quote.custom_quote : quote.quote);
  let isCopiedText = $state<boolean>(false);
  let isCopyingImage = $state<boolean>(false);

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(displayText || '');
      isCopiedText = true;
      showToast('info', 'Text Copied', `Quote #${index + 1} text copied to clipboard.`);
      setTimeout(() => {
        isCopiedText = false;
      }, 2000);
    } catch {
      showToast('warning', 'Clipboard Error', 'Could not copy quote text.');
    }
  }

  async function handleQuickCopyImage() {
    isCopyingImage = true;
    try {
      const ok = await copyQuoteImageToClipboard(quote);
      if (ok) {
        showToast('success', 'Image Copied', `Quote #${index + 1} PNG graphic copied to clipboard.`);
      } else {
        showToast('warning', 'Clipboard Restricted', 'Browser permissions prevented direct copying. Use Download button.');
      }
    } catch (err: any) {
      showToast('error', 'Copy Failed', err.message);
    } finally {
      isCopyingImage = false;
    }
  }
</script>

<div
  class="quote-card card glass-card p-5 flex flex-col justify-between {isSelected ? 'selected-card-glow' : ''}"
  id="quote-card-{index}"
  role="region"
  aria-label={`Quote #${index + 1}`}
>
  <div>
    <!-- Top Row: Selection Checkbox + Audio Timestamp + Verbatim Score -->
    <div class="quote-card-top-row flex items-center justify-between mb-3.5">
      <label class="flex items-center gap-2 cursor-pointer" title="Select quote for batch export">
        <input
          type="checkbox"
          class="styled-checkbox"
          checked={isSelected}
          onchange={() => toggleQuoteSelection(index)}
          aria-label={`Select quote #${index + 1}`}
        />
        <span class="text-xs font-mono font-semibold text-[var(--gold-400)]">QUOTE #{index + 1}</span>
      </label>

      <div class="flex items-center gap-2">
        <span class="quote-time-chip flex items-center gap-1 text-[11px] font-mono text-dimmed px-2 py-0.5 rounded-md bg-[rgba(0,0,0,0.25)] border border-[var(--border-color)]" title="Timestamp in recording">
          <i class="ti ti-clock"></i>
          <span>{quote.start_time && quote.end_time ? `${quote.start_time.split('.')[0]} - ${quote.end_time.split('.')[0]}` : 'N/A'}</span>
        </span>
        <span class="badge {quote.verbatim ? 'badge-success' : 'badge-gold'} text-xs">
          <i class="ti {quote.verbatim ? 'ti-circle-check' : 'ti-alert-triangle'} mr-1"></i>
          {quote.verbatim ? 'Verbatim' : 'Paraphrased'} ({quote.score}%)
        </span>
      </div>
    </div>

    <!-- Quote Speech Bubble Preview Card -->
    <div class="quote-preview-bubble p-4 rounded-xl mb-4 bg-[rgba(0,0,0,0.22)] border border-[var(--border-color)] relative">
      <i class="ti ti-quote quote-watermark" aria-hidden="true"></i>
      <blockquote class="quote-text text-sm font-medium text-main leading-relaxed relative z-10 italic">
        &ldquo;{displayText}&rdquo;
      </blockquote>
    </div>
  </div>

  <!-- Bottom Actions -->
  <div class="quote-card-bottom-actions flex items-center justify-between pt-3 border-t border-[var(--border-color)]">
    <button
      type="button"
      class="btn-apple-secondary btn-small"
      onclick={() => openStudio(index)}
      title="Open full-featured graphic designer"
    >
      <i class="ti ti-photo-edit mr-1"></i>
      <span>Design Studio</span>
    </button>

    <div class="flex items-center gap-1.5">
      <button
        type="button"
        class="card-action-btn {isCopiedText ? 'btn-copied' : ''}"
        onclick={handleCopyText}
        title={isCopiedText ? 'Copied!' : 'Copy quote text'}
        aria-label="Copy quote text"
      >
        <i class="ti {isCopiedText ? 'ti-check text-[var(--accent-green)]' : 'ti-copy'}"></i>
      </button>

      <button
        type="button"
        class="card-action-btn"
        onclick={handleQuickCopyImage}
        disabled={isCopyingImage}
        title="Copy rendered PNG image to clipboard"
        aria-label="Copy PNG image to clipboard"
      >
        <i class="ti {isCopyingImage ? 'ti-loader animate-spin' : 'ti-photo-share'}"></i>
      </button>

      <button
        type="button"
        class="card-action-btn"
        onclick={() => downloadSingleQuotePng(quote, index)}
        title="Download high-res PNG (1024x1024)"
        aria-label="Download PNG image"
      >
        <i class="ti ti-download"></i>
      </button>
    </div>
  </div>
</div>

<style>
  .selected-card-glow {
    border-color: rgba(197, 160, 89, 0.45) !important;
    box-shadow: 0 0 20px rgba(197, 160, 89, 0.15) !important;
    background: rgba(28, 46, 35, 0.9) !important;
  }
  .quote-watermark {
    position: absolute;
    top: 8px;
    right: 12px;
    font-size: 2.2rem;
    color: rgba(197, 160, 89, 0.12);
    pointer-events: none;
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
