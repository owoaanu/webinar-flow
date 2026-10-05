<script lang="ts">
  import { onMount } from 'svelte';
  import {
    isStudioOpen,
    activeStudioQuoteIndex,
    ensureTemplateLoaded,
    drawQuoteCard,
    downloadSingleQuotePng,
    copyQuoteImageToClipboard,
    QUOTE_PRESETS,
    getFormattedEpisode,
    getWrappedLines,
    closeStudio,
    type QuoteStylePreset
  } from '../../stores/quotes';
  import { activeWebinar, showSpinner, hideSpinner } from '../../stores/webinar';
  import { api, showToast, type QuoteItem } from '../../api';

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let templateImg = $state<HTMLImageElement | null>(null);

  // Local form state for active quote
  let quoteText = $state<string>('');
  let fontSize = $state<number>(32);
  let lineHeight = $state<number>(1.45);
  let textAlign = $state<'left' | 'center' | 'right'>('center');
  let fontWeight = $state<string>('500');
  let fontStyle = $state<string>('normal');
  let fontFamily = $state<string>('Montserrat');
  let episodeLabel = $state<string>('');
  let seriesCode = $state<string>('MRG 1010');
  let title = $state<string>('');
  let showBottomMeta = $state<boolean>(true);
  let episodeFontSize = $state<number>(30);
  let titleFontSize = $state<number>(34);

  // Simplified UI states
  let showCardDetails = $state<boolean>(false);
  let activePresetId = $state<string>('default-clean');
  let zoomMode = $state<'fit' | '100'>('fit');
  let isCopyingImage = $state<boolean>(false);

  let quotes = $derived($activeWebinar?.quotes || []);
  let currentQuote = $derived(quotes[$activeStudioQuoteIndex] || null);

  let lastLoadedIndex = -1;
  let wasStudioOpen = false;

  // When modal opens or active quote changes, load values once
  $effect(() => {
    const open = $isStudioOpen;
    const idx = $activeStudioQuoteIndex;
    const q = quotes[idx];

    if (open && (open !== wasStudioOpen || idx !== lastLoadedIndex)) {
      wasStudioOpen = open;
      lastLoadedIndex = idx;
      if (q) {
        loadQuoteIntoState(q);
      }
    } else if (!open) {
      wasStudioOpen = false;
      lastLoadedIndex = -1;
    }
  });

  onMount(async () => {
    try {
      templateImg = await ensureTemplateLoaded();
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready;
      }
      if ($isStudioOpen) {
        renderCanvas();
      }
    } catch (err) {
      console.error(err);
    }
  });

  function loadQuoteIntoState(q: QuoteItem) {
    const initialText = q.custom_quote !== undefined ? q.custom_quote : (q.quote || '');
    const initialSize = Number(q.font_size) || 32;
    const initialLineH = q.line_height || 1.45;
    const initialAlign = q.text_align || 'center';
    const initialWeight = q.font_weight || '500';
    const initialStyle = q.font_style || 'normal';
    const initialFamily = q.font_family || 'Montserrat';
    const initialEp = q.custom_episode || getFormattedEpisode($activeWebinar?.episode_number);
    const initialSeries = q.custom_series || 'MRG 1010';
    const initialTitle = q.custom_title || $activeWebinar?.title || "Don't Ignore Red Flags";
    const initialEpSize = Number((q as any).episode_font_size) || 30;
    const initialTitleSize = Number((q as any).title_font_size) || 34;

    quoteText = initialText;
    fontSize = initialSize;
    lineHeight = initialLineH;
    textAlign = initialAlign;
    fontWeight = initialWeight;
    fontStyle = initialStyle;
    fontFamily = initialFamily;
    episodeLabel = initialEp;
    seriesCode = initialSeries;
    title = initialTitle;
    episodeFontSize = initialEpSize;
    titleFontSize = initialTitleSize;

    const match = QUOTE_PRESETS.find(
      p => p.fontSize === initialSize && p.fontFamily === initialFamily && p.fontWeight === initialWeight
    );
    activePresetId = match ? match.id : '';

    renderCanvas();
  }

  // Reactive redraw whenever state changes (fast 60fps synchronous 2D drawing)
  $effect(() => {
    const _t = quoteText;
    const _s = fontSize;
    const _lh = lineHeight;
    const _a = textAlign;
    const _w = fontWeight;
    const _fs = fontStyle;
    const _ff = fontFamily;
    const _ep = episodeLabel;
    const _sc = seriesCode;
    const _ti = title;
    const _bm = showBottomMeta;
    const _efs = episodeFontSize;
    const _tfs = titleFontSize;
    const _open = $isStudioOpen;

    if (_open && canvasEl && templateImg) {
      renderCanvas();
    }
  });

  function renderCanvas() {
    if (!canvasEl || !templateImg || !currentQuote) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    drawQuoteCard(ctx, templateImg, currentQuote, {
      text: quoteText,
      fontSize: Number(fontSize),
      lineHeight,
      textAlign,
      fontWeight,
      fontStyle,
      fontFamily,
      episodeLabel,
      seriesCode,
      title,
      showBottomMeta,
      episodeFontSize: Number(episodeFontSize),
      titleFontSize: Number(titleFontSize)
    });
  }

  function commitStateToQuote() {
    if (!$activeWebinar || !currentQuote) return;
    const idx = $activeStudioQuoteIndex;
    const updatedQuotes = [...quotes];

    updatedQuotes[idx] = {
      ...updatedQuotes[idx],
      custom_quote: quoteText,
      font_size: Number(fontSize),
      lineHeight: lineHeight,
      text_align: textAlign,
      font_weight: fontWeight,
      font_style: fontStyle,
      font_family: fontFamily,
      custom_episode: episodeLabel,
      custom_series: seriesCode,
      custom_title: title,
      episode_font_size: Number(episodeFontSize),
      title_font_size: Number(titleFontSize)
    };

    activeWebinar.update(w => (w ? { ...w, quotes: updatedQuotes } : null));
  }

  function navigateQuote(direction: number) {
    commitStateToQuote();
    const newIdx = $activeStudioQuoteIndex + direction;
    if (newIdx >= 0 && newIdx < quotes.length) {
      activeStudioQuoteIndex.set(newIdx);
    }
  }

  function applyPreset(preset: QuoteStylePreset) {
    fontSize = Number(preset.fontSize);
    lineHeight = preset.lineHeight;
    fontWeight = preset.fontWeight;
    fontStyle = preset.fontStyle;
    fontFamily = preset.fontFamily;
    textAlign = preset.textAlign;
    activePresetId = preset.id;
    renderCanvas();
    showToast('info', 'Style Applied', `Switched to "${preset.name}".`);
  }

  function autoFit() {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const boxWidth = 664;
    const boxHeight = 360;
    let optimal = 24;

    for (let testSize = 48; testSize >= 18; testSize -= 1) {
      ctx.font = `${fontStyle} ${fontWeight} ${testSize}px ${fontFamily}, sans-serif`;
      const lines = getWrappedLines(ctx, quoteText.trim(), boxWidth);
      const totalH = lines.length * (testSize * lineHeight);
      if (totalH <= boxHeight) {
        optimal = testSize;
        break;
      }
    }

    fontSize = Number(optimal);
    activePresetId = '';
    renderCanvas();
    showToast('info', 'Auto-Fit Applied', `Optimal text size: ${optimal} pt`);
  }

  function handleFontSizeChange(e: Event) {
    const val = Number((e.target as HTMLInputElement).value);
    if (!isNaN(val)) {
      fontSize = val;
      activePresetId = '';
      renderCanvas();
    }
  }

  function stepFontSize(delta: number) {
    fontSize = Math.max(16, Math.min(54, Number(fontSize) + delta));
    activePresetId = '';
    renderCanvas();
  }

  function resetDefaults() {
    if (!currentQuote) return;
    quoteText = currentQuote.quote || '';
    fontSize = 32;
    lineHeight = 1.45;
    textAlign = 'center';
    fontWeight = '500';
    fontStyle = 'normal';
    fontFamily = 'Montserrat';
    episodeLabel = getFormattedEpisode($activeWebinar?.episode_number);
    seriesCode = 'MRG 1010';
    title = $activeWebinar?.title || "Don't Ignore Red Flags";
    showBottomMeta = true;
    episodeFontSize = 30;
    titleFontSize = 34;
    activePresetId = 'default-clean';
    showToast('info', 'Reset', 'Formatting reset to brand defaults.');
  }

  async function saveToDatabase() {
    if (!$activeWebinar) return;
    commitStateToQuote();

    showSpinner('Saving quote customizations...');
    try {
      const current = $activeWebinar;
      await api.updateWebinar(current.id, { quotes: current.quotes });
      showToast('success', 'Saved', 'Customizations saved successfully.');
    } catch (err: any) {
      showToast('error', 'Save Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  async function handleDownload() {
    if (!currentQuote) return;
    commitStateToQuote();
    await downloadSingleQuotePng(currentQuote, $activeStudioQuoteIndex, {
      text: quoteText,
      fontSize: Number(fontSize),
      lineHeight,
      textAlign,
      fontWeight,
      fontStyle,
      fontFamily,
      episodeLabel,
      seriesCode,
      title,
      showBottomMeta,
      episodeFontSize: Number(episodeFontSize),
      titleFontSize: Number(titleFontSize)
    });
  }

  async function handleCopyImage() {
    if (!currentQuote) return;
    commitStateToQuote();
    isCopyingImage = true;
    try {
      const success = await copyQuoteImageToClipboard(currentQuote, {
        text: quoteText,
        fontSize: Number(fontSize),
        lineHeight,
        textAlign,
        fontWeight,
        fontStyle,
        fontFamily,
        episodeLabel,
        seriesCode,
        title,
        showBottomMeta,
        episodeFontSize: Number(episodeFontSize),
        titleFontSize: Number(titleFontSize)
      });
      if (success) {
        showToast('success', 'Image Copied!', 'Graphic copied to clipboard as PNG.');
      } else {
        showToast('warning', 'Clipboard Restricted', 'Browser permissions prevented image copy. Use Download PNG.');
      }
    } catch (err: any) {
      showToast('error', 'Copy Failed', err.message || 'Could not copy image.');
    } finally {
      isCopyingImage = false;
    }
  }

  function handleClose() {
    commitStateToQuote();
    closeStudio();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!$isStudioOpen) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      handleClose();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveToDatabase();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleDownload();
      return;
    }

    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateQuote(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateQuote(1);
      }
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if $isStudioOpen}
  <div
    class="modal-overlay flex items-center justify-center p-3 sm:p-5"
    onclick={(e) => e.target === e.currentTarget && handleClose()}
    onkeydown={(e) => e.key === 'Escape' && handleClose()}
    role="dialog"
    aria-modal="true"
    aria-labelledby="quote-studio-title"
    tabindex="-1"
  >
    <div class="modal-card quote-studio-modal-card">
      <!-- Header: Clean Apple-style Bar -->
      <div class="modal-header px-5 py-3.5 flex items-center justify-between bg-[rgba(15,28,20,0.85)] backdrop-blur-2xl border-b border-[var(--border-color)]">
        <!-- Title & Series Code -->
        <div class="flex items-center gap-3">
          <div class="w-8 h-8 rounded-lg bg-[rgba(197,160,89,0.15)] text-[var(--gold-400)] flex items-center justify-center text-sm font-semibold">
            <i class="ti ti-photo-edit"></i>
          </div>
          <div>
            <h2 id="quote-studio-title" class="text-sm font-semibold text-main flex items-center gap-2">
              <span>Graphic Studio</span>
              <span class="series-pill-mini">{seriesCode}</span>
            </h2>
            <p class="text-[11px] text-dimmed">High-Resolution Social Media Card (1024 &times; 1024)</p>
          </div>
        </div>

        <!-- Carousel Stepper Navigation -->
        <div class="flex items-center gap-3">
          <div class="apple-view-toggle" role="group" aria-label="Quote carousel">
            <button
              type="button"
              class="view-toggle-btn px-2 py-1 text-xs"
              onclick={() => navigateQuote(-1)}
              disabled={$activeStudioQuoteIndex === 0}
              title="Previous Quote (← Left Arrow)"
              aria-label="Previous Quote"
              id="btn-prev-quote"
            >
              <i class="ti ti-chevron-left"></i>
            </button>
            <span class="text-xs font-mono font-medium px-2 text-main">
              {$activeStudioQuoteIndex + 1} <span class="text-dimmed font-normal">of</span> {quotes.length}
            </span>
            <button
              type="button"
              class="view-toggle-btn px-2 py-1 text-xs"
              onclick={() => navigateQuote(1)}
              disabled={$activeStudioQuoteIndex === quotes.length - 1}
              title="Next Quote (→ Right Arrow)"
              aria-label="Next Quote"
              id="btn-next-quote"
            >
              <i class="ti ti-chevron-right"></i>
            </button>
          </div>

          <!-- Close Icon -->
          <button
            type="button"
            class="btn-icon-apple w-8 h-8 rounded-full"
            onclick={handleClose}
            title="Close Studio (Esc)"
            aria-label="Close modal"
            id="btn-modal-close-x"
          >
            <i class="ti ti-x"></i>
          </button>
        </div>
      </div>

      <!-- Modal Body: Two-Column Studio Layout -->
      <div class="modal-body quote-studio-body">
        <!-- LEFT COLUMN: Live Canvas Preview Stage -->
        <div class="quote-studio-preview-col" role="region" aria-label="Graphic preview stage">
          <div class="w-full">
            <!-- Viewport Top Bar -->
            <div class="flex items-center justify-between mb-2.5">
              <span class="text-xs font-medium text-dimmed flex items-center gap-1.5">
                <i class="ti ti-eye text-[var(--gold-400)]"></i>
                <span>Live Card Preview</span>
              </span>

              <div class="flex items-center gap-2">
                <div class="apple-view-toggle text-xs" role="group" aria-label="Canvas zoom level">
                  <button
                    type="button"
                    class="view-toggle-btn px-2 py-0.5 text-xs {zoomMode === 'fit' ? 'active' : ''}"
                    onclick={() => (zoomMode = 'fit')}
                    title="Fit to window"
                  >
                    Fit
                  </button>
                  <button
                    type="button"
                    class="view-toggle-btn px-2 py-0.5 text-xs {zoomMode === '100' ? 'active' : ''}"
                    onclick={() => (zoomMode = '100')}
                    title="Actual 100% resolution"
                  >
                    100%
                  </button>
                </div>
              </div>
            </div>

            <!-- Canvas Viewport Pedestal -->
            <div class="studio-canvas-viewport">
              <div class="ambient-pedestal-glow" aria-hidden="true"></div>
              <div class="studio-canvas-wrapper zoom-{zoomMode}">
                <canvas
                  bind:this={canvasEl}
                  width="1024"
                  height="1024"
                  aria-label="Quote graphic canvas render"
                ></canvas>
              </div>
            </div>
          </div>

          <!-- Bottom Quality Indicators -->
          <div class="flex items-center justify-between text-xs text-dimmed mt-2 pt-2 border-t border-[var(--border-color)] w-full">
            <span class="font-mono text-[11px] flex items-center gap-1.5 text-dimmed">
              <i class="ti ti-badge-hd text-[var(--gold-400)]"></i>
              <span>1024 &times; 1024 &bull; High-DPI PNG</span>
            </span>

            {#if currentQuote?.verbatim}
              <span class="badge badge-success text-[11px] font-medium">
                <i class="ti ti-circle-check mr-1"></i> Verbatim ({currentQuote.score}%)
              </span>
            {:else if currentQuote}
              <span class="badge badge-gold text-[11px] font-medium">
                <i class="ti ti-sparkles mr-1"></i> Paraphrased ({currentQuote.score || 0}%)
              </span>
            {/if}
          </div>
        </div>

        <!-- RIGHT COLUMN: Unified Minimalist Inspector -->
        <div class="quote-studio-controls-col" role="region" aria-label="Formatting controls">
          <!-- 1. QUOTE CONTENT (Directly Accessible) -->
          <div class="control-card p-3.5 rounded-xl bg-[rgba(255,255,255,0.03)] border border-[var(--border-color)]">
            <div class="flex items-center justify-between mb-1.5">
              <label for="studio-quote-text" class="text-xs font-semibold text-main flex items-center gap-1.5">
                <i class="ti ti-quote text-[var(--gold-400)]"></i>
                <span>Quote Text</span>
              </label>
              <span class="text-[11px] font-mono text-dimmed">{quoteText.length} chars</span>
            </div>
            <textarea
              id="studio-quote-text"
              class="studio-textarea w-full text-xs font-medium leading-relaxed resize-none p-2.5 rounded-lg bg-[rgba(0,0,0,0.3)] border border-[rgba(255,255,255,0.08)] text-main focus:border-[var(--gold-400)] focus:outline-none"
              rows="3"
              bind:value={quoteText}
              placeholder="Type or paste quote text here..."
            ></textarea>
          </div>

          <!-- 2. TEXT SIZE & APPEARANCE (The Centerpiece Slider & Buttons) -->
          <div class="control-card p-4 rounded-xl bg-[rgba(255,255,255,0.03)] border border-[var(--border-color)] space-y-3.5">
            <!-- Font Size Slider & Steppers -->
            <div>
              <div class="flex items-center justify-between text-xs mb-2">
                <span class="font-semibold text-main flex items-center gap-1.5">
                  <i class="ti ti-typography text-[var(--gold-400)]"></i>
                  <span>Text Size</span>
                </span>
                <div class="flex items-center gap-2">
                  <span class="font-mono text-xs font-semibold text-[var(--gold-400)] px-2 py-0.5 rounded bg-[rgba(197,160,89,0.12)] border border-[rgba(197,160,89,0.25)]">
                    {fontSize} pt
                  </span>
                </div>
              </div>

              <!-- Slider with minus/plus steppers -->
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  class="btn-stepper"
                  onclick={() => stepFontSize(-2)}
                  disabled={fontSize <= 16}
                  title="Decrease font size by 2 pt"
                  aria-label="Decrease text size"
                  id="btn-font-minus"
                >
                  <i class="ti ti-minus"></i>
                </button>

                <input
                  id="studio-fontsize-slider"
                  type="range"
                  min="16"
                  max="54"
                  step="1"
                  bind:value={fontSize}
                  oninput={handleFontSizeChange}
                  class="apple-studio-slider flex-1"
                  aria-label="Font size slider"
                />

                <button
                  type="button"
                  class="btn-stepper"
                  onclick={() => stepFontSize(2)}
                  disabled={fontSize >= 54}
                  title="Increase font size by 2 pt"
                  aria-label="Increase text size"
                  id="btn-font-plus"
                >
                  <i class="ti ti-plus"></i>
                </button>
              </div>

              <!-- Magical Auto-Fit Button -->
              <button
                type="button"
                class="btn-apple-secondary w-full justify-center mt-2.5 py-1.5 text-xs text-[var(--gold-400)] hover:text-white"
                onclick={autoFit}
                title="Automatically calculate best font size for speech bubble"
                id="btn-auto-fit"
              >
                <i class="ti ti-sparkles mr-1"></i>
                <span>Auto-Fit to Card</span>
              </button>
            </div>

            <!-- Quick Typography Style Pills -->
            <div>
              <span class="text-[11px] font-medium text-dimmed block mb-1.5">Preset Styles</span>
              <div class="preset-pills-grid">
                {#each QUOTE_PRESETS as preset}
                  <button
                    type="button"
                    class="preset-pill-btn px-2.5 py-1.5 rounded-lg border text-left transition-all {activePresetId === preset.id ? 'active-preset' : 'bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.08)] hover:border-[rgba(197,160,89,0.3)]'}"
                    onclick={() => applyPreset(preset)}
                    title={preset.description}
                  >
                    <span class="text-xs font-semibold text-main block">{preset.name}</span>
                    <span class="text-[10px] text-dimmed block">{preset.fontFamily}</span>
                  </button>
                {/each}
              </div>
            </div>

            <!-- Alignment & Emphasis Control Row -->
            <div class="flex items-center justify-between gap-3 pt-1 border-t border-[rgba(255,255,255,0.06)]">
              <!-- Alignment Segmented Pill -->
              <div class="apple-view-toggle" role="group" aria-label="Text alignment">
                <button
                  type="button"
                  class="view-toggle-btn px-2.5 py-1 text-xs {textAlign === 'left' ? 'active' : ''}"
                  onclick={() => { textAlign = 'left'; activePresetId = ''; }}
                  title="Align Left"
                  aria-label="Align text left"
                >
                  <i class="ti ti-align-left"></i>
                </button>
                <button
                  type="button"
                  class="view-toggle-btn px-2.5 py-1 text-xs {textAlign === 'center' ? 'active' : ''}"
                  onclick={() => { textAlign = 'center'; activePresetId = ''; }}
                  title="Align Center"
                  aria-label="Align text center"
                >
                  <i class="ti ti-align-center"></i>
                </button>
                <button
                  type="button"
                  class="view-toggle-btn px-2.5 py-1 text-xs {textAlign === 'right' ? 'active' : ''}"
                  onclick={() => { textAlign = 'right'; activePresetId = ''; }}
                  title="Align Right"
                  aria-label="Align text right"
                >
                  <i class="ti ti-align-right"></i>
                </button>
              </div>

              <!-- Weight & Italic Toggles -->
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="btn-stepper {fontWeight === '600' || fontWeight === '700' ? 'active-btn' : ''}"
                  onclick={() => { fontWeight = fontWeight === '600' ? '500' : '600'; activePresetId = ''; }}
                  title="Toggle Bold"
                  aria-label="Toggle bold emphasis"
                >
                  <i class="ti ti-bold"></i>
                </button>
                <button
                  type="button"
                  class="btn-stepper {fontStyle === 'italic' ? 'active-btn' : ''}"
                  onclick={() => { fontStyle = fontStyle === 'italic' ? 'normal' : 'italic'; activePresetId = ''; }}
                  title="Toggle Italic"
                  aria-label="Toggle italic style"
                >
                  <i class="ti ti-italic"></i>
                </button>
              </div>
            </div>
          </div>

          <!-- 3. CARD DETAILS & BRANDING TAGS (Clean Disclosure) -->
          <div class="rounded-xl border border-[var(--border-color)] bg-[rgba(255,255,255,0.02)] overflow-hidden">
            <button
              type="button"
              class="btn-primary w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-dark hover:bg-[rgba(255,255,255,0.03)] transition-colors"
              onclick={() => (showCardDetails = !showCardDetails)}
              aria-expanded={showCardDetails}
              id="btn-toggle-details"
            >
              <span class="flex items-center gap-1.5">
                <i class="ti ti-tag text-[var(--gold-400)]"></i>
                <span>Card Details &amp; Tags</span>
              </span>
              <i class="ti ti-chevron-{showCardDetails ? 'up' : 'down'} text-dark"></i>
            </button>

            {#if showCardDetails}
              <div class="p-3.5 space-y-3 border-t border-[var(--border-color)] bg-[rgba(0,0,0,0.2)]">
                <!-- Bottom Meta Toggle -->
                <label class="flex items-center justify-between cursor-pointer text-xs text-main">
                  <span class="text-dimmed">Show Bottom Episode &amp; Title</span>
                  <input
                    type="checkbox"
                    bind:checked={showBottomMeta}
                    class="styled-checkbox"
                  />
                </label>

                {#if showBottomMeta}
                  <div class="space-y-2 p-2.5 rounded-lg bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.05)]">
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <label for="studio-episode-input" class="text-[11px] text-dimmed font-medium">Episode Label</label>
                        <span class="text-[10px] font-mono text-[var(--gold-400)] font-semibold">{episodeFontSize} pt</span>
                      </div>
                      <input
                        id="studio-episode-input"
                        type="text"
                        bind:value={episodeLabel}
                        class="studio-input w-full text-xs font-mono p-1.5 rounded-lg bg-[rgba(0,0,0,0.3)] border border-[rgba(255,255,255,0.08)] text-main mb-1.5"
                        placeholder="e.g. EPISODE 07"
                      />
                      <div class="flex items-center gap-2">
                        <button
                          type="button"
                          class="btn-stepper w-6 h-6 text-xs"
                          onclick={() => (episodeFontSize = Math.max(12, episodeFontSize - 2))}
                          title="Decrease episode font size"
                          aria-label="Decrease episode font size"
                          id="btn-ep-minus"
                        >
                          <i class="ti ti-minus"></i>
                        </button>
                        <input
                          type="range"
                          min="12"
                          max="48"
                          step="1"
                          bind:value={episodeFontSize}
                          class="apple-studio-slider flex-1"
                          aria-label="Episode label font size slider"
                          id="studio-ep-size-slider"
                        />
                        <button
                          type="button"
                          class="btn-stepper w-6 h-6 text-xs"
                          onclick={() => (episodeFontSize = Math.min(48, episodeFontSize + 2))}
                          title="Increase episode font size"
                          aria-label="Increase episode font size"
                          id="btn-ep-plus"
                        >
                          <i class="ti ti-plus"></i>
                        </button>
                      </div>
                    </div>

                    <div class="pt-2 border-t border-[rgba(255,255,255,0.04)]">
                      <div class="flex items-center justify-between mb-1">
                        <label for="studio-title-input" class="text-[11px] text-dimmed font-medium">Webinar Title Tag</label>
                        <span class="text-[10px] font-mono text-[var(--gold-400)] font-semibold">{titleFontSize} pt</span>
                      </div>
                      <input
                        id="studio-title-input"
                        type="text"
                        bind:value={title}
                        class="studio-input w-full text-xs p-1.5 rounded-lg bg-[rgba(0,0,0,0.3)] border border-[rgba(255,255,255,0.08)] text-main mb-1.5"
                        placeholder="e.g. Don't Ignore Red Flags"
                      />
                      <div class="flex items-center gap-2">
                        <button
                          type="button"
                          class="btn-stepper w-6 h-6 text-xs"
                          onclick={() => (titleFontSize = Math.max(14, titleFontSize - 2))}
                          title="Decrease title font size"
                          aria-label="Decrease title font size"
                          id="btn-title-minus"
                        >
                          <i class="ti ti-minus"></i>
                        </button>
                        <input
                          type="range"
                          min="14"
                          max="48"
                          step="1"
                          bind:value={titleFontSize}
                          class="apple-studio-slider flex-1"
                          aria-label="Webinar title font size slider"
                          id="studio-title-size-slider"
                        />
                        <button
                          type="button"
                          class="btn-stepper w-6 h-6 text-xs"
                          onclick={() => (titleFontSize = Math.min(48, titleFontSize + 2))}
                          title="Increase title font size"
                          aria-label="Increase title font size"
                          id="btn-title-plus"
                        >
                          <i class="ti ti-plus"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                {/if}

                <div>
                  <label for="studio-series-input" class="text-[11px] text-dimmed mb-1 block">Series Code (Top Right)</label>
                  <input
                    id="studio-series-input"
                    type="text"
                    bind:value={seriesCode}
                    class="studio-input w-full text-xs font-mono p-1.5 rounded-lg bg-[rgba(0,0,0,0.3)] border border-[rgba(255,255,255,0.08)] text-main"
                    placeholder="e.g. MRG 1010"
                  />
                </div>
              </div>
            {/if}
          </div>
        </div>
      </div>

      <!-- Footer: Modernized Apple Action Bar -->
      <div class="modal-footer px-5 py-3 flex items-center justify-between bg-[rgba(15,28,20,0.85)] backdrop-blur-2xl border-t border-[var(--border-color)]">
        <!-- Left Utilities -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-apple-secondary btn-small text-xs"
            onclick={resetDefaults}
            title="Reset to brand original defaults"
            id="btn-reset-quote"
          >
            <i class="ti ti-rotate-clockwise mr-1"></i>
            <span>Reset</span>
          </button>
          <button
            type="button"
            class="btn-apple-secondary btn-small text-xs"
            onclick={saveToDatabase}
            title="Save customizations to session (Ctrl+S)"
            id="btn-save-quote"
          >
            <i class="ti ti-device-floppy mr-1"></i>
            <span>Save</span>
          </button>
        </div>

        <!-- Right Main Actions -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-apple-secondary btn-small text-xs"
            onclick={handleCopyImage}
            disabled={isCopyingImage}
            title="Copy high-res image directly to clipboard"
            id="btn-copy-quote-img"
          >
            <i class="ti {isCopyingImage ? 'ti-loader animate-spin' : 'ti-copy'} mr-1"></i>
            <span>Copy Image</span>
          </button>

          <button
            type="button"
            class="btn-apple-primary btn-small text-xs"
            onclick={handleDownload}
            title="Download 1024x1024 PNG graphic (Ctrl+Enter)"
            id="btn-download-quote-png"
          >
            <i class="ti ti-download mr-1"></i>
            <span>Download PNG</span>
          </button>

          <button
            type="button"
            class="btn-apple-secondary btn-small text-xs"
            onclick={handleClose}
            title="Close editor"
            id="btn-close-studio"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .quote-studio-modal-card {
    max-width: 1040px;
    width: 95vw;
    max-height: 94vh;
    background: #0B150F;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 1.25rem;
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.75);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .quote-studio-body {
    display: grid;
    grid-template-columns: minmax(360px, 1.15fr) minmax(320px, 1fr);
    gap: 1.5rem;
    padding: 1.5rem;
    overflow-y: auto;
    max-height: calc(94vh - 130px);
    background: #0B150F;
    align-items: start;
  }

  @media (max-width: 900px) {
    .quote-studio-body {
      grid-template-columns: 1fr;
    }
  }

  .quote-studio-preview-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    position: sticky;
    top: 0;
  }

  .quote-studio-controls-col {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .studio-canvas-viewport {
    background: #07130B;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 1rem;
    padding: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;
    min-height: 380px;
    width: 100%;
  }

  .studio-canvas-wrapper {
    width: 100%;
    max-width: 440px;
    aspect-ratio: 1 / 1;
    border-radius: 0.75rem;
    overflow: hidden;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
    background: #0d2117;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    z-index: 10;
  }

  .studio-canvas-wrapper canvas {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  .preset-pills-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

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

  .ambient-pedestal-glow {
    position: absolute;
    width: 320px;
    height: 320px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(197, 160, 89, 0.14) 0%, rgba(27, 48, 34, 0) 70%);
    filter: blur(40px);
    pointer-events: none;
  }

  .preset-pill-btn.active-preset {
    background: rgba(197, 160, 89, 0.18);
    border-color: var(--gold-500);
    box-shadow: 0 0 10px rgba(197, 160, 89, 0.2);
  }

  .active-btn {
    background: rgba(197, 160, 89, 0.22) !important;
    color: var(--gold-400) !important;
    border-color: var(--gold-500) !important;
  }

  .zoom-fit canvas {
    max-width: 100%;
    height: auto;
  }

  .zoom-100 canvas {
    width: 1024px;
    height: 1024px;
    max-width: none;
  }
</style>

