// Toast Notification Helper using simple-notify
function showNotify(status, title, text) {
    new Notify({
        status: status,
        title: title,
        text: text,
        effect: 'fade',
        speed: 300,
        autoclose: true,
        autotimeout: 4000,
        position: 'right top'
    });
}

// State Management
const state = {
    activeWebinarId: null,
    step: 'library', // Default step is 'library'
    lists: [],
    templates: [],
    transcriptText: '',
    selectedFile: null,
    generatedData: null,
    campaignId: null,
    campaignStatus: 'draft', // 'draft', 'staged', 'sent'
    testSent: false,
    
    // Autosave sync state
    isDirty: false,
    syncing: false,
    pendingUpdates: {},

    // Quotes & Graphic Studio State
    quotes: [],
    selectedQuoteIndices: new Set(),
    activeStudioQuoteIndex: 0,
    quoteTemplateImg: null,
    activeWebinar: null,
    studioDraft: {
        textAlign: 'center',
        fontWeight: '500',
        fontStyle: 'normal'
    }
};

// UI Elements
const els = {
    serverStatus: document.getElementById('server-status'),
    templateSelect: document.getElementById('template-select'),
    episodeNumber: document.getElementById('episode-number'),
    signOffName: document.getElementById('sign-off-name'),
    meetLink: document.getElementById('meet-link'),
    episodeDate: document.getElementById('episode-date'),
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    fileInfo: document.getElementById('file-info'),
    selectedFileName: document.getElementById('selected-file-name'),
    selectedFileSize: document.getElementById('selected-file-size'),
    removeFileBtn: document.getElementById('remove-file-btn'),
    analyzeBtn: document.getElementById('analyze-btn'),
    
    // Stages
    stageLibrary: document.getElementById('stage-library-view'),
    stageUpload: document.getElementById('stage-upload-view'),
    stageClarify: document.getElementById('stage-clarify-view'),
    stageWorkspace: document.getElementById('stage-workspace-view'),
    stagePublish: document.getElementById('stage-publish-view'),
    
    // Stage navigation steps
    stepUpload: document.getElementById('step-upload'),
    stepClarify: document.getElementById('step-clarify'),
    stepWorkspace: document.getElementById('step-workspace'),
    stepPublish: document.getElementById('step-publish'),
    
    // Spinner
    spinner: document.getElementById('spinner-overlay'),
    spinnerMsg: document.getElementById('spinner-message'),
    
    // Stage 2 Clarify
    proposedBigIdea: document.getElementById('proposed-big-idea'),
    contextCluesText: document.getElementById('context-clues-text'),
    actionFocusText: document.getElementById('action-focus-text'),
    q1Label: document.getElementById('q1-label'),
    q1Input: document.getElementById('q1-input'),
    q2Label: document.getElementById('q2-label'),
    q2Input: document.getElementById('q2-input'),
    q3Label: document.getElementById('q3-label'),
    q3Input: document.getElementById('q3-input'),
    generateBtn: document.getElementById('generate-btn'),
    
    // Stage 3 Workspace
    emailSubjectInput: document.getElementById('email-subject-input'),
    emailBodyInput: document.getElementById('email-body-input'),
    emailPreview: document.getElementById('email-preview'),
    verifiedQuotesCount: document.getElementById('verified-quotes-count'),
    quotesGrid: document.getElementById('quotes-grid'),
    videosList: document.getElementById('videos-list'),
    stageCampaignBtn: document.getElementById('stage-campaign-btn'),
    updateCampaignBtn: document.getElementById('update-campaign-btn'),
    sendNowBtn: document.getElementById('send-now-btn'),
    
    // Stage 4 Publish
    launchStatusCircle: document.getElementById('launch-status-circle'),
    launchTitle: document.getElementById('launch-title'),
    launchSubtitle: document.getElementById('launch-subtitle'),
    detailSubject: document.getElementById('detail-subject'),
    detailList: document.getElementById('detail-list'),
    detailCampaignId: document.getElementById('detail-campaign-id'),
    detailTestBadge: document.getElementById('detail-test-badge'),
    testBlock: document.getElementById('test-block'),
    testEmailInput: document.getElementById('test-email-input'),
    sendTestBtn: document.getElementById('send-test-btn'),
    approvalGate: document.getElementById('approval-gate'),
    approveSendBtn: document.getElementById('approve-send-btn'),
    
    // Navigation / Action Buttons
    btnStartNew: document.getElementById('btn-start-new'),
    uploadBackToLibBtn: document.getElementById('upload-back-to-lib-btn'),
    publishToLibBtn: document.getElementById('publish-to-lib-btn'),
    publishToWorkspaceBtn: document.getElementById('publish-to-workspace-btn'),
    backToClarifyBtn: document.getElementById('back-to-clarify-btn'),
    clarifyP1BackBtn: document.getElementById('clarify-p1-back-btn'),
    clarifyP1NextBtn: document.getElementById('clarify-p1-next-btn'),
    clarifyP2BackBtn: document.getElementById('clarify-p2-back-btn'),

    // Quotes Batch & Studio Elements
    quotesBatchBar: document.getElementById('quotes-batch-bar'),
    selectAllQuotesCheckbox: document.getElementById('select-all-quotes-checkbox'),
    selectedQuotesBadge: document.getElementById('selected-quotes-badge'),
    openStudioBatchBtn: document.getElementById('open-studio-batch-btn'),
    downloadSelectedZipBtn: document.getElementById('download-selected-zip-btn'),
    
    // Quote Studio Modal Elements
    quoteStudioModal: document.getElementById('quote-studio-modal'),
    closeQuoteStudioBtn: document.getElementById('close-quote-studio-btn'),
    studioCloseBottomBtn: document.getElementById('studio-close-bottom-btn'),
    studioPrevQuoteBtn: document.getElementById('studio-prev-quote-btn'),
    studioNextQuoteBtn: document.getElementById('studio-next-quote-btn'),
    studioQuoteCounter: document.getElementById('studio-quote-counter'),
    studioVerbatimTag: document.getElementById('studio-verbatim-tag'),
    studioCanvas: document.getElementById('quote-studio-canvas'),
    studioQuoteText: document.getElementById('studio-quote-text'),
    quoteCharCount: document.getElementById('quote-char-count'),
    studioFontsizeSlider: document.getElementById('studio-fontsize-slider'),
    studioFontsizeVal: document.getElementById('studio-fontsize-val'),
    studioAutofitBtn: document.getElementById('studio-autofit-btn'),
    studioLineheightSlider: document.getElementById('studio-lineheight-slider'),
    studioLineheightVal: document.getElementById('studio-lineheight-val'),
    studioFontfamilySelect: document.getElementById('studio-fontfamily-select'),
    studioEpisodeInput: document.getElementById('studio-episode-input'),
    studioSeriesInput: document.getElementById('studio-series-input'),
    studioTitleInput: document.getElementById('studio-title-input'),
    studioResetBtn: document.getElementById('studio-reset-btn'),
    studioSaveBtn: document.getElementById('studio-save-btn'),
    studioDownloadPngBtn: document.getElementById('studio-download-png-btn'),
    alignLeftBtn: document.getElementById('align-left-btn'),
    alignCenterBtn: document.getElementById('align-center-btn'),
    alignRightBtn: document.getElementById('align-right-btn'),
    styleBoldBtn: document.getElementById('style-bold-btn'),
    styleItalicBtn: document.getElementById('style-italic-btn')
};

// Autosave timing
let syncTimeout = null;
let lastSyncTime = 0;
const SYNC_DELAY_MS = 8000;       // 8 seconds delay after typing ceases
const SYNC_THROTTLE_MS = 15000;   // At least 15 seconds spaced between sync requests

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
    setupThemeToggle();
    checkServerHealth();
    fetchListsAndTemplates();
    loadWebinarLibrary();
    setupEventListeners();
    setupAccordionToggle();
});

// Theme Toggle Logic
function setupThemeToggle() {
    const themeToggleBtn = document.getElementById('theme-toggle');
    if (!themeToggleBtn) return;
    
    const savedTheme = localStorage.getItem('theme');
    const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
    
    if (savedTheme === 'light' || (!savedTheme && prefersLight)) {
        document.body.classList.add('light-mode');
        themeToggleBtn.innerHTML = '<i class="ti ti-moon"></i>';
    } else {
        document.body.classList.remove('light-mode');
        themeToggleBtn.innerHTML = '<i class="ti ti-sun"></i>';
    }
    
    themeToggleBtn.addEventListener('click', () => {
        const isLight = document.body.classList.toggle('light-mode');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        themeToggleBtn.innerHTML = isLight ? '<i class="ti ti-moon"></i>' : '<i class="ti ti-sun"></i>';
    });
}

// Server Health check
async function checkServerHealth() {
    try {
        const res = await fetch('/api/health');
        const data = await res.json();
        
        const indicator = els.serverStatus.querySelector('.status-indicator');
        const text = els.serverStatus.querySelector('.status-text');
        
        if (data.status === 'ok') {
            indicator.className = 'status-indicator green';
            text.textContent = 'API Connected';
        } else {
            indicator.className = 'status-indicator yellow';
            text.textContent = 'Degraded';
        }
    } catch (e) {
        const indicator = els.serverStatus.querySelector('.status-indicator');
        const text = els.serverStatus.querySelector('.status-text');
        indicator.className = 'status-indicator red';
        text.textContent = 'API Offline';
    }
}

// Fetch Lists and Templates
async function fetchListsAndTemplates() {
    try {
        const [listsRes, templatesRes] = await Promise.all([
            fetch('/api/lists'),
            fetch('/api/templates')
        ]);
        
        let lists = [];
        if (listsRes.ok) {
            const data = await listsRes.json();
            lists = data.lists || [];
            state.lists = lists;
        }
        populateListsCheckboxes(lists);
        
        let templates = [];
        if (templatesRes.ok) {
            const data = await templatesRes.json();
            templates = data.templates || [];
            state.templates = templates;
        }
        populateTemplatesDropdown(templates);
    } catch (e) {
        console.error("Failed to load listmonk configurations", e);
        populateListsCheckboxes([]);
        populateTemplatesDropdown([]);
    }
}

function populateListsCheckboxes(lists) {
    const groupEl = document.getElementById('lists-checkbox-group');
    if (!groupEl) return;
    
    groupEl.innerHTML = '';
    if (lists && lists.length > 0) {
        lists.forEach(list => {
            const label = document.createElement('label');
            label.className = 'checkbox-label';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = list.id;
            checkbox.name = 'target-list-checkbox';
            
            checkbox.addEventListener('change', () => {
                const selected = getSelectedListIds();
                markDirty('list_ids', selected);
                validateWorkspaceCampaign();
            });
            
            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(` ${list.name} (${list.type})`));
            groupEl.appendChild(label);
        });
    } else {
        groupEl.innerHTML = '<span class="text-xs text-dimmed">No subscriber lists available.</span>';
    }
    
    // Add local fallback checkbox
    const label = document.createElement('label');
    label.className = 'checkbox-label';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = '0'; // 0 indicates local run
    checkbox.name = 'target-list-checkbox';
    checkbox.addEventListener('change', () => {
        const selected = getSelectedListIds();
        markDirty('list_ids', selected);
        validateWorkspaceCampaign();
    });
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(' Local Run (No Listmonk integration)'));
    groupEl.appendChild(label);
}

