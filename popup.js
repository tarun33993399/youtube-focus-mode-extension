/**
 * popup.js - YouTube Focus Mode Extension
 * ────────────────────────────────────────
 * Controls the popup UI: loads saved preferences, binds toggle events,
 * handles quick-action buttons, sends messages to content.js, and
 * manages the toolbar badge via background.js.
 */

'use strict';

// ── DOM element references ───────────────────────────────────────────────────

const el = {
  // Status card
  statusCard:      document.getElementById('statusCard'),
  statusIndicator: document.getElementById('statusIndicator'),
  statusLabel:     document.getElementById('statusLabel'),
  statusSub:       document.getElementById('statusSub'),
  statusBadge:     document.getElementById('statusBadge'),

  // Notice
  notYouTubeNotice: document.getElementById('notYouTubeNotice'),

  // Toggles
  focusMode:        document.getElementById('focusModeToggle'),
  hideShorts:       document.getElementById('hideShortsToggle'),
  hideComments:     document.getElementById('hideCommentsToggle'),
  hideRecs:         document.getElementById('hideRecsToggle'),
  hideHomeFeed:     document.getElementById('hideHomeFeedToggle'),
  hideAutoplay:     document.getElementById('hideAutoplayToggle'),
  learningMode:     document.getElementById('learningModeToggle'),

  // Buttons
  btnLearningMode:  document.getElementById('btnLearningMode'),
  btnDisableAll:    document.getElementById('btnDisableAll'),
  btnCleanPage:     document.getElementById('btnCleanPage'),
  btnReset:         document.getElementById('btnReset'),

  // Toast
  toast: document.getElementById('toast')
};

// ── State ────────────────────────────────────────────────────────────────────

let currentPrefs = null;
let toastTimer   = null;

// ── Toast helper ─────────────────────────────────────────────────────────────

/**
 * Shows a small feedback toast inside the popup.
 * @param {string} msg   - Message text
 * @param {'success'|'error'|'info'} [type='success']
 * @param {number} [duration=2000] ms
 */
function showToast(msg, type = 'success', duration = 2000) {
  clearTimeout(toastTimer);

  el.toast.textContent = msg;
  el.toast.className = `toast toast--${type} show`;

  toastTimer = setTimeout(() => {
    el.toast.classList.remove('show');
  }, duration);
}

// ── Status card ──────────────────────────────────────────────────────────────

/**
 * Updates the status card to reflect current preferences.
 * @param {Object} prefs
 */
function updateStatusCard(prefs) {
  const card  = el.statusCard;
  const dot   = el.statusIndicator;
  const badge = el.statusBadge;

  // Reset
  card.classList.remove('active', 'learning');
  dot.classList.remove('active', 'learning');
  badge.classList.remove('active', 'learning');

  if (prefs.learningMode) {
    card.classList.add('learning');
    dot.classList.add('learning');
    badge.classList.add('learning');
    el.statusLabel.textContent = 'Learning Mode Active';
    el.statusSub.textContent   = 'All filters on – study without distraction';
    badge.textContent          = 'LEARN';
  } else if (prefs.focusMode) {
    card.classList.add('active');
    dot.classList.add('active');
    badge.classList.add('active');
    el.statusLabel.textContent = 'Focus Mode Active';
    el.statusSub.textContent   = 'Distractions are hidden on YouTube';
    badge.textContent          = 'ON';
  } else {
    el.statusLabel.textContent = 'Focus Mode Off';
    el.statusSub.textContent   = 'YouTube is in normal mode';
    badge.textContent          = 'OFF';
  }
}

// ── Toggle sync ──────────────────────────────────────────────────────────────

/**
 * Pushes the current preferences into all toggle checkboxes.
 * @param {Object} prefs
 */
function syncToggles(prefs) {
  el.focusMode.checked    = prefs.focusMode;
  el.hideShorts.checked   = prefs.hideShorts;
  el.hideComments.checked = prefs.hideComments;
  el.hideRecs.checked     = prefs.hideRecommendations;
  el.hideHomeFeed.checked = prefs.hideHomeFeed;
  el.hideAutoplay.checked = prefs.hideAutoplay;
  el.learningMode.checked = prefs.learningMode;
}

// ── Badge update ─────────────────────────────────────────────────────────────

/**
 * Asks background.js to update the toolbar badge.
 * @param {Object} prefs
 */
function updateBadge(prefs) {
  chrome.runtime.sendMessage({
    type:         'UPDATE_BADGE',
    focusMode:    prefs.focusMode,
    learningMode: prefs.learningMode
  }).catch(() => { /* service worker may be sleeping – ignore */ });
}

// ── Send settings to YouTube tab ─────────────────────────────────────────────

/**
 * Sends APPLY_SETTINGS to the active YouTube tab's content script.
 * Shows a notice if the active tab is not YouTube.
 *
 * @param {Object}  prefs
 * @param {boolean} [showFeedback=true]
 */
