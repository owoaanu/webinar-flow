<script lang="ts">
  import { activeWebinar, currentStage, showSpinner, hideSpinner } from '../../stores/webinar';
  import { api, showToast } from '../../api';

  type UploadMode = 'file' | 'paste';
  let activeMode = $state<UploadMode>('file');

  let selectedFile = $state<File | null>(null);
  let pastedText = $state<string>('');
  let isDragging = $state<boolean>(false);
  let fileStats = $state<{ lines: number; words: number; readingTimeMin: number } | null>(null);
  let fileInputEl = $state<HTMLInputElement | null>(null);

  // Session Parameters
  let seriesCode = $state<string>('MRG 1010');
  let episodeNumber = $state<string>('7');
  let signOffName = $state<string>('Dr. Mayaki');
  let meetLink = $state<string>('https://meet.google.com/oyk-qxzx-jys');
  let episodeDate = $state<string>('Tuesday, August 11th, 2026 at 8:00 PM WAT / 3 pm EST');

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    isDragging = false;
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  }

  function handleFileInput(e: Event) {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      handleFile(target.files[0]);
    }
  }

  async function handleFile(file: File) {
    const validExts = ['.txt', '.vtt', '.srt'];
    const hasValidExt = validExts.some(ext => file.name.toLowerCase().endsWith(ext));
    if (!hasValidExt) {
      showToast('error', 'Invalid File Type', 'Please upload a .txt, .vtt, or .srt file.');
      return;
    }
    selectedFile = file;

    // Detect episode number from filename if available
    const epMatch = file.name.match(/(?:ep|episode)[_\s-]*([0-9]+)/i);
    if (epMatch) {
      episodeNumber = epMatch[1];
    }

    try {
      const text = await file.text();
      calculateStats(text);
    } catch {
      fileStats = null;
    }
  }

  function calculateStats(text: string) {
    const lines = text.split('\n').length;
    const words = text.split(/\s+/).filter(Boolean).length;
    const readingTimeMin = Math.ceil(words / 150);
    fileStats = { lines, words, readingTimeMin };
  }

  $effect(() => {
    if (activeMode === 'paste' && pastedText.trim().length > 0) {
      calculateStats(pastedText);
    } else if (activeMode === 'paste' && !pastedText.trim()) {
      fileStats = null;
    }
  });

  function removeFile() {
    selectedFile = null;
    fileStats = null;
    if (fileInputEl) fileInputEl.value = '';
  }

  function loadSampleTranscript() {
    const sampleContent = `1
00:00:01,000 --> 00:00:05,000
Welcome everyone to MRG 1010 Episode 7. Today we are addressing a critical topic: Don't Ignore Red Flags.

2
00:00:05,500 --> 00:00:12,000
When God gives you discernment, do not trade spiritual conviction for emotional convenience.

3
00:00:12,500 --> 00:00:19,000
Many times in relationships, we see warning signs early, but we make excuses because we are afraid of being alone.

4
00:00:19,500 --> 00:00:26,000
Proverbs 27:12 says: A prudent person foresees danger and takes precautions, but the simpleton goes blindly on and suffers the consequences.

5
00:00:26,500 --> 00:00:33,000
A red flag is not an invitation to become a savior; it is God's stop sign protecting your destiny.

6
00:00:33,500 --> 00:00:40,000
Character is revealed in consistency, not in occasional moments of charm or temporary promises.

7
00:00:40,500 --> 00:00:47,000
If someone consistently dishonors God in secret, they will eventually dishonor you in public.

8
00:00:47,500 --> 00:00:54,000
Peace is your spiritual compass; when you lose peace in your spirit, pause and pray before taking another step.

9
00:00:54,500 --> 00:01:02,000
Do not rush into commitments that your prayers are actively warning you against. God's delays are always divine protection.

10
00:01:02,500 --> 00:01:10,000
This week, take time to evaluate your alignments. Choose spiritual wisdom over sentimental attachments.`;

    const blob = new Blob([sampleContent], { type: 'text/plain' });
    const file = new File([blob], 'MRG_1010_EP07_Dont_Ignore_Red_Flags.srt', { type: 'text/plain' });
    activeMode = 'file';
    handleFile(file);
    seriesCode = 'MRG 1010';
    episodeNumber = '7';
    signOffName = 'Dr. Mayaki';
    meetLink = 'https://meet.google.com/oyk-qxzx-jys';
    episodeDate = 'Tuesday, August 11th, 2026 at 8:00 PM WAT';
    showToast('info', 'Sample Transcript Loaded', 'MRG 1010 Episode 7 transcript ready for analysis.');
  }

  async function handleAnalyze() {
    let fileToUpload = selectedFile;

    if (activeMode === 'paste') {
      if (!pastedText.trim()) {
        showToast('warning', 'No Transcript', 'Please paste your webinar transcript text first.');
        return;
      }
      const blob = new Blob([pastedText], { type: 'text/plain' });
      fileToUpload = new File([blob], `${seriesCode.replace(/\s+/g, '_')}_EP${episodeNumber}_transcript.txt`, {
        type: 'text/plain'
      });
    }

    if (!fileToUpload) {
      showToast('warning', 'No File Selected', 'Please choose or paste a transcript first.');
      return;
    }

    const formData = new FormData();
    formData.append('file', fileToUpload);
    formData.append('episode_number', episodeNumber);
    formData.append('sign_off_name', signOffName);
    formData.append('google_meet_link', meetLink);
    formData.append('episode_date_time', episodeDate);

    showSpinner('Analyzing transcript with Gemini AI (Extracting themes, scriptural context, and action angles)...');
    try {
      const res = await api.uploadTranscript(formData);
      showToast('success', 'Analysis Complete', 'Webinar analyzed. Moving to clarification stage.');
      
      const webinar = await api.getWebinar(res.webinar_id);
      activeWebinar.set(webinar);
      currentStage.set('clarify');
    } catch (err: any) {
      showToast('error', 'Analysis Failed', err.message);
    } finally {
      hideSpinner();
    }
  }