function getSelectedListIds() {
    const checkboxes = document.querySelectorAll('input[name="target-list-checkbox"]:checked');
    return Array.from(checkboxes).map(cb => parseInt(cb.value));
}

function setSelectedListIds(listIds) {
    const checkboxes = document.querySelectorAll('input[name="target-list-checkbox"]');
    checkboxes.forEach(cb => {
        cb.checked = listIds && listIds.includes(parseInt(cb.value));
    });
}

function populateTemplatesDropdown(templates) {
    if (!els.templateSelect) return;
    
    els.templateSelect.innerHTML = '<option value="">-- No Template (Raw Body Only) --</option>';
    
    // Filter templates to show only campaign type
    const campaignTemplates = templates.filter(t => t.type === 'campaign');
    
    if (campaignTemplates.length > 0) {
        campaignTemplates.forEach(tpl => {
            const opt = document.createElement('option');
            opt.value = tpl.id;
            opt.textContent = tpl.name;
            els.templateSelect.appendChild(opt);
        });
    }
    
    els.templateSelect.disabled = false;
    
    els.templateSelect.addEventListener('change', (e) => {
        const hasSelection = e.target.value !== '';
        document.getElementById('preview-template-btn').disabled = !hasSelection;
        markDirty('template_id', hasSelection ? parseInt(e.target.value) : null);
    });
}

// Validation helper
function validateUploadStage() {
    const fileSelected = state.selectedFile !== null;
    els.analyzeBtn.disabled = !fileSelected;
}

function validateWorkspaceCampaign() {
    const hasSubject = els.emailSubjectInput.value.trim() !== '';
    const hasBody = els.emailBodyInput.value.trim() !== '';
    const hasSignOff = els.signOffName.value.trim() !== '';
    const selectedLists = getSelectedListIds();
    
    const isValid = hasSubject && hasBody && hasSignOff && selectedLists.length > 0;
    
    els.stageCampaignBtn.disabled = !isValid;
    if (els.updateCampaignBtn) els.updateCampaignBtn.disabled = !isValid;
    
    return isValid;
}

// Workflow navigation helper
function setWorkflowStep(stepName) {
    state.step = stepName;
    
    // Toggle status indicator steps header
    const stepsHeader = document.querySelector('.workflow-steps');
    if (stepsHeader) {
        stepsHeader.style.display = (stepName === 'library') ? 'none' : 'flex';
    }
    
    // Toggle active classes on sections
    const stages = {
        'library': els.stageLibrary,
        'upload': els.stageUpload,
        'clarify': els.stageClarify,
        'workspace': els.stageWorkspace,
        'publish': els.stagePublish
    };
    
    Object.keys(stages).forEach(name => {
        const el = stages[name];
        if (el) {
            el.className = (name === stepName) ? 'stage-section active' : 'stage-section';
        }
    });

    if (stepName !== 'library') {
        const stepEls = [
            { el: els.stepUpload, name: 'upload' },
            { el: els.stepClarify, name: 'clarify' },
            { el: els.stepWorkspace, name: 'workspace' },
            { el: els.stepPublish, name: 'publish' }
        ];
        
        let passedActive = false;
        stepEls.forEach(stepObj => {
            if (stepObj.el) {
                if (stepObj.name === stepName) {
                    stepObj.el.className = 'step active';
                    passedActive = true;
                } else if (!passedActive) {
                    stepObj.el.className = 'step completed';
                } else {
                    stepObj.el.className = 'step';
                }
            }
        });
    }
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Event Listeners
function setupEventListeners() {
    // Stage 0 Library Dashboard
    if (els.btnStartNew) els.btnStartNew.addEventListener('click', startNewCampaign);
    if (els.uploadBackToLibBtn) els.uploadBackToLibBtn.addEventListener('click', () => setWorkflowStep('library'));
    if (els.publishToLibBtn) els.publishToLibBtn.addEventListener('click', () => {
        loadWebinarLibrary();
        setWorkflowStep('library');
    });
    if (els.publishToWorkspaceBtn) els.publishToWorkspaceBtn.addEventListener('click', () => {
        setWorkflowStep('workspace');
    });
    
    // Delete Webinar modal buttons
    const cancelDeleteBtn = document.getElementById('delete-cancel-btn');
    const confirmDeleteBtn = document.getElementById('delete-confirm-btn');
    if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', () => {
        document.getElementById('delete-confirm-modal').style.display = 'none';
    });
    if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', confirmDeleteWebinar);

    // Drop Zone events
    if (els.dropZone) {
        els.dropZone.addEventListener('click', () => els.fileInput.click());
        els.dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            els.dropZone.classList.add('dragover');
        });
        els.dropZone.addEventListener('dragleave', () => {
            els.dropZone.classList.remove('dragover');
        });
        els.dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            els.dropZone.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                handleFileSelect(e.dataTransfer.files[0]);
            }
        });
    }
    
    if (els.fileInput) {
        els.fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFileSelect(e.target.files[0]);
            }
        });
    }
    
    if (els.removeFileBtn) {
        els.removeFileBtn.addEventListener('click', () => {
            state.selectedFile = null;
            els.fileInfo.style.display = 'none';
            els.dropZone.style.display = 'block';
            els.fileInput.value = '';
            validateUploadStage();
        });
    }

    // Stage 2 Clarification Navigation & Buttons
    if (els.clarifyP1BackBtn) els.clarifyP1BackBtn.addEventListener('click', () => setWorkflowStep('upload'));
    
    if (els.clarifyP1NextBtn) {
        els.clarifyP1NextBtn.addEventListener('click', () => {
            document.getElementById('clarify-phase-1').style.display = 'none';
            document.getElementById('clarify-phase-2').style.display = 'block';
            document.getElementById('clarify-phase-badge').textContent = "Phase 2: Specific Details";
        });
    }
    
    if (els.clarifyP2BackBtn) {
        els.clarifyP2BackBtn.addEventListener('click', () => {
            document.getElementById('clarify-phase-2').style.display = 'none';
            document.getElementById('clarify-phase-1').style.display = 'block';
            document.getElementById('clarify-phase-badge').textContent = "Phase 1: Core Synthesis";
        });
    }

    // Stage 3 Workspace Buttons
    if (els.backToClarifyBtn) {
        els.backToClarifyBtn.addEventListener('click', () => {
            document.getElementById('clarify-phase-2').style.display = 'block';
            document.getElementById('clarify-phase-1').style.display = 'none';
            document.getElementById('clarify-phase-badge').textContent = "Phase 2: Specific Details";
            setWorkflowStep('clarify');
        });
    }
    
    if (els.analyzeBtn) els.analyzeBtn.addEventListener('click', triggerAnalysis);
    if (els.generateBtn) els.generateBtn.addEventListener('click', triggerGeneration);
    if (els.stageCampaignBtn) els.stageCampaignBtn.addEventListener('click', triggerCampaignStaging);
    if (els.updateCampaignBtn) els.updateCampaignBtn.addEventListener('click', triggerCampaignUpdate);
    if (els.sendNowBtn) els.sendNowBtn.addEventListener('click', triggerSendNow);
    
    // Quotes / Videos regeneration
    const regenQuotesBtn = document.getElementById('regenerate-quotes-btn');
    const regenVideosBtn = document.getElementById('regenerate-videos-btn');
    if (regenQuotesBtn) regenQuotesBtn.addEventListener('click', triggerQuotesRegeneration);
    if (regenVideosBtn) regenVideosBtn.addEventListener('click', triggerVideosRegeneration);
    
    // Live preview template modal trigger
    const previewTemplateBtn = document.getElementById('preview-template-btn');
    if (previewTemplateBtn) previewTemplateBtn.addEventListener('click', openTemplatePreview);
    
    // Close template preview modals
    const closeTemplateBtn1 = document.getElementById('close-template-preview-btn');
    const closeTemplateBtn2 = document.getElementById('template-preview-close-btn');
    if (closeTemplateBtn1) closeTemplateBtn1.addEventListener('click', () => document.getElementById('template-preview-modal').style.display = 'none');
    if (closeTemplateBtn2) closeTemplateBtn2.addEventListener('click', () => document.getElementById('template-preview-modal').style.display = 'none');

    // Live preview campaign modal trigger
    const previewCampaignBtn = document.getElementById('preview-campaign-btn');
    if (previewCampaignBtn) previewCampaignBtn.addEventListener('click', openCampaignPreviewModal);
    
    // Close campaign preview modals
    const closeCampaignBtn1 = document.getElementById('close-campaign-preview-btn');
    const closeCampaignBtn2 = document.getElementById('preview-modal-close-btn');
    if (closeCampaignBtn1) closeCampaignBtn1.addEventListener('click', () => document.getElementById('campaign-preview-modal').style.display = 'none');
    if (closeCampaignBtn2) closeCampaignBtn2.addEventListener('click', () => document.getElementById('campaign-preview-modal').style.display = 'none');

    // Action inside campaign preview modal
    const previewModalStageBtn = document.getElementById('preview-modal-stage-btn');
    if (previewModalStageBtn) previewModalStageBtn.addEventListener('click', triggerCampaignStaging);

    // Stage 4 Publish Testing Block buttons
    if (els.sendTestBtn) els.sendTestBtn.addEventListener('click', triggerTestSend);
    if (els.approveSendBtn) els.approveSendBtn.addEventListener('click', triggerFinalCampaignSend);

    // Quotes Batch Actions
    if (els.selectAllQuotesCheckbox) els.selectAllQuotesCheckbox.addEventListener('change', toggleSelectAllQuotes);
    if (els.openStudioBatchBtn) els.openStudioBatchBtn.addEventListener('click', openStudioForFirstSelected);
    if (els.downloadSelectedZipBtn) els.downloadSelectedZipBtn.addEventListener('click', downloadSelectedQuotesZip);

    // Quote Studio Modal Controls
    if (els.closeQuoteStudioBtn) els.closeQuoteStudioBtn.addEventListener('click', closeQuoteStudio);
    if (els.studioCloseBottomBtn) els.studioCloseBottomBtn.addEventListener('click', closeQuoteStudio);
    if (els.studioPrevQuoteBtn) els.studioPrevQuoteBtn.addEventListener('click', () => navigateStudioQuote(-1));
    if (els.studioNextQuoteBtn) els.studioNextQuoteBtn.addEventListener('click', () => navigateStudioQuote(1));

    if (els.studioQuoteText) els.studioQuoteText.addEventListener('input', handleStudioTextChange);
    if (els.studioFontsizeSlider) els.studioFontsizeSlider.addEventListener('input', handleStudioFontSizeChange);
    if (els.studioLineheightSlider) els.studioLineheightSlider.addEventListener('input', handleStudioLineHeightChange);
    if (els.studioFontfamilySelect) els.studioFontfamilySelect.addEventListener('change', handleStudioFontFamilyChange);
    if (els.studioEpisodeInput) els.studioEpisodeInput.addEventListener('input', handleStudioMetaChange);
    if (els.studioSeriesInput) els.studioSeriesInput.addEventListener('input', handleStudioMetaChange);
    if (els.studioTitleInput) els.studioTitleInput.addEventListener('input', handleStudioMetaChange);

    if (els.studioAutofitBtn) els.studioAutofitBtn.addEventListener('click', autoFitQuoteFontSize);
    if (els.alignLeftBtn) els.alignLeftBtn.addEventListener('click', () => setStudioTextAlign('left'));
    if (els.alignCenterBtn) els.alignCenterBtn.addEventListener('click', () => setStudioTextAlign('center'));
    if (els.alignRightBtn) els.alignRightBtn.addEventListener('click', () => setStudioTextAlign('right'));
    if (els.styleBoldBtn) els.styleBoldBtn.addEventListener('click', toggleStudioFontWeight);
    if (els.styleItalicBtn) els.styleItalicBtn.addEventListener('click', toggleStudioFontStyle);
    if (els.studioResetBtn) els.studioResetBtn.addEventListener('click', resetStudioQuoteFormatting);
    if (els.studioSaveBtn) els.studioSaveBtn.addEventListener('click', saveQuoteChanges);
    if (els.studioDownloadPngBtn) els.studioDownloadPngBtn.addEventListener('click', () => downloadSingleQuote(state.activeStudioQuoteIndex));

    // Live editor preview sync & validation
    if (els.emailSubjectInput) {
        els.emailSubjectInput.addEventListener('input', (e) => {
            markDirty('email_subject', e.target.value);
            validateWorkspaceCampaign();
        });
    }
    if (els.emailBodyInput) {
        els.emailBodyInput.addEventListener('input', (e) => {
            updateEmailPreview(e.target.value);
            markDirty('email_body_markdown', e.target.value);
            validateWorkspaceCampaign();
        });
    }
    
    // Configuration details inputs autosave triggers
    if (els.episodeNumber) els.episodeNumber.addEventListener('input', (e) => markDirty('episode_number', e.target.value));
    if (els.signOffName) {
        els.signOffName.addEventListener('input', (e) => {
            markDirty('sign_off_name', e.target.value);
            validateWorkspaceCampaign();
        });
    }
    if (els.meetLink) els.meetLink.addEventListener('input', (e) => markDirty('google_meet_link', e.target.value));
    if (els.episodeDate) els.episodeDate.addEventListener('input', (e) => markDirty('episode_date_time', e.target.value));

    // Clarification Stage inputs autosave triggers
    if (els.proposedBigIdea) els.proposedBigIdea.addEventListener('input', (e) => markDirty('big_idea', e.target.value));
    if (els.q1Input) els.q1Input.addEventListener('input', triggerClarificationAnswersSync);
    if (els.q2Input) els.q2Input.addEventListener('input', triggerClarificationAnswersSync);
    if (els.q3Input) els.q3Input.addEventListener('input', triggerClarificationAnswersSync);
    
    document.querySelectorAll('input[name="action-focus-radio"]').forEach(radio => {
        radio.addEventListener('change', (e) => markDirty('action_focus', e.target.value));
    });

    // Inner Workspace tabs
    document.querySelectorAll('.w-tab').forEach(tabBtn => {
        tabBtn.addEventListener('click', () => {
            document.querySelectorAll('.w-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.workspace-panel').forEach(p => p.classList.remove('active'));
            
            tabBtn.classList.add('active');
            const targetId = tabBtn.getAttribute('data-target');
            const panel = document.getElementById(targetId);
            if (panel) panel.classList.add('active');
        });
    });
}

