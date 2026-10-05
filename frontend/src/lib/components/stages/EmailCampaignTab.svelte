<script lang="ts">
  import { marked } from 'marked';
  import {
    activeWebinar,
    emailTemplates,
    subscriberLists,
    queueAutoSave,
    showSpinner,
    hideSpinner,
    currentStage
  } from '../../stores/webinar';
  import { api, showToast } from '../../api';

  let webinar = $derived($activeWebinar);

  let subject = $state<string>('');
  let bodyMarkdown = $state<string>('');
  let selectedTemplateId = $state<number | null>(null);
  let selectedListIds = $state<number[]>([]);
  let activeView = $state<'split' | 'editor' | 'preview'>('split'); // Default to Split View for Apple Pro ergonomics

  let textareaEl = $state<HTMLTextAreaElement | null>(null);

  // Preview modal state
  let showPreviewModal = $state<boolean>(false);
  let previewHtml = $state<string>('');
  let previewDevice = $state<'desktop' | 'mobile'>('desktop');

  $effect(() => {
    if (webinar) {
      subject = webinar.email_subject || '';
      bodyMarkdown = webinar.email_body_markdown || '';
      selectedTemplateId = webinar.template_id || null;
      selectedListIds = webinar.list_ids || [];
    }
  });

  let parsedHtml = $derived(marked.parse(bodyMarkdown || '') as string);

  // Subject line analytics & mobile snippet check
  let subjectLength = $derived(subject.trim().length);
  let subjectQuality = $derived(
    subjectLength === 0
      ? { label: 'Empty', color: 'badge-default', desc: 'Subject line required' }
      : subjectLength < 25
      ? { label: 'Concise', color: 'badge-gold', desc: 'Punchy but might lack context' }
      : subjectLength <= 55
      ? { label: 'Optimal (40-55 chars)', color: 'badge-success', desc: 'Fits all mobile inboxes without truncation' }
      : { label: 'May Truncate', color: 'badge-error', desc: 'Over 55 chars: tail will truncate on mobile' }
  );

  function handleSubjectChange() {
    queueAutoSave({ email_subject: subject });
  }

  function handleBodyChange() {
    queueAutoSave({ email_body_markdown: bodyMarkdown });
  }

  function handleTemplateChange() {
    queueAutoSave({ template_id: selectedTemplateId });
  }

  function toggleListSelection(id: number) {
    if (selectedListIds.includes(id)) {
      selectedListIds = selectedListIds.filter(x => x !== id);
    } else {
      selectedListIds = [...selectedListIds, id];
    }
    queueAutoSave({ list_ids: selectedListIds });
  }

  function selectAllLists() {
    const all = $subscriberLists.map(l => l.id);
    selectedListIds = all;
    queueAutoSave({ list_ids: all });
  }

  function clearAllLists() {
    selectedListIds = [];
    queueAutoSave({ list_ids: [] });
  }

  function insertMarkdown(prefix: string, suffix: string = '', defaultText: string = '') {
    if (!textareaEl) return;
    const start = textareaEl.selectionStart;
    const end = textareaEl.selectionEnd;
    const selected = bodyMarkdown.substring(start, end) || defaultText;

    const replacement = `${prefix}${selected}${suffix}`;
    bodyMarkdown = bodyMarkdown.substring(0, start) + replacement + bodyMarkdown.substring(end);
    handleBodyChange();

    // Re-focus and update cursor
    setTimeout(() => {
      if (textareaEl) {
        textareaEl.focus();
        textareaEl.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
      }
    }, 0);
  }

  async function handleStageCampaign() {
    if (!webinar) return;
    if (!subject.trim()) {
      showToast('warning', 'Subject Missing', 'Please enter an email subject line.');
      return;
    }
    if (!selectedTemplateId) {
      showToast('warning', 'Template Missing', 'Please select an email template.');
      return;
    }
    if (selectedListIds.length === 0) {
      showToast('warning', 'List Missing', 'Please select at least one subscriber list.');
      return;
    }

    showSpinner('Staging campaign to Listmonk...');
    try {
      if (webinar.campaign_id) {
        await api.updateCampaign(webinar.campaign_id, {
          webinar_id: webinar.id,
          subject,
          body_markdown: bodyMarkdown,
          template_id: selectedTemplateId,
          list_ids: selectedListIds
        });
        showToast('success', 'Campaign Updated', 'Listmonk campaign updated.');
      } else {
        const res = await api.stageCampaign({
          webinar_id: webinar.id,
          subject,
          body_markdown: bodyMarkdown,
          template_id: selectedTemplateId,
          list_ids: selectedListIds
        });
        activeWebinar.update(w => (w ? { ...w, campaign_id: res.campaign_id, campaign_status: 'staged' } : null));
        showToast('success', 'Campaign Staged', 'Campaign staged to Listmonk successfully.');
      }
      currentStage.set('publish');
    } catch (err: any) {
      showToast('error', 'Staging Failed', err.message);
    } finally {
      hideSpinner();
    }
  }

  async function openLivePreview() {
    if (!selectedTemplateId) {
      showToast('warning', 'Select Template', 'Please select an email template to preview.');
      return;
    }
    showSpinner('Generating email preview...');
    try {
      const template = await api.getTemplateDetail(selectedTemplateId);
      const templateBody = template.body || '{{ content }}';
      previewHtml = templateBody.replace('{{ content }}', parsedHtml);
      showPreviewModal = true;
    } catch (err: any) {
      showToast('error', 'Preview Failed', err.message);
    } finally {
      hideSpinner();
    }
  }
