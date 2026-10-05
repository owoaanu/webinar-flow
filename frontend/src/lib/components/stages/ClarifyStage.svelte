<script lang="ts">
  import { activeWebinar, currentStage, showSpinner, hideSpinner, queueAutoSave } from '../../stores/webinar';
  import { api, showToast } from '../../api';

  let phase = $state<1 | 2>(1);

  let bigIdea = $state<string>('');
  let actionFocus = $state<string>('Spiritual Focus');
  let qAnswers = $state<string[]>(['', '', '']);

  let webinar = $derived($activeWebinar);
  let questions = $derived(webinar?.questions || [
    'What was the primary call to action?',
    'What key scripture was central to the sermon?',
    'What next step should members take this week?'
  ]);

  let answeredCount = $derived(qAnswers.filter(a => a.trim().length > 0).length);

  const focusOptions = [
    {
      id: 'Spiritual Focus',
      title: 'Spiritual Focus',
      icon: 'ti-flame',
      desc: 'Inner prayer life, scripture revelation, and spiritual discernment'
    },
    {
      id: 'Practical Action',
      title: 'Practical Action',
      icon: 'ti-checkbox',
      desc: 'Concrete life steps, boundary setting, and intentional daily habits'
    },
    {
      id: 'Relational Healing',
      title: 'Relational Healing',
      icon: 'ti-heart-handshake',
      desc: 'Communication, forgiveness, red flag awareness, and mutual peace'
    }
  ];

  // Quick suggestion chips for the Big Idea
  const bigIdeaRefinements = [
    { label: 'Discernment Focus', text: 'Godly discernment requires stepping away from worldly compromise and aligning our daily decisions with the Holy Spirit.' },
    { label: 'Spiritual Posture', text: 'True spiritual growth begins with an uncompromising commitment to God-first obedience and inner stillness.' },
    { label: 'Relational Health', text: 'Healing our relationships requires establishing biblical boundaries, walking in love, and releasing past grievances.' }
  ];

  // Contextual smart suggestion pills per question
  const questionSuggestions: Record<number, string[]> = {
    0: [
      'Consecrate 15 minutes of uninterrupted morning prayer.',
      'Identify and cut off toxic relational compromises.',
      'Fast and seek divine direction for major life decisions.'
    ],
    1: [
      'Proverbs 4:23 — Guard your heart above all else.',
      'Romans 12:2 — Be transformed by the renewal of your mind.',
      '1 Corinthians 13:4-8 — Love is patient and kind.'
    ],
    2: [
      'Write down personal non-negotiables before next Sunday.',
      'Have an honest, gracious reconciliation conversation.',
      'Memorize and meditate on the anchor scripture daily.'
    ]
  };

  $effect(() => {
    if (webinar) {
      bigIdea = webinar.big_idea || '';
      actionFocus = webinar.action_focus || 'Spiritual Focus';
      if (webinar.clarification_answers && webinar.clarification_answers.length >= 3) {
        qAnswers = [...webinar.clarification_answers];
      }
    }
  });

  function handleBigIdeaChange() {
    queueAutoSave({ big_idea: bigIdea });
  }

  function applyBigIdeaSuggestion(text: string) {
    bigIdea = text;
    handleBigIdeaChange();
    showToast('success', 'Big Idea Updated', 'Applied suggestion to the core message.');
  }

  function handleActionFocusChange(val: string) {
    actionFocus = val;
    queueAutoSave({ action_focus: val });
  }

  function handleAnswerChange() {
    queueAutoSave({ clarification_answers: qAnswers });
  }

  function applyAnswerSuggestion(qIdx: number, text: string) {
    qAnswers[qIdx] = text;
    handleAnswerChange();
  }

  async function handleGenerateCampaign() {
    if (!webinar) return;

    showSpinner('Generating email campaign, 10 actionable quotes, and video hooks...');
    try {
      const res = await api.generateCampaign({
        webinar_id: webinar.id,
        big_idea: bigIdea,
        action_focus: actionFocus,
        clarification_answers: qAnswers,
        sign_off_name: webinar.sign_off_name || 'Dr. Mayaki',
        episode_number: webinar.episode_number || '7',
        google_meet_link: webinar.google_meet_link || '',
        episode_date_time: webinar.episode_date_time || ''
      });

      showToast('success', 'Generation Complete', 'All campaign assets created successfully.');
      
      // Update local store with generated data
      activeWebinar.set(res.webinar);
      currentStage.set('workspace');
    } catch (err: any) {
      showToast('error', 'Generation Failed', err.message);
    } finally {
      hideSpinner();
    }
  }