function triggerClarificationAnswersSync() {
    const answers = [
        els.q1Input.value,
        els.q2Input.value,
        els.q3Input.value
    ];
    markDirty('clarification_answers', answers);
}

function handleFileSelect(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['vtt', 'srt', 'txt'].includes(ext)) {
        showNotify('warning', 'Invalid File', "Please upload WebVTT, SRT, or TXT subtitle transcripts.");
        return;
    }
    
    state.selectedFile = file;
    els.selectedFileName.textContent = file.name;
    els.selectedFileSize.textContent = formatBytes(file.size);
    
    els.dropZone.style.display = 'none';
    els.fileInfo.style.display = 'flex';
    validateUploadStage();
}

function formatBytes(bytes, decimals = 2) {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

// Show/Hide Spinner Overlay
function showSpinner(msg) {
    els.spinnerMsg.textContent = msg;
    els.spinner.style.display = 'flex';
}

function hideSpinner() {
    els.spinner.style.display = 'none';
}

// -------------------------------------------------------------
// Stage 0: Load Library List
// -------------------------------------------------------------
async function loadWebinarLibrary() {
    try {
        const res = await fetch('/api/webinars');
        if (!res.ok) throw new Error("Failed to load webinars.");
        
        const data = await res.json();
        const webinars = data.webinars || [];
        
        const tbody = document.getElementById('library-tbody');
        tbody.innerHTML = '';
        
        if (webinars.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                        No campaigns created yet. Click "New Campaign" to get started.
                    </td>
                </tr>
            `;
            return;
        }
        
        webinars.forEach(web => {
            const tr = document.createElement('tr');
            
            const title = web.title || "Untitled Campaign";
            const status = web.campaign_status || "draft";
            const currentStage = web.current_stage || "upload";
            const updatedAt = web.updated_at ? new Date(web.updated_at).toLocaleString() : "N/A";
            
            let statusBadge = `<span class="badge badge-gold">Draft</span>`;
            if (status === 'staged') {
                statusBadge = `<span class="badge badge-success">Staged</span>`;
            } else if (status === 'sent') {
                statusBadge = `<span class="badge badge-success" style="background:#2e7d32; color:#fff; border-color:#2e7d32;">Sent</span>`;
            }
            
            tr.innerHTML = `
                <td><strong>${title}</strong></td>
                <td>${statusBadge}</td>
                <td><span style="text-transform: capitalize;">${currentStage}</span></td>
                <td>${updatedAt}</td>
                <td class="actions-cell" style="text-align: right; padding-right: 1.5rem;">
                    <div style="display: inline-flex; align-items: center; gap: 0.5rem; justify-content: flex-end;">
                        <button class="btn-secondary btn-small load-workspace-btn" data-id="${web.id}">
                            <i class="ti ti-folder" style="font-size: 12px; margin-right: 0.25rem;"></i>
                            <span>Load</span>
                        </button>
                        <button class="btn-secondary btn-small delete-webinar-btn" data-id="${web.id}" style="color: var(--accent-red); border-color: rgba(232, 101, 101, 0.4); background: rgba(232, 101, 101, 0.05);" title="Delete Campaign">
                            <i class="ti ti-trash" style="font-size: 12px;"></i>
                        </button>
                    </div>
                </td>
            `;
            
            tbody.appendChild(tr);
        });
        
        setupLibraryRowEvents();
    } catch (e) {
        console.error("Failed to fetch library list", e);
    }
}

function setupLibraryRowEvents() {
    // Load workspace click
    document.querySelectorAll('.load-workspace-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            loadWebinarWorkspace(id);
        });
    });
    
    // Delete trigger click
    document.querySelectorAll('.delete-webinar-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.getAttribute('data-id'));
            promptDeleteWebinar(id);
        });
    });
}

function startNewCampaign() {
    // Reset state variables
    state.activeWebinarId = null;
    state.transcriptText = '';
    state.selectedFile = null;
    state.generatedData = null;
    state.campaignId = null;
    state.campaignStatus = 'draft';
    state.isDirty = false;
    state.pendingUpdates = {};
    
    // Clear forms
    if (els.fileInput) els.fileInput.value = '';
    if (els.fileInfo) els.fileInfo.style.display = 'none';
    if (els.dropZone) els.dropZone.style.display = 'block';
    
    els.proposedBigIdea.value = '';
    els.q1Input.value = '';
    els.q2Input.value = '';
    els.q3Input.value = '';
    
    els.emailSubjectInput.value = '';
    els.emailBodyInput.value = '';
    els.emailPreview.innerHTML = '';
    
    els.quotesGrid.innerHTML = '';
    els.videosList.innerHTML = '';
    
    els.episodeNumber.value = '7';
    els.signOffName.value = 'Dr. Mayaki';
    els.meetLink.value = 'https://meet.google.com/oyk-qxzx-jys';
    els.episodeDate.value = 'Tuesday, August 11th, 2026 at 8:00 PM WAT / 3 pm EST';
    
    setSelectedListIds([]);
    els.templateSelect.value = '';
    document.getElementById('preview-template-btn').disabled = true;
    
    setReadOnlyMode(false);
    validateUploadStage();
    
    // Show stage upload section
    setWorkflowStep('upload');
}

// -------------------------------------------------------------
// Webinar Load Workspace logic
// -------------------------------------------------------------
async function loadWebinarWorkspace(id) {
    showSpinner("Loading workspace...");
    try {
        const res = await fetch(`/api/webinars/${id}`);
        if (!res.ok) throw new Error("Failed to fetch webinar details.");
        
        const webinar = await res.json();
        
        state.activeWebinarId = webinar.id;
        state.activeWebinar = webinar;
        state.transcriptText = webinar.transcript_text;
        state.campaignId = webinar.campaign_id;
        state.campaignStatus = webinar.campaign_status || 'draft';
        state.isDirty = false;
        state.pendingUpdates = {};
        
        // Load cached inputs if any exist in localStorage
        const cacheKey = 'webinar_flow_cache_' + id;
        const cached = JSON.parse(localStorage.getItem(cacheKey) || '{}');
        
        // Merge DB with cached values (cached values override if present)
        const bigIdea = cached.big_idea !== undefined ? cached.big_idea : (webinar.big_idea || '');
        const actionFocus = cached.action_focus !== undefined ? cached.action_focus : (webinar.action_focus || 'Spiritual Focus');
        const signOff = cached.sign_off_name !== undefined ? cached.sign_off_name : (webinar.sign_off_name || 'Dr. Mayaki');
        const episodeNum = cached.episode_number !== undefined ? cached.episode_number : (webinar.episode_number || '7');
        const meetLinkVal = cached.google_meet_link !== undefined ? cached.google_meet_link : (webinar.google_meet_link || '');
        const episodeDateVal = cached.episode_date_time !== undefined ? cached.episode_date_time : (webinar.episode_date_time || '');
        const emailSubjectVal = cached.email_subject !== undefined ? cached.email_subject : (webinar.email_subject || '');
        const emailBodyVal = cached.email_body_markdown !== undefined ? cached.email_body_markdown : (webinar.email_body_markdown || '');
        const selectedListIds = cached.list_ids !== undefined ? cached.list_ids : (webinar.list_ids || []);
        const selectedTemplateId = cached.template_id !== undefined ? cached.template_id : (webinar.template_id || null);
        
        // Populate inputs
        els.proposedBigIdea.value = bigIdea;
        els.signOffName.value = signOff;
        els.episodeNumber.value = episodeNum;
        els.meetLink.value = meetLinkVal;
        els.episodeDate.value = episodeDateVal;
        els.emailSubjectInput.value = emailSubjectVal;
        els.emailBodyInput.value = emailBodyVal;
        
        // Context clues
        els.contextCluesText.textContent = webinar.context_clues || "No scriptural discrepancies detected.";
        els.actionFocusText.textContent = webinar.action_focus_suggestion || "No action focus recommendation.";
        
        // Radio focus selection
        const radio = document.querySelector(`input[name="action-focus-radio"][value="${actionFocus}"]`);
        if (radio) radio.checked = true;
        
        // Questions & Answers
        const qList = webinar.questions || [];
        const aList = cached.clarification_answers !== undefined ? cached.clarification_answers : (webinar.clarification_answers || []);
        if (qList.length >= 3) {
            els.q1Label.innerHTML = `<i class="ti ti-help accent-gold-text"></i> ${qList[0]}`;
            els.q2Label.innerHTML = `<i class="ti ti-help accent-gold-text"></i> ${qList[1]}`;
            els.q3Label.innerHTML = `<i class="ti ti-help accent-gold-text"></i> ${qList[2]}`;
        }
        els.q1Input.value = aList[0] || '';
        els.q2Input.value = aList[1] || '';
        els.q3Input.value = aList[2] || '';
        
        // Select templates & lists
        els.templateSelect.value = selectedTemplateId !== null ? selectedTemplateId : '';
        document.getElementById('preview-template-btn').disabled = (els.templateSelect.value === '');
        setSelectedListIds(selectedListIds);
        
        // Live preview email
        updateEmailPreview(emailBodyVal);
        
        // Render existing quotes/videos
        if (webinar.quotes) {
            renderQuotes(webinar.quotes);
        }
        if (webinar.video_recommendations) {
            renderVideos(webinar.video_recommendations);
        }
        
        // Configure campaign buttons based on campaign status
        configureWorkspaceButtons();
        
        // Stage recovery navigation logic
        let targetStage = webinar.current_stage || 'clarify';
        
        if (targetStage === 'publish') {
            const isLocalRun = (webinar.list_ids || []).includes(0);
            if (isLocalRun) {
                els.launchStatusCircle.className = 'status-circle success';
                els.launchStatusCircle.innerHTML = '<i class="ti ti-circle-check"></i>';
                els.launchTitle.textContent = "Local Run Complete";
                els.launchSubtitle.textContent = "Your webinar follow-up materials are fully generated.";
                if (els.testBlock) els.testBlock.style.display = 'none';
                if (els.approvalGate) els.approvalGate.style.display = 'none';
            } else if (state.campaignStatus === 'sent') {
                els.launchStatusCircle.className = 'status-circle success';
                els.launchStatusCircle.innerHTML = '<i class="ti ti-rocket"></i>';
                els.launchTitle.textContent = "Campaign Launched!";
                els.launchSubtitle.textContent = "Listmonk is currently dispatching emails to your list.";
                if (els.testBlock) els.testBlock.style.display = 'none';
                if (els.approvalGate) els.approvalGate.style.display = 'none';
            } else {
                els.launchStatusCircle.className = 'status-circle success';
                els.launchStatusCircle.innerHTML = '<i class="ti ti-mail"></i>';
                els.launchTitle.textContent = "Campaign Staged!";
                els.launchSubtitle.textContent = "Draft is ready on Listmonk. You can now send a test email or approve the send.";
                if (els.testBlock) els.testBlock.style.display = 'block';
                if (els.approvalGate) els.approvalGate.style.display = 'block';
            }
            
            els.detailSubject.textContent = webinar.email_subject || els.emailSubjectInput.value || '-';
            
            const listNames = [];
            const selectedListIds = webinar.list_ids || [];
            selectedListIds.forEach(id => {
                const listObj = state.lists.find(l => l.id === id);
                if (listObj) listNames.push(listObj.name);
            });
            if (isLocalRun) listNames.push("Local Run (No Listmonk Integration)");
            els.detailList.textContent = listNames.length > 0 ? listNames.join(', ') : 'None';
            
            els.detailCampaignId.textContent = webinar.campaign_id || 'N/A';
        }
        
        // Lock UI if the status is sent (read-only mode)
        setReadOnlyMode(state.campaignStatus === 'sent');
        
        hideSpinner();
        
        // Toggle phase panels in clarification just in case they were left in a weird state
        document.getElementById('clarify-phase-1').style.display = 'block';
        document.getElementById('clarify-phase-2').style.display = 'none';
        document.getElementById('clarify-phase-badge').textContent = "Phase 1: Core Synthesis";
        
        setWorkflowStep(targetStage);
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Load Error', e.message);
    }
}

// -------------------------------------------------------------
// Autosave Debounced Local Cache & Quiet Sync to SQLite
// -------------------------------------------------------------
function markDirty(field, value) {
    if (!state.activeWebinarId || state.campaignStatus === 'sent') return;
    
    state.isDirty = true;
    state.pendingUpdates[field] = value;
    
    // Save to LocalStorage immediately
    const cacheKey = 'webinar_flow_cache_' + state.activeWebinarId;
    const cached = JSON.parse(localStorage.getItem(cacheKey) || '{}');
    cached[field] = value;
    localStorage.setItem(cacheKey, JSON.stringify(cached));
    
    updateSyncStatusUI('Unsaved (Cached)');
    scheduleSync();
}

function scheduleSync() {
    if (syncTimeout) clearTimeout(syncTimeout);
    
    const now = Date.now();
    const timeSinceLastSync = now - lastSyncTime;
    
    let delay = SYNC_DELAY_MS;
    if (timeSinceLastSync < SYNC_THROTTLE_MS) {
        delay = SYNC_THROTTLE_MS - timeSinceLastSync + SYNC_DELAY_MS;
    }
    
    syncTimeout = setTimeout(performBackgroundSync, delay);
}

async function performBackgroundSync() {
    if (!state.activeWebinarId || !state.isDirty || state.syncing || state.campaignStatus === 'sent') return;
    
    state.syncing = true;
    updateSyncStatusUI('Syncing...');
    
    const cacheKey = 'webinar_flow_cache_' + state.activeWebinarId;
    const cachedData = JSON.parse(localStorage.getItem(cacheKey) || '{}');
    
    try {
        const res = await fetch(`/api/webinars/${state.activeWebinarId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cachedData)
        });
        if (res.ok) {
            state.isDirty = false;
            state.pendingUpdates = {};
            lastSyncTime = Date.now();
            updateSyncStatusUI('Synced');
        } else {
            updateSyncStatusUI('Sync error');
        }
    } catch (e) {
        console.error("Autosave background sync failed", e);
        updateSyncStatusUI('Offline (Cached)');
    } finally {
        state.syncing = false;
    }
}