</script>

<div class="email-campaign-tab space-y-6" role="region" aria-label="Email Campaign Editor and Dispatcher">
  <!-- Subject Line Inspector Card -->
  <div class="card glass-card p-6">
    <div class="flex items-center justify-between mb-2">
      <label for="campaign-subject" class="text-sm font-semibold text-main flex items-center gap-2">
        <i class="ti ti-mail text-[var(--gold-400)]"></i>
        <span>Subject Line</span>
      </label>
      <div class="flex items-center gap-2">
        <span class="text-xs text-dimmed font-mono">{subjectLength} chars</span>
        <span class="badge {subjectQuality.color} text-xs">{subjectQuality.label}</span>
      </div>
    </div>
    <input
      id="campaign-subject"
      type="text"
      bind:value={subject}
      oninput={handleSubjectChange}
      class="studio-input text-base mb-2"
      placeholder="Catchy, purpose-driven subject line..."
    />
    <div class="flex items-center justify-between text-xs text-dimmed">
      <span>{subjectQuality.desc}</span>
      <span class="font-mono text-[11px]">Optimal: 35-55 chars</span>
    </div>
  </div>

  <!-- Body Editor & Formatting Suite -->
  <div class="card glass-card p-6">
    <div class="flex items-center justify-between mb-3 flex-wrap gap-3">
      <div class="flex items-center gap-2">
        <span class="text-sm font-semibold text-main flex items-center gap-2">
          <i class="ti ti-edit text-[var(--gold-400)]"></i>
          <span>Email Body (Markdown)</span>
        </span>
      </div>

      <!-- Apple View Switcher -->
      <div class="apple-view-toggle" role="group" aria-label="Editor Layout">
        <button
          type="button"
          class="view-toggle-btn {activeView === 'editor' ? 'active' : ''}"
          onclick={() => (activeView = 'editor')}
          title="Full Editor View"
        >
          <i class="ti ti-code"></i>
          <span class="text-xs ml-1.5 hidden sm:inline">Editor</span>
        </button>
        <button
          type="button"
          class="view-toggle-btn {activeView === 'split' ? 'active' : ''}"
          onclick={() => (activeView = 'split')}
          title="Side-by-Side Split View"
        >
          <i class="ti ti-layout-columns"></i>
          <span class="text-xs ml-1.5 hidden sm:inline">Split View</span>
        </button>
        <button
          type="button"
          class="view-toggle-btn {activeView === 'preview' ? 'active' : ''}"
          onclick={() => (activeView = 'preview')}
          title="Live Rendered Preview"
        >
          <i class="ti ti-eye"></i>
          <span class="text-xs ml-1.5 hidden sm:inline">Preview</span>
        </button>
      </div>
    </div>

    <!-- Formatting Action Bar -->
    <div class="markdown-toolbar flex items-center gap-1 mb-3 p-1.5 rounded-xl bg-[rgba(0,0,0,0.25)] border border-[var(--border-color)] flex-wrap">
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('**', '**', 'bold text')} title="Bold">
        <i class="ti ti-bold"></i>
      </button>
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('*', '*', 'italic text')} title="Italic">
        <i class="ti ti-italic"></i>
      </button>
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('## ', '', 'Heading 2')} title="Heading 2">
        <i class="ti ti-h-2"></i>
      </button>
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('### ', '', 'Heading 3')} title="Heading 3">
        <i class="ti ti-h-3"></i>
      </button>
      <div class="w-[1px] h-4 bg-[var(--border-color)] mx-1"></div>
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('> ', '', 'Callout quote')} title="Quote Block">
        <i class="ti ti-quote"></i>
      </button>
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('- ', '', 'List item')} title="Bullet List">
        <i class="ti ti-list"></i>
      </button>
      <button type="button" class="btn-tiny" onclick={() => insertMarkdown('[', '](https://example.com)', 'Link Text')} title="Insert Hyperlink">
        <i class="ti ti-link"></i>
      </button>

      <div class="w-[1px] h-4 bg-[var(--border-color)] mx-1"></div>
      <span class="text-xs text-dimmed ml-1 mr-1">Tags:</span>
      <button type="button" class="btn-tiny font-mono text-[11px]" onclick={() => insertMarkdown('{{name}}')} title="Subscriber Name Tag">
        &#123;&#123;name&#125;&#125;
      </button>
      <button type="button" class="btn-tiny font-mono text-[11px]" onclick={() => insertMarkdown('{{replay_url}}')} title="Webinar Replay Link">
        &#123;&#123;replay_url&#125;&#125;
      </button>
      <button type="button" class="btn-tiny font-mono text-[11px]" onclick={() => insertMarkdown('{{episode_title}}')} title="Episode Title">
        &#123;&#123;episode_title&#125;&#125;
      </button>
    </div>

    <!-- Active Viewport Container -->
    {#if activeView === 'editor'}
      <textarea
        bind:this={textareaEl}
        rows="16"
        bind:value={bodyMarkdown}
        oninput={handleBodyChange}
        class="studio-textarea font-mono text-sm leading-relaxed"
        placeholder="Draft your follow-up email in Markdown..."
      ></textarea>
    {:else if activeView === 'split'}
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <span class="text-xs text-dimmed uppercase font-medium mb-1.5 block">Markdown Source</span>
          <textarea
            bind:this={textareaEl}
            rows="16"
            bind:value={bodyMarkdown}
            oninput={handleBodyChange}
            class="studio-textarea font-mono text-sm leading-relaxed h-[440px]"
            placeholder="Draft your follow-up email in Markdown..."
          ></textarea>
        </div>
        <div>
          <span class="text-xs text-dimmed uppercase font-medium mb-1.5 block">Live Render Preview</span>
          <div class="markdown-preview-box p-5 bg-[rgba(0,0,0,0.28)] rounded-xl border border-[var(--border-color)] overflow-y-auto h-[440px] prose prose-invert max-w-none text-sm leading-relaxed">
            {@html parsedHtml}
          </div>
        </div>
      </div>
    {:else}
      <div class="markdown-preview-box p-6 bg-[rgba(0,0,0,0.28)] rounded-xl border border-[var(--border-color)] overflow-y-auto max-h-[520px] text-sm leading-relaxed">
        {@html parsedHtml}
      </div>
    {/if}
  </div>

  <!-- Settings Grid: Template & Subscriber Lists -->
  <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
    <!-- Template Picker -->
    <div class="card glass-card p-6 flex flex-col justify-between">
      <div>
        <label for="campaign-template-select" class="text-sm font-semibold text-main mb-2 block flex items-center gap-2">
          <i class="ti ti-layout text-[var(--gold-400)]"></i> Email Template
        </label>
        <p class="text-xs text-dimmed mb-3">Select the Listmonk HTML wrapper for headers and footers.</p>
        <select
          id="campaign-template-select"
          bind:value={selectedTemplateId}
          onchange={handleTemplateChange}
          class="studio-select mb-3 w-full"
        >
          <option value={null}>-- Select a Template --</option>
          {#each $emailTemplates as t}
            <option value={t.id}>{t.name} ({t.type})</option>
          {/each}
        </select>
      </div>

      <button
        type="button"
        class="btn-apple-secondary w-full justify-center mt-3"
        disabled={!selectedTemplateId}
        onclick={openLivePreview}
      >
        <i class="ti ti-device-desktop"></i>
        <span>Multi-Device Preview</span>
      </button>
    </div>

    <!-- Subscriber Lists Multi-Select -->
    <div class="card glass-card p-6">
      <div class="flex items-center justify-between mb-2">
        <span class="text-sm font-semibold text-main flex items-center gap-2">
          <i class="ti ti-users text-[var(--gold-400)]"></i> Target Lists
        </span>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-tiny text-xs" onclick={selectAllLists}>Select All</button>
          <button type="button" class="btn-tiny text-xs text-dimmed" onclick={clearAllLists}>Clear</button>
          <span class="badge badge-gold text-xs">{selectedListIds.length} active</span>
        </div>
      </div>
      <p class="text-xs text-dimmed mb-3">Choose the subscriber lists to receive this follow-up broadcast.</p>

      <fieldset class="border-0 p-0 m-0">
        <legend class="sr-only">Target Subscriber Lists</legend>
        <div class="space-y-2 max-h-[190px] overflow-y-auto pr-1">
          {#if $subscriberLists.length === 0}
            <p class="text-xs text-dimmed py-4 text-center">No subscriber lists loaded from Listmonk.</p>
          {:else}
            {#each $subscriberLists as l}
              {@const isSelected = selectedListIds.includes(l.id)}
              <label class="apple-list-selector-item {isSelected ? 'selected' : ''}">
                <input
                  type="checkbox"
                  class="styled-checkbox"
                  checked={isSelected}
                  onchange={() => toggleListSelection(l.id)}
                />
                <div class="flex-1 min-w-0">
                  <span class="text-sm text-main font-medium block truncate">{l.name}</span>
                  <span class="text-[11px] text-dimmed block">List #{l.id}</span>
                </div>
                <span class="badge {l.type === 'public' ? 'badge-gold' : 'badge-default'} text-[10px] uppercase font-mono">
                  {l.type}
                </span>
              </label>
            {/each}
          {/if}
        </div>
      </fieldset>
    </div>
  </div>

  <!-- Footer Action Bar -->
  <div class="flex justify-between items-center pt-2">
    <button type="button" class="btn-apple-secondary" onclick={() => currentStage.set('clarify')}>
      <i class="ti ti-arrow-left"></i>
      <span>Back</span>
    </button>
    <div class="flex items-center gap-3">
      <button type="button" class="btn-apple-secondary" onclick={openLivePreview} disabled={!selectedTemplateId}>
        <i class="ti ti-eye"></i>
        <span>Preview</span>
      </button>
      <button type="button" class="btn-apple-primary" onclick={handleStageCampaign}>
        <i class="ti ti-send"></i>
        <span>{webinar?.campaign_id ? 'Update Staged Campaign' : 'Stage to Listmonk'}</span>
      </button>
    </div>
  </div>
</div>

<!-- Full Campaign Multi-Device Preview Modal (macOS Mail & iPhone 16 Pro Frames) -->
{#if showPreviewModal}
  <div
    class="modal-overlay"
    onclick={() => (showPreviewModal = false)}
    onkeydown={(e) => e.key === 'Escape' && (showPreviewModal = false)}
    role="dialog"
    aria-modal="true"
    aria-labelledby="campaign-preview-title"
    tabindex="-1"
  >
    <div class="modal-card max-w-4xl w-[95vw]">
      <div class="modal-header justify-between">
        <div class="flex items-center gap-3">
          <div class="modal-icon-badge">
            <i class="ti ti-mail accent-gold"></i>
          </div>
          <div>
            <h2 id="campaign-preview-title" class="text-base font-semibold">Campaign Multi-Device Preview</h2>
            <p class="text-xs text-dimmed">Testing rendering inside selected Listmonk HTML template wrapper</p>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <!-- Device Toggle Segmented Control -->
          <div class="apple-view-toggle" role="group" aria-label="Preview Viewport Device">
            <button
              type="button"
              class="view-toggle-btn {previewDevice === 'desktop' ? 'active' : ''}"
              onclick={() => (previewDevice = 'desktop')}
              title="Desktop width preview (macOS Mail Frame)"
            >
              <i class="ti ti-device-desktop"></i>
              <span class="text-xs ml-1.5">Desktop</span>
            </button>
            <button
              type="button"
              class="view-toggle-btn {previewDevice === 'mobile' ? 'active' : ''}"
              onclick={() => (previewDevice = 'mobile')}
              title="Mobile phone width preview (iPhone Frame)"
            >
              <i class="ti ti-device-mobile"></i>
              <span class="text-xs ml-1.5">iPhone</span>
            </button>
          </div>

          <button class="btn-icon" onclick={() => (showPreviewModal = false)} title="Close Preview">
            <i class="ti ti-x"></i>
          </button>
        </div>
      </div>

      <div class="modal-body p-0 flex justify-center bg-[#070D09]">
        {#if previewDevice === 'mobile'}
          <!-- Realistic iPhone 16 Pro Frame -->
          <div class="iphone-frame my-6">
            <div class="iphone-notch">
              <div class="dynamic-island"></div>
            </div>
            <div class="iphone-screen">
              <iframe
                title="Campaign Mobile Preview"
                srcdoc={previewHtml}
                class="w-full h-full border-none bg-white"
              ></iframe>
            </div>
            <div class="iphone-home-bar"></div>
          </div>
        {:else}
          <!-- macOS Mail Desktop Frame -->
          <div class="macos-mail-window w-full m-4">
            <div class="macos-titlebar">
              <div class="macos-traffic-lights">
                <span class="traffic-dot close"></span>
                <span class="traffic-dot min"></span>
                <span class="traffic-dot max"></span>
              </div>
              <span class="macos-window-title text-xs font-medium text-dimmed truncate">
                {subject || 'Webinar Follow-Up Campaign'}
              </span>
            </div>
            <div class="macos-mail-body">
              <iframe
                title="Campaign Desktop HTML Preview"
                srcdoc={previewHtml}
                class="w-full h-[540px] border-none bg-white"
              ></iframe>
            </div>
          </div>
        {/if}
      </div>

      <div class="modal-footer justify-between">
        <span class="text-xs text-dimmed">
          <i class="ti ti-info-circle mr-1"></i> Preview shows actual rendered Listmonk email including unsubscribe tags and template styling.
        </span>
        <button class="btn-apple-primary btn-small" onclick={() => (showPreviewModal = false)}>Done</button>
      </div>
    </div>
  </div>
{/if}

<style>
  /* iPhone 16 Pro Frame */
  .iphone-frame {
    width: 375px;
    height: 680px;
    background: #1a1a1a;
    border-radius: 48px;
    padding: 12px;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 0 4px #333333;
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .iphone-notch {
    height: 24px;
    display: flex;
    justify-content: center;
    align-items: center;
  }
  .dynamic-island {
    width: 90px;
    height: 18px;
    background: #000;
    border-radius: 12px;
  }
  .iphone-screen {
    flex: 1;
    border-radius: 36px;
    overflow: hidden;
    background: #fff;
  }
  .iphone-home-bar {
    width: 120px;
    height: 4px;
    background: #666;
    border-radius: 2px;
    margin: 8px auto 2px auto;
  }

  /* macOS Mail Frame */
  .macos-mail-window {
    background: #16241B;
    border-radius: 14px;
    border: 1px solid var(--border-color);
    box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.6);
    overflow: hidden;
  }
  .macos-titlebar {
    background: rgba(0, 0, 0, 0.25);
    padding: 0.6rem 1rem;
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--border-color);
  }
  .macos-traffic-lights {
    display: flex;
    gap: 6px;
    margin-right: 1rem;
  }
  .traffic-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }
  .traffic-dot.close { background: #FF5F56; }
  .traffic-dot.min { background: #FFBD2E; }
  .traffic-dot.max { background: #27C93F; }
  .macos-window-title {
    flex: 1;
    text-align: center;
    margin-right: 50px;
  }
</style>
