<script lang="ts">
  interface Props {
    isOpen: boolean;
    onClose: () => void;
  }

  let { isOpen, onClose }: Props = $props();

  const shortcuts = [
    { key: '?', desc: 'Toggle keyboard shortcuts dialog', category: 'Global' },
    { key: 'Esc', desc: 'Close any active modal or overlay', category: 'Global' },
    { key: '/', desc: 'Focus search bar in Library', category: 'Library' },
    { key: '← / →', desc: 'Navigate to previous / next quote', category: 'Quote Studio' },
    { key: 'Ctrl/Cmd + S', desc: 'Save quote customizations to database', category: 'Quote Studio' },
    { key: 'Ctrl/Cmd + Enter', desc: 'Download current quote graphic as PNG', category: 'Quote Studio' },
    { key: 'W', desc: 'Auto-fit font size to speech bubble', category: 'Quote Studio' }
  ];
</script>

{#if isOpen}
  <div
    class="modal-overlay"
    onclick={(e) => e.target === e.currentTarget && onClose()}
    onkeydown={(e) => e.key === 'Escape' && onClose()}
    role="dialog"
    aria-modal="true"
    aria-labelledby="shortcuts-modal-title"
    tabindex="-1"
  >
    <div class="modal-card max-w-lg w-[95vw]">
      <div class="modal-header justify-between">
        <div class="flex items-center gap-3">
          <div class="modal-icon-badge">
            <i class="ti ti-keyboard accent-gold"></i>
          </div>
          <div>
            <h2 id="shortcuts-modal-title" class="text-lg font-semibold">Keyboard Shortcuts</h2>
            <p class="text-xs text-dimmed">Power-user accelerators for faster workflow</p>
          </div>
        </div>
        <button class="btn-icon" onclick={onClose} title="Close shortcuts (Esc)">
          <i class="ti ti-x"></i>
        </button>
      </div>

      <div class="modal-body p-4 space-y-4">
        <div class="space-y-2">
          {#each shortcuts as sc}
            <div class="flex items-center justify-between p-2 rounded bg-[rgba(0,0,0,0.15)] border border-[var(--border-color)]">
              <span class="text-sm">{sc.desc}</span>
              <kbd class="shortcut-key font-mono text-xs px-2 py-1 rounded bg-[rgba(197,160,89,0.15)] text-[var(--gold-500)] border border-[rgba(197,160,89,0.3)]">
                {sc.key}
              </kbd>
            </div>
          {/each}
        </div>
      </div>

      <div class="modal-footer justify-end">
        <button class="btn-secondary" onclick={onClose}>Got It</button>
      </div>
    </div>
  </div>
{/if}