function updateSyncStatusUI(status) {
    const textEl = els.serverStatus.querySelector('.status-text');
    const indicatorEl = els.serverStatus.querySelector('.status-indicator');
    
    if (status === 'Synced') {
        indicatorEl.className = 'status-indicator green';
        textEl.textContent = 'Changes Saved';
    } else if (status === 'Syncing...') {
        indicatorEl.className = 'status-indicator yellow';
        textEl.textContent = 'Saving...';
    } else if (status === 'Unsaved (Cached)') {
        indicatorEl.className = 'status-indicator yellow';
        textEl.textContent = 'Changes Cached';
    } else if (status === 'Sync error' || status === 'Offline (Cached)') {
        indicatorEl.className = 'status-indicator red';
        textEl.textContent = 'Sync delayed';
    }
}

// -------------------------------------------------------------
// Webinar Deletion Modal
// -------------------------------------------------------------
let deleteTargetId = null;

function promptDeleteWebinar(id) {
    deleteTargetId = id;
    document.getElementById('delete-confirm-modal').style.display = 'flex';
}

async function confirmDeleteWebinar() {
    if (!deleteTargetId) return;
    
    showSpinner("Deleting webinar...");
    try {
        const res = await fetch(`/api/webinars/${deleteTargetId}`, {
            method: 'DELETE'
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Failed to delete webinar.");
        }
        
        // Remove local cache
        localStorage.removeItem('webinar_flow_cache_' + deleteTargetId);
        
        document.getElementById('delete-confirm-modal').style.display = 'none';
        deleteTargetId = null;
        
        await loadWebinarLibrary();
    } catch (e) {
        showNotify('error', 'Delete Error', e.message);
    } finally {
        hideSpinner();
    }
}

// STEP 1: UPLOAD -> PRE-ANALYZE
async function triggerAnalysis() {
    if (!state.selectedFile) return;
    
    showSpinner("Uploading & analyzing transcript via Gemini...");
    
    const formData = new FormData();
    formData.append("file", state.selectedFile);
    
    try {
        const res = await fetch('/api/pre-analyze', {
            method: 'POST',
            body: formData
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Pre-analysis call failed.");
        }
        
        const data = await res.json();
        
        state.activeWebinarId = data.webinar_id;
        state.transcriptText = data.transcript_text;
        
        // Fill Stage 2 Fields
        els.proposedBigIdea.value = data.big_idea;
        els.contextCluesText.textContent = data.context_clues || "No scriptural or sliding discrepancies detected.";
        els.actionFocusText.textContent = data.action_focus_suggestion || "No action focus recommendation.";
        
        // Populate questions
        if (data.questions && data.questions.length >= 3) {
            els.q1Label.innerHTML = `<i class="ti ti-help accent-gold-text"></i> ${data.questions[0]}`;
            els.q2Label.innerHTML = `<i class="ti ti-help accent-gold-text"></i> ${data.questions[1]}`;
            els.q3Label.innerHTML = `<i class="ti ti-help accent-gold-text"></i> ${data.questions[2]}`;
        }
        
        hideSpinner();
        
        // Transition to clarify stage phase 1
        document.getElementById('clarify-phase-1').style.display = 'block';
        document.getElementById('clarify-phase-2').style.display = 'none';
        document.getElementById('clarify-phase-badge').textContent = "Phase 1: Core Synthesis";
        
        setWorkflowStep('clarify');
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Analysis Error', e.message);
    }
}

// STEP 2: CLARIFY -> GENERATE CONTENT
async function triggerGeneration() {
    showSpinner("Generating campaign materials & verifying quotes...");
    
    const actionFocusRadio = document.querySelector('input[name="action-focus-radio"]:checked');
    
    const payload = {
        webinar_id: state.activeWebinarId,
        transcript_text: state.transcriptText,
        big_idea: els.proposedBigIdea.value,
        action_focus: actionFocusRadio ? actionFocusRadio.value : 'Spiritual Focus',
        clarification_answers: [
            els.q1Input.value || 'No response provided.',
            els.q2Input.value || 'No response provided.',
            els.q3Input.value || 'No response provided.'
        ],
        sign_off_name: els.signOffName.value,
        episode_number: els.episodeNumber.value,
        google_meet_link: els.meetLink.value,
        episode_date_time: els.episodeDate.value
    };
    
    try {
        const res = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Content generation failed.");
        }
        
        const data = await res.json();
        state.generatedData = data;
        
        // Populate workspace inputs
        els.emailSubjectInput.value = data.email_subject;
        els.emailBodyInput.value = data.email_body_markdown;
        updateEmailPreview(data.email_body_markdown);
        
        // Populate quotes grid
        renderQuotes(data.candidate_quotes);
        
        // Populate video suggestions
        renderVideos(data.video_recommendations);
        
        // Reset default active tab to email
        document.querySelectorAll('.w-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.workspace-panel').forEach(p => p.classList.remove('active'));
        document.querySelector('.w-tab[data-target="workspace-email"]').classList.add('active');
        document.getElementById('workspace-email').classList.add('active');
        
        // Re-enable and configure Workspace settings & button validations
        configureWorkspaceButtons();
        validateWorkspaceCampaign();
        
        hideSpinner();
        setWorkflowStep('workspace');
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Generation Error', e.message);
    }
}

// Live preview renderer
function updateEmailPreview(markdownText) {
    if (typeof marked !== 'undefined') {
        els.emailPreview.innerHTML = marked.parse(markdownText);
    } else {
        els.emailPreview.textContent = markdownText;
    }
}

// Render quotes list
function renderQuotes(quotes) {
    els.quotesGrid.innerHTML = '';
    state.quotes = quotes || [];
    
    if (!state.quotes || state.quotes.length === 0) {
        if (els.quotesBatchBar) els.quotesBatchBar.style.display = 'none';
        els.quotesGrid.innerHTML = '<p class="text-dimmed">No actionable quotes available.</p>';
        return;
    }
    
    if (els.quotesBatchBar) els.quotesBatchBar.style.display = 'block';
    
    let verbatimCount = 0;
    
    state.quotes.forEach((q, idx) => {
        if (q.verbatim) verbatimCount++;
        
        const isSelected = state.selectedQuoteIndices.has(idx);
        const card = document.createElement('div');
        card.className = `quote-card card ${isSelected ? 'selected' : ''}`;
        card.id = `quote-card-${idx}`;
        
        const badgeClass = q.verbatim ? 'badge-success' : 'badge-error';
        const badgeLabel = q.verbatim ? 'Verbatim' : 'Paraphrased';
        const badgeIcon = q.verbatim ? 'ti-circle-check' : 'ti-alert-triangle';
        const displayText = q.custom_quote !== undefined ? q.custom_quote : q.quote;
        
        card.innerHTML = `
            <div class="quote-card-top-row">
                <label class="flex items-center gap-2 cursor-pointer" title="Select quote for batch actions">
                    <input type="checkbox" class="styled-checkbox quote-select-checkbox" data-index="${idx}" ${isSelected ? 'checked' : ''}>
                    <span class="text-xs text-dimmed font-mono">#${idx + 1}</span>
                </label>
                <div class="flex items-center gap-2">
                    <span class="quote-time">
                        <i class="ti ti-clock"></i>
                        ${q.start_time && q.end_time ? `${q.start_time.split('.')[0]} - ${q.end_time.split('.')[0]}` : 'N/A'}
                    </span>
                    <span class="badge ${badgeClass}">
                        <i class="ti ${badgeIcon}"></i>
                        ${badgeLabel} (${q.score}%)
                    </span>
                </div>
            </div>
            
            <p class="quote-text">"${displayText}"</p>
            
            <div class="quote-card-bottom-actions">
                <button type="button" class="btn-secondary btn-small open-studio-btn" data-index="${idx}">
                    <i class="ti ti-photo-edit"></i>
                    <span>Design / Preview Graphic</span>
                </button>
                <button type="button" class="btn-icon quick-download-btn" data-index="${idx}" title="Quick Download PNG">
                    <i class="ti ti-download"></i>
                </button>
            </div>
        `;
        
        // Attach checkbox listener
        const checkbox = card.querySelector('.quote-select-checkbox');
        checkbox.addEventListener('change', (e) => {
            e.stopPropagation();
            toggleQuoteSelection(idx, e.target.checked);
        });
        
        // Attach studio button listener
        const studioBtn = card.querySelector('.open-studio-btn');
        studioBtn.addEventListener('click', () => openQuoteStudio(idx));
        
        // Attach quick download button listener
        const downloadBtn = card.querySelector('.quick-download-btn');
        downloadBtn.addEventListener('click', () => downloadSingleQuote(idx));
        
        els.quotesGrid.appendChild(card);
    });
    
    els.verifiedQuotesCount.textContent = `${verbatimCount}/10 Verified Verbatim`;
    els.verifiedQuotesCount.className = verbatimCount === 10 ? 'badge badge-success' : 'badge badge-gold';
    
    updateBatchBarState();
}

// -------------------------------------------------------------
// QUOTE TEMPLATE STUDIO & BATCH EXPORT
// -------------------------------------------------------------

function toggleQuoteSelection(index, isChecked) {
    if (isChecked) {
        state.selectedQuoteIndices.add(index);
    } else {
        state.selectedQuoteIndices.delete(index);
    }
    
    const card = document.getElementById(`quote-card-${index}`);
    if (card) {
        if (isChecked) card.classList.add('selected');
        else card.classList.remove('selected');
    }
    
    updateBatchBarState();
}

function toggleSelectAllQuotes(e) {
    const isChecked = e.target.checked;
    state.selectedQuoteIndices.clear();
    
    if (isChecked && state.quotes) {
        state.quotes.forEach((_, idx) => state.selectedQuoteIndices.add(idx));
    }
    
    document.querySelectorAll('.quote-select-checkbox').forEach(cb => {
        cb.checked = isChecked;
        const card = cb.closest('.quote-card');
        if (card) {
            if (isChecked) card.classList.add('selected');
            else card.classList.remove('selected');
        }
    });
    
    updateBatchBarState();
}

function updateBatchBarState() {
    const count = state.selectedQuoteIndices.size;
    const total = state.quotes.length;
    
    if (els.selectedQuotesBadge) {
        els.selectedQuotesBadge.textContent = `${count} selected`;
    }
    
    if (els.selectAllQuotesCheckbox) {
        els.selectAllQuotesCheckbox.checked = count > 0 && count === total;
        els.selectAllQuotesCheckbox.indeterminate = count > 0 && count < total;
    }
    
    if (els.openStudioBatchBtn) {
        els.openStudioBatchBtn.disabled = count === 0;
    }
    
    if (els.downloadSelectedZipBtn) {
        els.downloadSelectedZipBtn.disabled = count === 0;
        els.downloadSelectedZipBtn.innerHTML = `
            <i class="ti ti-file-zip"></i>
            <span>Download Selected (${count}) as ZIP</span>
        `;
    }
}

function openStudioForFirstSelected() {
    if (state.selectedQuoteIndices.size === 0) return;
    const firstIdx = Array.from(state.selectedQuoteIndices).sort((a, b) => a - b)[0];
    openQuoteStudio(firstIdx);
}

async function ensureTemplateImageLoaded() {
    if (state.quoteTemplateImg && state.quoteTemplateImg.complete) {
        return state.quoteTemplateImg;
    }
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            state.quoteTemplateImg = img;
            resolve(img);
        };
        img.onerror = () => reject(new Error('Failed to load quote template image.'));
        img.src = 'templates/quote_template_mrg1010_clean.png';
    });
}