async function applyToYouTube(prefs, showFeedback = true) {
  let tabs;
  try {
    tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch (err) {
    showToast('Could not access tabs', 'error');
    return;
  }

  const tab = tabs[0];
  const isYT = tab && tab.url && /youtube\.com/.test(tab.url);

  el.notYouTubeNotice.style.display = isYT ? 'none' : 'flex';

  if (!isYT) {
    if (showFeedback) showToast('Open YouTube to apply changes', 'info', 2500);
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, {
      type:        'APPLY_SETTINGS',
      preferences: prefs
    });
    if (showFeedback) showToast('✓ Settings applied', 'success');
  } catch (_) {
    // Content script may not be injected yet on a fresh tab – that's fine;
    // content.js will read from storage on its own init.
    if (showFeedback) showToast('Refresh YouTube to see changes', 'info', 2500);
  }
}

// ── Save + apply helper ──────────────────────────────────────────────────────

/**
 * Persists preferences, updates the UI, and pushes to the YouTube tab.
 * @param {Object} prefs
 */
async function saveAndApply(prefs) {
  currentPrefs = prefs;

  try {
    await savePreferences(prefs);
  } catch (_) {
    showToast('Storage error – could not save', 'error');
    return;
  }

  syncToggles(prefs);
  updateStatusCard(prefs);
  updateBadge(prefs);
  await applyToYouTube(prefs, false);
}

// ── Toggle event handlers ────────────────────────────────────────────────────

/** Called whenever any toggle changes */
async function onToggleChange() {
  const newPrefs = {
    focusMode:           el.focusMode.checked,
    hideShorts:          el.hideShorts.checked,
    hideComments:        el.hideComments.checked,
    hideRecommendations: el.hideRecs.checked,
    hideHomeFeed:        el.hideHomeFeed.checked,
    hideAutoplay:        el.hideAutoplay.checked,
    learningMode:        el.learningMode.checked
  };

  // If Learning Mode toggled ON, also set focusMode to true
  if (newPrefs.learningMode) {
    newPrefs.focusMode           = true;
    newPrefs.hideShorts          = true;
    newPrefs.hideComments        = true;
    newPrefs.hideRecommendations = true;
    newPrefs.hideAutoplay        = true;
  }

  // If Focus Mode toggled OFF manually, also turn off Learning Mode
  if (!newPrefs.focusMode) {
    newPrefs.learningMode = false;
  }

  await saveAndApply(newPrefs);
  showToast('✓ Preferences saved', 'success');
}

// ── Quick Action buttons ─────────────────────────────────────────────────────

/** Enable Learning Mode */
el.btnLearningMode.addEventListener('click', async () => {
  const prefs = {
    ...currentPrefs,
    focusMode:           true,
    hideShorts:          true,
    hideComments:        true,
    hideRecommendations: true,
    hideAutoplay:        true,
    learningMode:        true
  };
  await saveAndApply(prefs);
  showToast('🎓 Learning Mode enabled', 'success');
});

/** Disable All Filters */
el.btnDisableAll.addEventListener('click', async () => {
  const prefs = {
    focusMode:           false,
    hideShorts:          false,
    hideComments:        false,
    hideRecommendations: false,
    hideHomeFeed:        false,
    hideAutoplay:        false,
    learningMode:        false
  };
  await saveAndApply(prefs);

  // Also tell the tab to restore the page
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0] && /youtube\.com/.test(tabs[0].url)) {
      await chrome.tabs.sendMessage(tabs[0].id, { type: 'RESTORE_PAGE' });
    }
  } catch (_) {}

  showToast('✕ All filters disabled', 'info');
});

/** Clean Current Page */
el.btnCleanPage.addEventListener('click', async () => {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab  = tabs[0];

    if (!tab || !/youtube\.com/.test(tab.url)) {
      showToast('Open YouTube to clean the page', 'info', 2500);
      return;
    }

    await chrome.tabs.sendMessage(tab.id, { type: 'CLEAN_PAGE' });
    showToast('🧹 Page cleaned', 'success');
  } catch (_) {
    showToast('Refresh YouTube and try again', 'info', 2500);
  }
});

/** Reset Preferences */
el.btnReset.addEventListener('click', async () => {
  try {
    const defaults = await resetPreferences();
    await saveAndApply(defaults);
    showToast('↺ Preferences reset to defaults', 'info');
  } catch (_) {
    showToast('Reset failed – please try again', 'error');
  }
});

// ── Bind individual toggle change events ─────────────────────────────────────

[
  el.focusMode,
  el.hideShorts,
  el.hideComments,
  el.hideRecs,
  el.hideHomeFeed,
  el.hideAutoplay,
  el.learningMode
].forEach((toggle) => toggle.addEventListener('change', onToggleChange));

// ── Initialisation ───────────────────────────────────────────────────────────

/**
 * On popup open: load preferences → render UI → check YouTube tab.
 */
async function init() {
  let prefs;
  try {
    prefs = await getPreferences();
  } catch (_) {
    prefs = getDefaultPreferences();
  }

  currentPrefs = prefs;
  syncToggles(prefs);
  updateStatusCard(prefs);

  // Check if the active tab is YouTube
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab  = tabs[0];
    const isYT = tab && tab.url && /youtube\.com/.test(tab.url);
    el.notYouTubeNotice.style.display = isYT ? 'none' : 'flex';
  } catch (_) {
    el.notYouTubeNotice.style.display = 'flex';
  }
}

init();