</script>

<div class="clarify-stage-container max-w-4xl mx-auto space-y-6" role="main" aria-label="Clarify and Shape Strategy">
  <!-- Minimalist Stage Header -->
  <div class="text-center space-y-2">
    <div class="apple-category-eyebrow">
      <i class="ti ti-adjustments mr-1"></i> Alignment & Strategy
    </div>
    <h1 class="text-2xl sm:text-3xl font-semibold text-main tracking-tight">Clarify & Shape Campaign Focus</h1>
    <p class="text-xs sm:text-sm text-dimmed max-w-xl mx-auto leading-relaxed">
      Refine the core theological message and audience action angle before generating follow-up materials.
    </p>

    <!-- Apple Segmented Control for Phases -->
    <div class="flex justify-center pt-3">
      <nav class="apple-segmented-control" aria-label="Clarify stage phases">
        <button
          type="button"
          class="segment-btn {phase === 1 ? 'active' : ''}"
          onclick={() => (phase = 1)}
          aria-current={phase === 1 ? 'page' : undefined}
        >
          <i class="ti ti-bulb"></i>
          <span>1. Core Message</span>
        </button>
        <button
          type="button"
          class="segment-btn {phase === 2 ? 'active' : ''}"
          onclick={() => (phase = 2)}
          aria-current={phase === 2 ? 'page' : undefined}
        >
          <i class="ti ti-help"></i>
          <span>2. Clarifications</span>
          <span class="segment-badge">{answeredCount}/{questions.length}</span>
        </button>
      </nav>
    </div>
  </div>

  {#if phase === 1}
    <!-- PHASE 1: Big Idea & Action Focus -->
    <div class="space-y-5">
      <!-- Proposed Big Idea Editor Card -->
      <div class="card glass-card p-6">
        <div class="flex items-center justify-between mb-3">
          <label for="clarify-big-idea" class="text-sm font-semibold text-main flex items-center gap-2">
            <i class="ti ti-bulb text-[var(--gold-400)]"></i>
            <span>Core Message / Big Idea</span>
          </label>
          <span class="text-xs text-dimmed font-mono">{bigIdea.length} characters</span>
        </div>

        <textarea
          id="clarify-big-idea"
          rows="4"
          bind:value={bigIdea}
          oninput={handleBigIdeaChange}
          class="studio-textarea text-sm leading-relaxed"
          placeholder="Refine the single overarching truth of this sermon..."
        ></textarea>

        <!-- Quick Refinement Suggestions -->
        <div class="mt-4 pt-3 border-t border-[var(--border-color)]">
          <span class="text-xs text-dimmed block mb-2 font-medium">Quick Suggestions:</span>
          <div class="flex flex-wrap gap-2">
            {#each bigIdeaRefinements as ref}
              <button
                type="button"
                class="apple-action-chip text-xs"
                onclick={() => applyBigIdeaSuggestion(ref.text)}
                title={ref.text}
              >
                <i class="ti ti-sparkles text-[11px] text-[var(--gold-400)]"></i>
                <span>{ref.label}</span>
              </button>
            {/each}
          </div>
        </div>
      </div>

      <!-- Action Focus Selection -->
      <div class="card glass-card p-6">
        <div class="mb-4">
          <div class="flex items-center justify-between">
            <span class="text-sm font-semibold text-main flex items-center gap-2">
              <i class="ti ti-target text-[var(--gold-400)]"></i>
              <span>Primary Action Angle</span>
            </span>
            {#if webinar?.action_focus_suggestion}
              <span class="badge badge-gold text-xs">
                AI Match: {actionFocus}
              </span>
            {/if}
          </div>
          {#if webinar?.action_focus_suggestion}
            <p class="text-xs text-dimmed mt-1 leading-relaxed">
              {webinar.action_focus_suggestion}
            </p>
          {/if}
        </div>

        <div class="apple-selectable-grid" role="radiogroup" aria-label="Choose primary action focus">
          {#each focusOptions as opt}
            {@const isChecked = actionFocus === opt.id}
            <div
              class="apple-card-selectable {isChecked ? 'selected' : ''}"
              onclick={() => handleActionFocusChange(opt.id)}
              role="radio"
              aria-checked={isChecked}
              tabindex="0"
              onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && handleActionFocusChange(opt.id)}
            >
              <div class="apple-card-selectable-header">
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-xl bg-[rgba(255,255,255,0.06)] flex items-center justify-center {isChecked ? 'text-[var(--gold-400)] bg-[rgba(197,160,89,0.18)]' : 'text-dimmed'} transition-colors">
                    <i class="ti {opt.icon} text-lg"></i>
                  </div>
                  <span class="text-sm font-semibold text-main">{opt.title}</span>
                </div>
                <div class="apple-card-radio-indicator" aria-hidden="true"></div>
              </div>
              <p class="text-xs text-dimmed leading-relaxed mt-2">{opt.desc}</p>
            </div>
          {/each}
        </div>
      </div>

      <!-- Navigation Buttons -->
      <div class="flex justify-between items-center pt-2">
        <button type="button" class="btn-apple-secondary" onclick={() => currentStage.set('upload')}>
          <i class="ti ti-arrow-left"></i>
          <span>Back</span>
        </button>
        <button type="button" class="btn-apple-primary" onclick={() => (phase = 2)}>
          <span>Continue to Clarifications</span>
          <i class="ti ti-arrow-right"></i>
        </button>
      </div>
    </div>
  {:else}
    <!-- PHASE 2: Clarification Questions -->
    <div class="space-y-5">
      <div class="card glass-card p-6">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-base font-semibold text-main flex items-center gap-2">
              <i class="ti ti-help-circle text-[var(--gold-400)]"></i>
              <span>Answer Transcript Clarifications</span>
            </h2>
            <p class="text-xs text-dimmed mt-1">
              Provide specific context to calibrate the email prose, quotes, and video hooks.
            </p>
          </div>
          <span class="badge badge-gold font-mono text-xs">{answeredCount} of {questions.length} answered</span>
        </div>

        <div class="space-y-4 mt-4">
          {#each questions as q, idx}
            <div class="apple-clarify-card">
              <div class="flex items-start gap-3 mb-2.5">
                <div class="apple-step-badge">0{idx + 1}</div>
                <div class="flex-1">
                  <label for="clarify-answer-{idx}" class="text-sm font-semibold text-main block mb-0.5">
                    {q}
                  </label>
                  <span class="text-xs text-dimmed">Type your clarification or pick a suggestion below:</span>
                </div>
              </div>

              <textarea
                id="clarify-answer-{idx}"
                rows="2"
                bind:value={qAnswers[idx]}
                oninput={handleAnswerChange}
                class="studio-textarea text-sm"
                placeholder="Type clarification or select a suggestion below..."
              ></textarea>

              <!-- Smart Contextual Pills -->
              {#if questionSuggestions[idx]}
                <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] text-muted mr-1">Suggestions:</span>
                  {#each questionSuggestions[idx] as sug}
                    <button
                      type="button"
                      class="apple-action-chip text-xs"
                      onclick={() => applyAnswerSuggestion(idx, sug)}
                    >
                      <i class="ti ti-plus text-[10px] text-[var(--gold-400)]"></i>
                      <span>{sug}</span>
                    </button>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      </div>

      <!-- Navigation Buttons -->
      <div class="flex justify-between items-center pt-2">
        <button type="button" class="btn-apple-secondary" onclick={() => (phase = 1)}>
          <i class="ti ti-arrow-left"></i>
          <span>Back to Core Message</span>
        </button>
        <button type="button" class="btn-apple-primary" onclick={handleGenerateCampaign}>
          <i class="ti ti-wand"></i>
          <span>Generate Campaign Materials</span>
        </button>
      </div>
    </div>
  {/if}
</div>
