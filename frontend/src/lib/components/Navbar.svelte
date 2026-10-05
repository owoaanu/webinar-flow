<script lang="ts">
  import { onMount } from 'svelte';
  import { currentStage, activeWebinar } from '../stores/webinar';
  import { api } from '../api';

  interface Props {
    onOpenShortcuts?: () => void;
  }

  let { onOpenShortcuts }: Props = $props();

  let serverOnline = $state<boolean>(false);
  let isLightMode = $state<boolean>(false);

  onMount(async () => {
    // Dark mode is the primary luxury signature brand experience
    const saved = localStorage.getItem('theme');
    isLightMode = saved === 'light';
    applyTheme();

    // Check health
    try {
      const h = await api.checkHealth();
      serverOnline = h.status === 'ok';
    } catch {
      serverOnline = false;
    }
  });

  function toggleTheme() {
    isLightMode = !isLightMode;
    localStorage.setItem('theme', isLightMode ? 'light' : 'dark');
    applyTheme();
  }

  function applyTheme() {
    if (isLightMode) {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }
  }

  function startNewWebinar() {
    activeWebinar.set(null);
    currentStage.set('upload');
  }

  function goToLibrary() {
    currentStage.set('library');
  }
</script>

<header class="app-header glass-header">
  <div
    class="brand cursor-pointer"
    onclick={goToLibrary}
    role="button"
    tabindex="0"
    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && goToLibrary()}
    aria-label="WebinarFlow Home - Return to Library"
  >
    <div class="brand-logo-frame" aria-hidden="true">
      <img src="/[emblem-only] logo.png" alt="God-First Generation Institute Emblem" />
    </div>
    <div class="brand-text">
      <div class="flex items-center gap-2">
        <span class="brand-title">WebinarFlow</span>
        <span class="brand-version-pill">v2.4</span>
      </div>
      <span class="brand-tagline">AI FOLLOW-UP ENGINE &bull; GFGI</span>
    </div>
  </div>

  <nav class="header-right flex items-center gap-3" aria-label="Global header navigation">
    <!-- Server Health Indicator Pill -->
    <div
      class="apple-status-pill {serverOnline ? 'online' : 'offline'}"
      role="status"
      title={serverOnline ? 'Backend API and services operational' : 'Backend degraded or offline'}
      aria-label={serverOnline ? 'Backend status: operational' : 'Backend status: degraded'}
    >
      <span class="status-beacon"></span>
      <span class="status-label">{serverOnline ? 'Online' : 'Degraded'}</span>
    </div>

    <!-- Keyboard Shortcuts Button -->
    <button
      type="button"
      class="btn-icon-apple"
      onclick={onOpenShortcuts}
      title="Keyboard Shortcuts (Press ?)"
      aria-label="Open keyboard shortcuts cheat sheet"
    >
      <i class="ti ti-keyboard"></i>
      <span class="key-hint">?</span>
    </button>

    <!-- Theme Toggle -->
    <button
      type="button"
      class="btn-icon-apple"
      onclick={toggleTheme}
      title={isLightMode ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
      aria-label="Toggle Light and Dark Theme"
    >
      <i class="ti {isLightMode ? 'ti-moon' : 'ti-sun'}"></i>
    </button>

    <!-- Start New Webinar Button -->
    <button type="button" class="btn-apple-primary" onclick={startNewWebinar}>
      <i class="ti ti-plus"></i>
      <span>New Session</span>
    </button>
  </nav>
</header>