function getQuoteFormatting(index) {
    const q = state.quotes[index] || {};
    return {
        quoteText: q.custom_quote !== undefined ? q.custom_quote : (q.quote || ''),
        fontSize: q.font_size || 34,
        textAlign: q.text_align || 'center',
        fontWeight: q.font_weight || '500',
        fontStyle: q.font_style || 'normal',
        fontFamily: q.font_family || 'Montserrat',
        lineHeight: q.line_height || 1.45,
        episodeLabel: q.custom_episode || getFormattedEpisodeNumber(),
        seriesCode: q.custom_series || 'MRG 1010',
        title: q.custom_title || (state.activeWebinar?.title || "Don't Ignore Red Flags")
    };
}

function getFormattedEpisodeNumber() {
    const ep = state.activeWebinar?.episode_number || els.episodeNumber?.value || '07';
    const cleanNum = ep.toString().replace(/[^0-9]/g, '');
    const padded = cleanNum ? cleanNum.padStart(2, '0') : ep;
    return `EPISODE ${padded}`;
}

function drawQuoteOnCanvas(ctx, quoteObj, options) {
    const img = state.quoteTemplateImg;
    if (!img) return;

    // 1. Draw Template Background (1024x1024)
    ctx.drawImage(img, 0, 0, 1024, 1024);

    // 2. Draw Bottom Metadata (Episode label & Title)
    const epLabel = (options.episodeLabel || getFormattedEpisodeNumber()).toUpperCase();
    const epTitle = options.title || (state.activeWebinar?.title || "Don't Ignore Red Flags");

    // Episode Tag in Purpose Gold
    ctx.save();
    ctx.font = '900 30px "Montserrat Black", Montserrat, sans-serif';
    ctx.fillStyle = '#C5A059'; // Purpose Gold
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
    ctx.fillText(epLabel, 512, 856);
    ctx.restore();

    // Webinar Title in Clean White
    ctx.save();
    ctx.font = '600 34px Montserrat, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Auto-fit title if it is longer than 680px
    let titleFontSize = 34;
    while (ctx.measureText(epTitle).width > 680 && titleFontSize > 18) {
        titleFontSize -= 2;
        ctx.font = `600 ${titleFontSize}px Montserrat, sans-serif`;
    }
    ctx.fillText(epTitle, 512, 902);
    ctx.restore();

    // 3. Draw Series Code (Top Right) if customized
    const seriesCode = options.seriesCode || 'MRG 1010';
    if (seriesCode && seriesCode !== 'MRG 1010') {
        ctx.save();
        ctx.fillStyle = '#0a2312';
        ctx.fillRect(700, 70, 240, 60);
        ctx.font = '600 34px Montserrat, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(seriesCode, 905, 100);
        ctx.restore();
    }

    // 4. Draw Quote Text inside Speech Bubble
    const text = (options.quoteText || '').trim();
    if (!text) return;

    const boxX = 180;
    const boxWidth = 664;
    const boxY = 300;
    const boxHeight = 330;
    const centerX = 512;

    const fontSize = options.fontSize || 34;
    const fontWeight = options.fontWeight || '500';
    const fontStyle = options.fontStyle || 'normal';
    const fontFamily = options.fontFamily || 'Montserrat';
    const lineHeightRatio = options.lineHeight || 1.45;
    const lineHeight = fontSize * lineHeightRatio;
    const textAlign = options.textAlign || 'center';

    ctx.save();
    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}, sans-serif`;
    ctx.fillStyle = '#1B3022';
    ctx.textBaseline = 'top';

    const lines = getWrappedLines(ctx, text, boxWidth);
    const totalBlockHeight = lines.length * lineHeight;
    const startY = boxY + Math.max(0, (boxHeight - totalBlockHeight) / 2);

    lines.forEach((line, i) => {
        const lineY = startY + i * lineHeight;
        if (textAlign === 'center') {
            ctx.textAlign = 'center';
            ctx.fillText(line, centerX, lineY);
        } else if (textAlign === 'right') {
            ctx.textAlign = 'right';
            ctx.fillText(line, boxX + boxWidth, lineY);
        } else {
            ctx.textAlign = 'left';
            ctx.fillText(line, boxX, lineY);
        }
    });
    ctx.restore();
}

function getWrappedLines(ctx, text, maxWidth) {
    const paragraphs = text.split('\n');
    const allLines = [];

    paragraphs.forEach(paragraph => {
        const words = paragraph.split(/\s+/);
        let currentLine = '';

        words.forEach(word => {
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && currentLine) {
                allLines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        });
        if (currentLine) {
            allLines.push(currentLine);
        }
    });

    return allLines;
}

async function openQuoteStudio(index) {
    if (!state.quotes || index < 0 || index >= state.quotes.length) return;
    state.activeStudioQuoteIndex = index;
    
    await ensureTemplateImageLoaded();
    
    const q = state.quotes[index];
    const fmt = getQuoteFormatting(index);
    
    state.studioDraft.textAlign = fmt.textAlign;
    state.studioDraft.fontWeight = fmt.fontWeight;
    state.studioDraft.fontStyle = fmt.fontStyle;
    
    els.studioQuoteText.value = fmt.quoteText;
    els.quoteCharCount.textContent = `${fmt.quoteText.length} chars`;
    els.studioFontsizeSlider.value = fmt.fontSize;
    els.studioFontsizeVal.textContent = `${fmt.fontSize}px`;
    els.studioLineheightSlider.value = fmt.lineHeight;
    els.studioLineheightVal.textContent = fmt.lineHeight.toFixed(2);
    els.studioFontfamilySelect.value = fmt.fontFamily;
    els.studioEpisodeInput.value = fmt.episodeLabel;
    els.studioSeriesInput.value = fmt.seriesCode;
    els.studioTitleInput.value = fmt.title;
    
    els.studioQuoteCounter.textContent = `Quote ${index + 1} / ${state.quotes.length}`;
    if (q.verbatim) {
        els.studioVerbatimTag.className = 'badge badge-success';
        els.studioVerbatimTag.innerHTML = `<i class="ti ti-circle-check"></i> Verbatim (${q.score || 100}%)`;
    } else {
        els.studioVerbatimTag.className = 'badge badge-gold';
        els.studioVerbatimTag.innerHTML = `<i class="ti ti-alert-triangle"></i> Paraphrased (${q.score || 0}%)`;
    }
    
    updateStudioFormatButtons();
    renderActiveStudioCanvas();
    
    els.quoteStudioModal.style.display = 'flex';
}

function closeQuoteStudio() {
    applyCurrentInputsToActiveQuote();
    els.quoteStudioModal.style.display = 'none';
}

function navigateStudioQuote(direction) {
    applyCurrentInputsToActiveQuote();
    const newIndex = state.activeStudioQuoteIndex + direction;
    if (newIndex >= 0 && newIndex < state.quotes.length) {
        openQuoteStudio(newIndex);
    }
}

function applyCurrentInputsToActiveQuote() {
    const idx = state.activeStudioQuoteIndex;
    if (!state.quotes || !state.quotes[idx]) return;
    
    state.quotes[idx].custom_quote = els.studioQuoteText.value;
    state.quotes[idx].font_size = parseInt(els.studioFontsizeSlider.value, 10);
    state.quotes[idx].line_height = parseFloat(els.studioLineheightSlider.value);
    state.quotes[idx].font_family = els.studioFontfamilySelect.value;
    state.quotes[idx].text_align = state.studioDraft.textAlign;
    state.quotes[idx].font_weight = state.studioDraft.fontWeight;
    state.quotes[idx].font_style = state.studioDraft.fontStyle;
    state.quotes[idx].custom_episode = els.studioEpisodeInput.value;
    state.quotes[idx].custom_series = els.studioSeriesInput.value;
    state.quotes[idx].custom_title = els.studioTitleInput.value;
}

function renderActiveStudioCanvas() {
    if (!els.studioCanvas) return;
    const ctx = els.studioCanvas.getContext('2d');
    const quote = state.quotes[state.activeStudioQuoteIndex];
    if (!quote) return;
    
    const options = {
        quoteText: els.studioQuoteText.value,
        fontSize: parseInt(els.studioFontsizeSlider.value, 10),
        textAlign: state.studioDraft.textAlign,
        fontWeight: state.studioDraft.fontWeight,
        fontStyle: state.studioDraft.fontStyle,
        fontFamily: els.studioFontfamilySelect.value,
        lineHeight: parseFloat(els.studioLineheightSlider.value),
        episodeLabel: els.studioEpisodeInput.value,
        seriesCode: els.studioSeriesInput.value,
        title: els.studioTitleInput.value
    };
    
    drawQuoteOnCanvas(ctx, quote, options);
}

function handleStudioTextChange() {
    els.quoteCharCount.textContent = `${els.studioQuoteText.value.length} chars`;
    renderActiveStudioCanvas();
}

function handleStudioFontSizeChange() {
    els.studioFontsizeVal.textContent = `${els.studioFontsizeSlider.value}px`;
    renderActiveStudioCanvas();
}

function handleStudioLineHeightChange() {
    els.studioLineheightVal.textContent = parseFloat(els.studioLineheightSlider.value).toFixed(2);
    renderActiveStudioCanvas();
}

function handleStudioFontFamilyChange() {
    renderActiveStudioCanvas();
}

function handleStudioMetaChange() {
    renderActiveStudioCanvas();
}

function setStudioTextAlign(align) {
    state.studioDraft.textAlign = align;
    updateStudioFormatButtons();
    renderActiveStudioCanvas();
}

function toggleStudioFontWeight() {
    state.studioDraft.fontWeight = state.studioDraft.fontWeight === '600' ? '500' : '600';
    updateStudioFormatButtons();
    renderActiveStudioCanvas();
}

function toggleStudioFontStyle() {
    state.studioDraft.fontStyle = state.studioDraft.fontStyle === 'italic' ? 'normal' : 'italic';
    updateStudioFormatButtons();
    renderActiveStudioCanvas();
}

function updateStudioFormatButtons() {
    if (els.alignLeftBtn) els.alignLeftBtn.classList.toggle('active', state.studioDraft.textAlign === 'left');
    if (els.alignCenterBtn) els.alignCenterBtn.classList.toggle('active', state.studioDraft.textAlign === 'center');
    if (els.alignRightBtn) els.alignRightBtn.classList.toggle('active', state.studioDraft.textAlign === 'right');
    if (els.styleBoldBtn) els.styleBoldBtn.classList.toggle('active', state.studioDraft.fontWeight === '600');
    if (els.styleItalicBtn) els.styleItalicBtn.classList.toggle('active', state.studioDraft.fontStyle === 'italic');
}

function autoFitQuoteFontSize() {
    const qIdx = state.activeStudioQuoteIndex;
    const quote = state.quotes[qIdx];
    if (!quote) return;
    
    const text = els.studioQuoteText.value.trim() || quote.custom_quote || quote.quote || '';
    const boxWidth = 664;
    const boxHeight = 310;
    
    const canvas = els.studioCanvas;
    const ctx = canvas.getContext('2d');
    
    const fontWeight = state.studioDraft.fontWeight;
    const fontStyle = state.studioDraft.fontStyle;
    const fontFamily = els.studioFontfamilySelect.value;
    const lineHeightRatio = parseFloat(els.studioLineheightSlider.value) || 1.45;
    
    let optimalSize = 22;
    for (let testSize = 48; testSize >= 22; testSize -= 1) {
        ctx.font = `${fontStyle} ${fontWeight} ${testSize}px ${fontFamily}, sans-serif`;
        const lines = getWrappedLines(ctx, text, boxWidth);
        const totalHeight = lines.length * (testSize * lineHeightRatio);
        if (totalHeight <= boxHeight) {
            optimalSize = testSize;
            break;
        }
    }
    
    els.studioFontsizeSlider.value = optimalSize;
    els.studioFontsizeVal.textContent = `${optimalSize}px`;
    renderActiveStudioCanvas();
    showNotify('info', 'Auto-Fit Applied', `Calculated optimal size: ${optimalSize}px`);
}

function resetStudioQuoteFormatting() {
    const idx = state.activeStudioQuoteIndex;
    const q = state.quotes[idx];
    if (!q) return;
    
    els.studioQuoteText.value = q.quote || '';
    els.quoteCharCount.textContent = `${els.studioQuoteText.value.length} chars`;
    els.studioFontsizeSlider.value = 34;
    els.studioFontsizeVal.textContent = '34px';
    els.studioLineheightSlider.value = 1.45;
    els.studioLineheightVal.textContent = '1.45';
    els.studioFontfamilySelect.value = 'Montserrat';
    els.studioEpisodeInput.value = getFormattedEpisodeNumber();
    els.studioSeriesInput.value = 'MRG 1010';
    els.studioTitleInput.value = state.activeWebinar?.title || "Don't Ignore Red Flags";
    
    state.studioDraft.textAlign = 'center';
    state.studioDraft.fontWeight = '500';
    state.studioDraft.fontStyle = 'normal';
    
    updateStudioFormatButtons();
    renderActiveStudioCanvas();
    showNotify('info', 'Reset Complete', 'Formatting reset to default brand settings.');
}

async function saveQuoteChanges() {
    if (!state.activeWebinarId) return;
    
    applyCurrentInputsToActiveQuote();
    
    showSpinner("Saving quote customizations...");
    try {
        const res = await fetch(`/api/webinars/${state.activeWebinarId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quotes: state.quotes })
        });
        if (!res.ok) throw new Error("Failed to save quotes to database.");
        
        showNotify('success', 'Quotes Saved', 'All quote edits and typography formatting saved.');
        renderQuotes(state.quotes);
    } catch (err) {
        console.error('Save quote error:', err);
        showNotify('error', 'Save Failed', err.message);
    } finally {
        hideSpinner();
    }
}