</script>

<div class="upload-stage-container max-w-3xl mx-auto" role="main" aria-label="Upload Webinar Transcript">
  <!-- Apple Stage Header -->
  <div class="apple-stage-header text-center mb-8">
    <div class="apple-category-eyebrow mb-1">
      <i class="ti ti-sparkles mr-1"></i> AI Ingestion Pipeline &bull; Gemini 2.5
    </div>
    <h1 class="apple-stage-title">Upload Webinar Transcript</h1>
    <p class="apple-stage-subtitle max-w-xl mx-auto">
      Drop your sermon or webinar transcript to automatically synthesize core insights, generate 10 actionable quotes, and stage email campaigns.
    </p>

    <!-- Apple Mode Segmented Control -->
    <div class="flex justify-center mt-6">
      <nav class="apple-segmented-control" aria-label="Ingestion method selection">
        <button
          type="button"
          class="segment-btn {activeMode === 'file' ? 'active' : ''}"
          onclick={() => (activeMode = 'file')}
          aria-current={activeMode === 'file' ? 'page' : undefined}
        >
          <i class="ti ti-file-upload"></i>
          <span>File Upload (.srt, .vtt, .txt)</span>
        </button>
        <button
          type="button"
          class="segment-btn {activeMode === 'paste' ? 'active' : ''}"
          onclick={() => (activeMode = 'paste')}
          aria-current={activeMode === 'paste' ? 'page' : undefined}
        >
          <i class="ti ti-clipboard-text"></i>
          <span>Direct Paste</span>
        </button>
      </nav>
    </div>
  </div>

  <!-- Ingestion Area -->
  {#if activeMode === 'file'}
    <!-- Apple Drop Zone -->
    <div
      class="apple-dropzone card glass-card mb-6 {isDragging ? 'drag-over' : ''}"
      ondragover={(e) => { e.preventDefault(); isDragging = true; }}
      ondragleave={() => (isDragging = false)}
      ondrop={handleDrop}
      onclick={() => !selectedFile && fileInputEl.click()}
      role="button"
      tabindex="0"
      onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && !selectedFile && fileInputEl.click()}
      aria-label="Upload transcript file drop zone"
    >
      <input
        type="file"
        bind:this={fileInputEl}
        onchange={handleFileInput}
        accept=".txt,.vtt,.srt"
        class="hidden"
        aria-hidden="true"
      />

      {#if selectedFile}
        <div class="apple-file-card flex items-center justify-between p-4 w-full">
          <div class="apple-file-badge flex items-center gap-3">
            <div class="apple-file-icon">
              <i class="ti ti-file-text text-2xl text-[var(--gold-400)]"></i>
            </div>
            <div class="text-left">
              <p class="apple-file-title font-semibold text-main">{selectedFile.name}</p>
              <div class="apple-file-meta flex items-center gap-2 text-xs text-dimmed mt-0.5">
                <span class="badge badge-gold font-mono">{(selectedFile.size / 1024).toFixed(1)} KB</span>
                {#if fileStats}
                  <span>&bull;</span>
                  <span>~{fileStats.words.toLocaleString()} words</span>
                  <span>&bull;</span>
                  <span>{fileStats.lines.toLocaleString()} lines</span>
                  <span>&bull;</span>
                  <span>~{fileStats.readingTimeMin} min read</span>
                {/if}
              </div>
            </div>
          </div>
          <button
            type="button"
            class="btn-icon-apple text-error"
            onclick={(e) => { e.stopPropagation(); removeFile(); }}
            title="Remove file"
            aria-label="Remove uploaded file"
          >
            <i class="ti ti-trash"></i>
          </button>
        </div>
      {:else}
        <div class="drop-zone-prompt py-10 px-6 text-center">
          <div class="apple-drop-icon mx-auto mb-3" aria-hidden="true">
            <i class="ti ti-cloud-upload text-4xl text-[var(--gold-400)]"></i>
          </div>
          <h2 class="apple-drop-title text-lg font-semibold text-main mb-1">Drag & Drop Transcript Here</h2>
          <p class="apple-drop-desc text-xs text-dimmed mb-5">Supports WebVTT (.vtt), SubRip (.srt), or plain text (.txt) files</p>
          <div class="flex items-center justify-center gap-3 flex-wrap">
            <button type="button" class="btn-apple-secondary" onclick={() => fileInputEl.click()}>
              <i class="ti ti-folder"></i>
              <span>Browse Files</span>
            </button>
            <button type="button" class="btn-apple-secondary" onclick={(e) => { e.stopPropagation(); loadSampleTranscript(); }}>
              <i class="ti ti-sparkles accent-gold"></i>
              <span>Load MRG 1010 Sample</span>
            </button>
          </div>
        </div>
      {/if}
    </div>
  {:else}
    <!-- Direct Paste Textarea -->
    <div class="card glass-card p-6 mb-6">
      <div class="flex items-center justify-between mb-3">
        <label for="transcript-paste" class="text-sm font-semibold text-main flex items-center gap-2">
          <i class="ti ti-file-text accent-gold"></i>
          <span>Paste Transcript or Subtitle Text</span>
        </label>
        {#if fileStats}
          <span class="badge badge-gold font-mono text-xs">
            {fileStats.words.toLocaleString()} words &bull; ~{fileStats.readingTimeMin} min
          </span>
        {/if}
      </div>
      <textarea
        id="transcript-paste"
        rows="10"
        bind:value={pastedText}
        class="studio-textarea font-mono text-xs leading-relaxed"
        placeholder="Paste your .srt, .vtt, or plain text transcript here..."
      ></textarea>
      <div class="flex items-center justify-between mt-3 text-xs text-dimmed">
        <span>Supports SRT timestamps (00:00:01,000 --> 00:00:05,000) or plain dialogue.</span>
        <button
          type="button"
          class="text-[var(--gold-400)] hover:underline bg-transparent border-0 cursor-pointer"
          onclick={loadSampleTranscript}
        >
          Load MRG 1010 Sample
        </button>
      </div>
    </div>
  {/if}

  <!-- Session Parameters Configuration Card -->
  <div class="card glass-card apple-config-panel p-6 mb-6">
    <h2 class="apple-panel-title mb-4 flex items-center gap-2 text-main font-semibold">
      <i class="ti ti-adjustments-horizontal accent-gold"></i>
      <span>Session Parameters</span>
    </h2>
    <div class="apple-config-grid grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="apple-field">
        <label for="upload-series" class="apple-field-label text-xs font-medium text-dimmed mb-1 block">Webinar Series</label>
        <select id="upload-series" bind:value={seriesCode} class="studio-input w-full">
          <option value="MRG 1010">MRG 1010</option>
          <option value="MRG 2010">MRG 2010</option>
          <option value="MRG 3010">MRG 3010</option>
          <option value="MRG 4010">MRG 4010</option>
          <option value="Special Edition">Special Edition</option>
        </select>
      </div>
      <div class="apple-field">
        <label for="upload-episode-number" class="apple-field-label text-xs font-medium text-dimmed mb-1 block">Episode Number</label>
        <input id="upload-episode-number" type="text" bind:value={episodeNumber} class="studio-input w-full" placeholder="e.g. 7" />
      </div>
      <div class="apple-field">
        <label for="upload-signoff-name" class="apple-field-label text-xs font-medium text-dimmed mb-1 block">Sign-off Signature</label>
        <input id="upload-signoff-name" type="text" bind:value={signOffName} class="studio-input w-full" placeholder="e.g. Dr. Mayaki" />
      </div>
      <div class="apple-field">
        <label for="upload-meet-link" class="apple-field-label text-xs font-medium text-dimmed mb-1 block">Google Meet Broadcast URL</label>
        <input id="upload-meet-link" type="text" bind:value={meetLink} class="studio-input w-full" placeholder="https://meet.google.com/..." />
      </div>
      <div class="apple-field md:col-span-2">
        <label for="upload-episode-date" class="apple-field-label text-xs font-medium text-dimmed mb-1 block">Scheduled Broadcast Date & Time</label>
        <input id="upload-episode-date" type="text" bind:value={episodeDate} class="studio-input w-full" placeholder="e.g. Tuesday, August 11th, 2026 at 8:00 PM WAT / 3 pm EST" />
      </div>
    </div>
  </div>

  <!-- Action Bar -->
  <div class="flex justify-between items-center mt-6">
    <button type="button" class="btn-apple-secondary" onclick={() => currentStage.set('library')}>
      <i class="ti ti-arrow-left"></i>
      <span>Back to Library</span>
    </button>
    <button
      type="button"
      class="btn-apple-primary"
      disabled={activeMode === 'file' ? !selectedFile : !pastedText.trim()}
      onclick={handleAnalyze}
    >
      <i class="ti ti-wand"></i>
      <span>Analyze & Continue</span>
    </button>
  </div>
</div>
