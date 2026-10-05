<script lang="ts">
  import { currentStage, activeWebinar, type Stage } from '../stores/webinar';

  const steps: { id: Stage; num: number; label: string }[] = [
    { id: 'upload', num: 1, label: 'Upload' },
    { id: 'clarify', num: 2, label: 'Clarify' },
    { id: 'workspace', num: 3, label: 'Workspace' },
    { id: 'publish', num: 4, label: 'Publish' }
  ];

  function getStepStatus(stepId: Stage, current: Stage): 'active' | 'completed' | '' {
    const order: Stage[] = ['upload', 'clarify', 'workspace', 'publish'];
    const currentIdx = order.indexOf(current);
    const stepIdx = order.indexOf(stepId);

    if (current === stepId) return 'active';
    if (currentIdx > stepIdx && currentIdx !== -1) return 'completed';
    return '';
  }

  function canNavigateTo(stepId: Stage): boolean {
    if (!$activeWebinar) return stepId === 'upload';
    return true;
  }

  function handleStepClick(stepId: Stage) {
    if (canNavigateTo(stepId)) {
      currentStage.set(stepId);
    }
  }
</script>

{#if $currentStage !== 'library'}
  <nav class="workflow-steps" aria-label="Workflow progress">
    {#each steps as step}
      {@const status = getStepStatus(step.id, $currentStage)}
      <div
        class="step {status}"
        role="button"
        tabindex="0"
        aria-current={status === 'active' ? 'step' : undefined}
        aria-label={`Step ${step.num}: ${step.label} (${status || 'upcoming'})`}
        title={`Navigate to Step ${step.num}: ${step.label}`}
        onclick={() => handleStepClick(step.id)}
        onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && handleStepClick(step.id)}
      >
        <span class="step-num">{step.num}</span>
        <span class="step-label">{step.label}</span>
      </div>
    {/each}
  </nav>
{/if}