async function downloadSingleQuote(index) {
    try {
        const quote = state.quotes[index];
        if (!quote) return;
        
        // If studio is currently open for this quote, capture active inputs
        if (state.activeStudioQuoteIndex === index && els.quoteStudioModal.style.display === 'flex') {
            applyCurrentInputsToActiveQuote();
        }
        
        showSpinner("Generating high-resolution quote graphic...");
        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = 1024;
        offscreenCanvas.height = 1024;
        const ctx = offscreenCanvas.getContext('2d');
        
        await ensureTemplateImageLoaded();
        drawQuoteOnCanvas(ctx, quote, getQuoteFormatting(index));
        
        const blob = await new Promise(resolve => offscreenCanvas.toBlob(resolve, 'image/png'));
        const epNum = state.activeWebinar?.episode_number || '01';
        const cleanTitle = (state.activeWebinar?.title || 'Webinar')
            .replace(/[^a-zA-Z0-9]/g, '_')
            .substring(0, 20);
        const filename = `MRG1010_EP${epNum}_Quote_${index + 1}_${cleanTitle}.png`;
        
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showNotify('success', 'Download Complete', `Quote #${index + 1} graphic downloaded.`);
    } catch (err) {
        console.error('Download single quote error:', err);
        showNotify('error', 'Download Failed', err.message);
    } finally {
        hideSpinner();
    }
}

