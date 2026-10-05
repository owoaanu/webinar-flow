<script lang="ts">
  import { onMount } from 'svelte';
  import {
    currentStage,
    isGlobalLoading,
    loadingMessage,
    loadInitialData
  } from './lib/stores/webinar';

  import Navbar from './lib/components/Navbar.svelte';
  import Stepper from './lib/components/Stepper.svelte';
  import LibraryStage from './lib/components/stages/LibraryStage.svelte';
  import UploadStage from './lib/components/stages/UploadStage.svelte';
  import ClarifyStage from './lib/components/stages/ClarifyStage.svelte';
  import WorkspaceStage from './lib/components/stages/WorkspaceStage.svelte';
  import PublishStage from './lib/components/stages/PublishStage.svelte';
  import KeyboardShortcutsModal from './lib/components/KeyboardShortcutsModal.svelte';

  let isShortcutsOpen = $state<boolean>(false);

  function handleKeydown(e: KeyboardEvent) {
    // Ignore when typing inside an input/textarea
    const target = e.target as HTMLElement;
    const isEditing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

    if (e.key === '?' && !isEditing) {
      e.preventDefault();
      isShortcutsOpen = !isShortcutsOpen;
    } else if (e.key === 'Escape' && isShortcutsOpen) {
      isShortcutsOpen = false;
    }
  }

  onMount(() => {
    loadInitialData();
    window.addEventListener('keydown', handleKeydown);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
    };
  });
</script>

<div class="app-container">
  <!-- Accessibility Skip Navigation Link -->
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <!-- Top Navigation Header -->
  <Navbar onOpenShortcuts={() => (isShortcutsOpen = true)} />

  <main id="main-content" class="main-content" tabindex="-1">
    <!-- 4-Stage Progress Stepper -->
    <Stepper />

    <!-- Active Stage View -->
    {#if $currentStage === 'library'}
      <LibraryStage />
    {:else if $currentStage === 'upload'}
      <UploadStage />
    {:else if $currentStage === 'clarify'}
      <ClarifyStage />
    {:else if $currentStage === 'workspace'}
      <WorkspaceStage />
    {:else if $currentStage === 'publish'}
      <PublishStage />
    {/if}
  </main>

  <!-- Global Loading Spinner Overlay -->
  {#if $isGlobalLoading}
    <div class="app-spinner-overlay" role="status" aria-live="polite">
      <div class="spinner-content">
        <div class="loader-ripple">
          <div></div>
          <div></div>
        </div>
        <p class="font-medium text-sm mt-3">{$loadingMessage}</p>
      </div>
    </div>
  {/if}

  <!-- Keyboard Shortcuts Helper Modal -->
  <KeyboardShortcutsModal
    isOpen={isShortcutsOpen}
    onClose={() => (isShortcutsOpen = false)}
  />
</div>