async function downloadSelectedQuotesZip() {
    if (state.selectedQuoteIndices.size === 0) {
        showNotify('warning', 'No Quotes Selected', 'Please select at least one quote to download.');
        return;
    }
    
    if (typeof JSZip === 'undefined') {
        showNotify('error', 'Zip Library Error', 'JSZip library failed to load. Please check your internet connection.');
        return;
    }
    
    showSpinner(`Rendering ${state.selectedQuoteIndices.size} quote graphics...`);
    try {
        const zip = new JSZip();
        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = 1024;
        offscreenCanvas.height = 1024;
        const ctx = offscreenCanvas.getContext('2d');
        
        await ensureTemplateImageLoaded();
        
        const selectedIndices = Array.from(state.selectedQuoteIndices).sort((a, b) => a - b);
        const epNum = state.activeWebinar?.episode_number || '01';
        const cleanTitle = (state.activeWebinar?.title || 'Webinar')
            .replace(/[^a-zA-Z0-9]/g, '_')
            .substring(0, 20);
        
        for (const idx of selectedIndices) {
            const quote = state.quotes[idx];
            if (!quote) continue;
            
            ctx.clearRect(0, 0, 1024, 1024);
            drawQuoteOnCanvas(ctx, quote, getQuoteFormatting(idx));
            
            const blob = await new Promise(resolve => offscreenCanvas.toBlob(resolve, 'image/png'));
            const filename = `MRG1010_EP${epNum}_Quote_${idx + 1}_${cleanTitle}.png`;
            zip.file(filename, blob);
        }
        
        hideSpinner();
        showSpinner("Packaging ZIP archive...");
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `MRG1010_EP${epNum}_Quotes_Bundle.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showNotify('success', 'ZIP Downloaded', `Successfully downloaded ${selectedIndices.length} quote graphics.`);
    } catch (err) {
        console.error('Batch download error:', err);
        showNotify('error', 'Download Failed', err.message || 'Could not generate quote graphics ZIP.');
    } finally {
        hideSpinner();
    }
}

// Render short-form videos list
function renderVideos(videos) {
    els.videosList.innerHTML = '';
    
    if (!videos || videos.length === 0) {
        els.videosList.innerHTML = '<p class="text-dimmed">No video suggestions generated.</p>';
        return;
    }
    
    videos.forEach((video, idx) => {
        const card = document.createElement('div');
        card.className = 'video-card card';
        
        card.innerHTML = `
            <div class="video-card-left">
                <span class="badge badge-gold">Recommendation ${idx + 1}</span>
                <h3>${video.title}</h3>
                <div class="video-stat-item mt-3">
                    <i class="ti ti-clock"></i>
                    <strong>Timestamps:</strong> ${video.timestamps}
                </div>
                <div class="video-stat-item">
                    <i class="ti ti-sparkles"></i>
                    <strong>Scroll Hook:</strong> "${video.hook}"
                </div>
            </div>
            <div class="video-card-right">
                <div class="video-detail-section">
                    <strong>Narrative Arc & Strategy</strong>
                    <p>${video.narrative_arc}</p>
                </div>
                <div class="video-detail-section">
                    <strong>Call To Action (CTA)</strong>
                    <p>${video.action_point}</p>
                </div>
                <div class="video-detail-section video-editing-box">
                    <strong>Visual Scripting / Editing Guide</strong>
                    <p>${video.editing_tips}</p>
                </div>
            </div>
        `;
        els.videosList.appendChild(card);
    });
}

// -------------------------------------------------------------
// Stage 3 Workspace Campaign Actions (Staging, Update, Send)
// -------------------------------------------------------------
async function triggerCampaignStaging() {
    const selectedLists = getSelectedListIds();
    if (selectedLists.length === 0) {
        showNotify('warning', 'List Required', "Please select at least one target subscriber list.");
        return;
    }
    
    // Check if it's a local run (list with ID 0)
    if (selectedLists.includes(0)) {
        showSpinner("Completing Local Run Workspace...");
        
        if (state.activeWebinarId) {
            // Update DB status to staged
            await fetch(`/api/webinars/${state.activeWebinarId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    campaign_status: 'staged',
                    current_stage: 'publish'
                })
            });
        }
        
        els.launchStatusCircle.className = 'status-circle success';
        els.launchStatusCircle.innerHTML = '<i class="ti ti-circle-check"></i>';
        els.launchTitle.textContent = "Local Run Complete";
        els.launchSubtitle.textContent = "Your webinar follow-up materials are fully generated.";
        
        // Fill Details
        els.detailSubject.textContent = els.emailSubjectInput.value;
        els.detailList.textContent = "Local Run (No Listmonk Integration)";
        els.detailCampaignId.textContent = "N/A";
        
        els.testBlock.style.display = 'none';
        els.approvalGate.style.display = 'none';
        
        // Hide modal preview
        document.getElementById('campaign-preview-modal').style.display = 'none';
        
        hideSpinner();
        setWorkflowStep('publish');
        return;
    }
    
    showSpinner("Staging campaign draft in Listmonk...");
    
    const payload = {
        webinar_id: state.activeWebinarId,
        name: `Webinar Follow-up: Episode ${els.episodeNumber.value} (${new Date().toLocaleDateString()})`,
        subject: els.emailSubjectInput.value,
        body_markdown: els.emailBodyInput.value,
        list_ids: selectedLists,
        template_id: els.templateSelect.value ? parseInt(els.templateSelect.value) : null
    };
    
    try {
        const res = await fetch('/api/campaigns', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Failed to create campaign draft.");
        }
        
        const data = await res.json();
        state.campaignId = data.campaign_id;
        state.campaignStatus = 'staged';
        state.testSent = false;
        
        // Update Publish screen details
        els.launchStatusCircle.className = 'status-circle success';
        els.launchStatusCircle.innerHTML = '<i class="ti ti-mail"></i>';
        els.launchTitle.textContent = "Campaign Staged!";
        els.launchSubtitle.textContent = "Draft is ready on Listmonk. You can now send a test email or approve the send.";
        
        els.detailSubject.textContent = els.emailSubjectInput.value;
        const selectedListNames = Array.from(document.querySelectorAll('input[name="target-list-checkbox"]:checked'))
            .map(cb => cb.parentNode.textContent.trim());
        els.detailList.textContent = selectedListNames.join(', ');
        els.detailCampaignId.textContent = state.campaignId;
        
        if (els.testBlock) els.testBlock.style.display = 'block';
        if (els.approvalGate) els.approvalGate.style.display = 'block';
        
        // Update current stage to publish in DB
        if (state.activeWebinarId) {
            await fetch(`/api/webinars/${state.activeWebinarId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    current_stage: 'publish'
                })
            });
        }
        
        // Hide preview modal if open
        const previewModal = document.getElementById('campaign-preview-modal');
        if (previewModal) previewModal.style.display = 'none';
        
        configureWorkspaceButtons();
        hideSpinner();
        
        setWorkflowStep('publish');
        showNotify('success', 'Staged', "Campaign staged successfully on Listmonk!");
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Staging Error', e.message);
    }
}

async function triggerCampaignUpdate() {
    if (!state.campaignId) return;
    
    showSpinner("Updating Listmonk campaign...");
    
    const selectedLists = getSelectedListIds();
    const payload = {
        webinar_id: state.activeWebinarId,
        name: `Webinar Follow-up: Episode ${els.episodeNumber.value} (${new Date().toLocaleDateString()})`,
        subject: els.emailSubjectInput.value,
        body_markdown: els.emailBodyInput.value,
        list_ids: selectedLists,
        template_id: els.templateSelect.value ? parseInt(els.templateSelect.value) : null
    };
    
    try {
        const res = await fetch(`/api/campaigns/${state.campaignId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Failed to update campaign draft.");
        }
        
        // Quiet background database sync of local updates if any
        if (state.activeWebinarId) {
            const updates = {
                email_subject: els.emailSubjectInput.value,
                email_body_markdown: els.emailBodyInput.value,
                template_id: els.templateSelect.value ? parseInt(els.templateSelect.value) : null,
                list_ids: selectedLists,
                current_stage: 'publish'
            };
            await fetch(`/api/webinars/${state.activeWebinarId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
        }
        
        // Update Publish screen details
        els.launchStatusCircle.className = 'status-circle success';
        els.launchStatusCircle.innerHTML = '<i class="ti ti-mail"></i>';
        els.launchTitle.textContent = "Campaign Staged!";
        els.launchSubtitle.textContent = "Draft is ready on Listmonk. You can now send a test email or approve the send.";
        
        els.detailSubject.textContent = els.emailSubjectInput.value;
        const selectedListNames = Array.from(document.querySelectorAll('input[name="target-list-checkbox"]:checked'))
            .map(cb => cb.parentNode.textContent.trim());
        els.detailList.textContent = selectedListNames.join(', ');
        els.detailCampaignId.textContent = state.campaignId;
        
        if (els.testBlock) els.testBlock.style.display = 'block';
        if (els.approvalGate) els.approvalGate.style.display = 'block';
        
        hideSpinner();
        setWorkflowStep('publish');
        showNotify('success', 'Updated', "Campaign updated successfully!");
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Update Error', e.message);
    }
}

async function triggerSendNow() {
    showSpinner("Launching campaign... Blasting email...");
    
    try {
        const res = await fetch(`/api/campaigns/${state.campaignId}/send?webinar_id=${state.activeWebinarId}`, {
            method: 'POST'
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Failed to trigger sending.");
        }
        
        state.campaignStatus = 'sent';
        setReadOnlyMode(true);
        
        hideSpinner();
        
        // Update and show Publish Screen
        els.launchStatusCircle.className = 'status-circle success';
        els.launchStatusCircle.innerHTML = '<i class="ti ti-rocket"></i>';
        els.launchTitle.textContent = "Campaign Launched!";
        els.launchSubtitle.textContent = "Listmonk is currently dispatching emails to your list.";
        
        // Fill Launch Details
        els.detailSubject.textContent = els.emailSubjectInput.value;
        
        const selectedListNames = Array.from(document.querySelectorAll('input[name="target-list-checkbox"]:checked'))
            .map(cb => cb.parentNode.textContent.trim());
        els.detailList.textContent = selectedListNames.join(', ');
        els.detailCampaignId.textContent = state.campaignId;
        
        state.testSent = false;
        updateTestBadge();
        
        els.testBlock.style.display = 'block';
        els.approvalGate.style.display = 'none'; // Approved already
        
        setWorkflowStep('publish');
        showNotify('success', 'Campaign Launched', "Success! The webinar campaign has been launched.");
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Launch Error', e.message);
    }
}

function configureWorkspaceButtons() {
    const isStaged = (state.campaignId !== null);
    const isSent = (state.campaignStatus === 'sent');
    
    const stageBtn = document.getElementById('stage-campaign-btn');
    const updateBtn = document.getElementById('update-campaign-btn');
    const sendBtn = document.getElementById('send-now-btn');
    
    if (isStaged) {
        if (stageBtn) stageBtn.style.display = 'none';
        if (updateBtn) updateBtn.style.display = 'inline-flex';
        if (sendBtn) {
            sendBtn.style.display = 'inline-flex';
            if (state.campaignStatus === 'staged' && !isSent) {
                sendBtn.classList.add('glow');
                sendBtn.disabled = false;
            } else {
                sendBtn.classList.remove('glow');
                sendBtn.disabled = true;
            }
        }
    } else {
        if (stageBtn) stageBtn.style.display = 'inline-flex';
        if (updateBtn) updateBtn.style.display = 'none';
        if (sendBtn) {
            sendBtn.style.display = 'none';
            sendBtn.classList.remove('glow');
        }
    }
}

function setReadOnlyMode(readOnly) {
    const inputs = [
        els.emailSubjectInput,
        els.emailBodyInput,
        els.episodeNumber,
        els.signOffName,
        els.meetLink,
        els.episodeDate,
        els.templateSelect,
        els.proposedBigIdea,
        els.q1Input,
        els.q2Input,
        els.q3Input
    ];
    inputs.forEach(inp => {
        if (inp) inp.disabled = readOnly;
    });
    
    document.querySelectorAll('input[name="action-focus-radio"]').forEach(r => {
        r.disabled = readOnly;
    });
    
    document.querySelectorAll('input[name="target-list-checkbox"]').forEach(c => {
        c.disabled = readOnly;
    });
    
    const stageBtn = document.getElementById('stage-campaign-btn');
    const updateBtn = document.getElementById('update-campaign-btn');
    const sendBtn = document.getElementById('send-now-btn');
    const approveBtn = document.getElementById('approve-send-btn');
    
    // Toggle warning marquee banners
    document.querySelectorAll('.sent-warning-banner').forEach(banner => {
        banner.style.display = readOnly ? 'block' : 'none';
    });
    
    if (readOnly) {
        if (stageBtn) {
            stageBtn.disabled = true;
            stageBtn.setAttribute('title', 'This button is inactive because the campaign has been sent already.');
        }
        if (updateBtn) {
            updateBtn.disabled = true;
            updateBtn.setAttribute('title', 'This button is inactive because the campaign has been sent already.');
        }
        if (sendBtn) {
            sendBtn.disabled = true;
            sendBtn.classList.remove('glow');
            sendBtn.setAttribute('title', 'This button is inactive because the campaign has been sent already.');
        }
        if (approveBtn) {
            approveBtn.disabled = true;
            approveBtn.setAttribute('title', 'This button is inactive because the campaign has been sent already.');
        }
    } else {
        if (stageBtn) {
            stageBtn.disabled = false;
            stageBtn.removeAttribute('title');
        }
        if (updateBtn) {
            updateBtn.disabled = false;
            updateBtn.removeAttribute('title');
        }
        if (sendBtn) {
            sendBtn.removeAttribute('title');
        }
        if (approveBtn) {
            approveBtn.disabled = false;
            approveBtn.removeAttribute('title');
        }
    }
}

// -------------------------------------------------------------
// Quotes and Videos Regeneration endpoints calls
// -------------------------------------------------------------
async function triggerQuotesRegeneration() {
    if (!state.activeWebinarId) return;
    
    showSpinner("Regenerating quotes using Gemini (high temperature)...");
    try {
        const res = await fetch(`/api/webinars/${state.activeWebinarId}/regenerate-quotes`, {
            method: 'POST'
        });
        if (!res.ok) throw new Error("Quotes regeneration API failed.");
        
        const data = await res.json();
        renderQuotes(data.candidate_quotes);
        hideSpinner();
        showNotify('success', 'Quotes Regenerated', "Successfully extracted another 10 quotes!");
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Regeneration Error', e.message);
    }
}

async function triggerVideosRegeneration() {
    if (!state.activeWebinarId) return;
    
    showSpinner("Regenerating video recommendations using Gemini...");
    try {
        const res = await fetch(`/api/webinars/${state.activeWebinarId}/regenerate-videos`, {
            method: 'POST'
        });
        if (!res.ok) throw new Error("Video regeneration API failed.");
        
        const data = await res.json();
        renderVideos(data.video_recommendations);
        hideSpinner();
        showNotify('success', 'Recommendation Regenerated', "Successfully extracted new recommendation!");
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Regeneration Error', e.message);
    }
}

// -------------------------------------------------------------
// Template & Campaign Split Preview Modals Logic
// -------------------------------------------------------------
async function openTemplatePreview() {
    const templateId = els.templateSelect.value;
    if (!templateId) return;
    
    showSpinner("Fetching template layout...");
    try {
        const res = await fetch(`/api/templates/${templateId}`);
        if (!res.ok) throw new Error("Failed to fetch template detail.");
        
        const data = await res.json();
        const template = data.template;
        
        document.getElementById('template-preview-title').textContent = `Template: ${template.name}`;
        
        const iframe = document.getElementById('template-preview-iframe');
        iframe.srcdoc = template.body;
        
        document.getElementById('template-preview-modal').style.display = 'flex';
    } catch (e) {
        showNotify('error', 'Preview Error', "Error loading template preview: " + e.message);
    } finally {
        hideSpinner();
    }
}

async function openCampaignPreviewModal() {
    showSpinner("Compiling campaign preview...");
    try {
        const preview = await compileCampaignPreview();
        
        // Populate Gmail mock
        document.getElementById('gmail-mock-subject').textContent = preview.subject || "(No Subject)";
        document.getElementById('gmail-mock-snippet').textContent = preview.snippet || "";
        
        // Populate template iframe
        const iframe = document.getElementById('campaign-preview-iframe');
        iframe.srcdoc = preview.bodyHtml;
        
        // Modal stage button logic
        const modalStageBtn = document.getElementById('preview-modal-stage-btn');
        if (state.campaignId !== null) {
            modalStageBtn.style.display = 'none';
        } else {
            modalStageBtn.style.display = 'inline-flex';
        }
        
        document.getElementById('campaign-preview-modal').style.display = 'flex';
    } catch (e) {
        showNotify('error', 'Preview Error', "Error generating campaign preview: " + e.message);
    } finally {
        hideSpinner();
    }
}

async function compileCampaignPreview() {
    const subject = els.emailSubjectInput.value;
    const bodyMarkdown = els.emailBodyInput.value;
    const templateId = els.templateSelect.value;
    
    // Compile Markdown to HTML
    let emailHtml = "";
    if (typeof marked !== 'undefined') {
        emailHtml = marked.parse(bodyMarkdown);
    } else {
        emailHtml = bodyMarkdown;
    }
    
    // Resolve variables
    emailHtml = emailHtml.replace(/\{\{\s*\.Subscriber\.FirstName\s*\}\}/g, "John");
    emailHtml = emailHtml.replace(/\{\{\s*\.Subscriber\.LastName\s*\}\}/g, "Doe");
    emailHtml = emailHtml.replace(/\{\{\s*\.Subscriber\.Email\s*\}\}/g, "john.doe@example.com");
    
    let finalHtml = emailHtml;
    
    if (templateId) {
        try {
            const res = await fetch(`/api/templates/${templateId}`);
            if (res.ok) {
                const data = await res.json();
                const templateHtml = data.template.body;
                
                if (templateHtml.includes('{{ template "content" . }}')) {
                    finalHtml = templateHtml.replace('{{ template "content" . }}', emailHtml);
                } else if (templateHtml.includes('{{define "content"}}')) {
                    finalHtml = templateHtml.replace(/\{\{define\s+"content"\}\}[\s\S]*?\{\{end\}\}/, emailHtml);
                } else {
                    finalHtml = templateHtml.replace('</body>', `${emailHtml}</body>`);
                }
            }
        } catch (e) {
            console.error("Failed to wrap template content", e);
        }
    }
    
    return {
        subject: subject,
        bodyHtml: finalHtml,
        snippet: stripHtml(emailHtml).substring(0, 80)
    };
}

function stripHtml(html) {
    let doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || "";
}

// Accordion Collapsible Campaigns Config
function setupAccordionToggle() {
    const toggleBtn = document.getElementById('config-accordion-toggle');
    const accordion = document.querySelector('.campaign-config-accordion');
    const content = document.getElementById('config-accordion-content');
    
    if (toggleBtn && accordion && content) {
        toggleBtn.addEventListener('click', () => {
            const isOpen = accordion.classList.toggle('open');
            content.style.display = isOpen ? 'block' : 'none';
        });
    }
}

// -------------------------------------------------------------
// STAGE 4: TESTING & DISPATCH ACTIONS
// -------------------------------------------------------------
function updateTestBadge() {
    if (state.testSent) {
        els.detailTestBadge.textContent = "Tested";
        els.detailTestBadge.className = "badge badge-success";
    } else {
        els.detailTestBadge.textContent = "Unsent";
        els.detailTestBadge.className = "badge badge-error";
    }
}

async function triggerTestSend() {
    const email = els.testEmailInput.value.trim();
    if (!email) {
        showNotify('warning', 'Invalid Email', "Please enter a valid recipient email address for the test.");
        return;
    }
    
    showSpinner("Sending test campaign email via Listmonk...");
    
    try {
        const res = await fetch(`/api/campaigns/${state.campaignId}/test`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emails: [email] })
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Failed to trigger test.");
        }
        
        state.testSent = true;
        updateTestBadge();
        
        if (els.approveSendBtn) els.approveSendBtn.disabled = false;
        
        hideSpinner();
        showNotify('success', 'Test Sent', `Test email sent successfully to: ${email}`);
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Test Send Error', e.message);
    }
}

async function triggerFinalCampaignSend() {
    showSpinner("Launching campaign... Blasting email...");
    
    try {
        const res = await fetch(`/api/campaigns/${state.campaignId}/send?webinar_id=${state.activeWebinarId}`, {
            method: 'POST'
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Failed to trigger sending.");
        }
        
        state.campaignStatus = 'sent';
        setReadOnlyMode(true);
        
        hideSpinner();
        
        els.launchStatusCircle.className = 'status-circle success';
        els.launchStatusCircle.innerHTML = '<i class="ti ti-rocket"></i>';
        els.launchTitle.textContent = "Campaign Launched!";
        els.launchSubtitle.textContent = "Listmonk is currently dispatching emails to your list.";
        
        if (els.testBlock) els.testBlock.style.display = 'none';
        if (els.approvalGate) els.approvalGate.style.display = 'none';
        
        showNotify('success', 'Campaign Launched', "Success! The webinar campaign has been launched.");
    } catch (e) {
        hideSpinner();
        showNotify('error', 'Launch Error', e.message);
    }
}
