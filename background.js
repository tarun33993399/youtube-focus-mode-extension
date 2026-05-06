/**
 * background.js - YouTube Focus Mode Extension
 * ─────────────────────────────────────────────
 * Service worker. Handles first-install defaults and badge management.
 * Kept intentionally lightweight to preserve browser performance.
 */

// ── First-install handler ────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    console.log('[YTFocusMode] Extension installed – writing default preferences.');

    const defaults = {
      focusMode: false,
      hideShorts: true,
      hideComments: false,
      hideRecommendations: true,
      hideHomeFeed: false,
      hideAutoplay: true,
      learningMode: false
    };

    await chrome.storage.local.set({ preferences: defaults });
    updateBadge(defaults.focusMode, defaults.learningMode);
  }

  if (details.reason === 'update') {
    console.log('[YTFocusMode] Extension updated to version', chrome.runtime.getManifest().version);
    // Merge in any new default keys without wiping saved prefs
    chrome.storage.local.get('preferences', (result) => {
      const saved = result.preferences || {};
      const defaults = {
        focusMode: false,
        hideShorts: true,
        hideComments: false,
        hideRecommendations: true,
        hideHomeFeed: false,
        hideAutoplay: true,
        learningMode: false
      };
      const merged = { ...defaults, ...saved };
      chrome.storage.local.set({ preferences: merged });
    });
  }
});

// ── Badge management ─────────────────────────────────────────────────────────

/**
 * Updates the extension toolbar badge.
 * Shows "ON" in red when focus mode is active, "LRN" in blue for learning mode.
 * Clears the badge when everything is off.
 *
 * @param {boolean} focusMode
 * @param {boolean} learningMode
 */
function updateBadge(focusMode, learningMode) {
  if (learningMode) {
    chrome.action.setBadgeText({ text: 'LRN' });
    chrome.action.setBadgeBackgroundColor({ color: '#2563EB' });
  } else if (focusMode) {
    chrome.action.setBadgeText({ text: 'ON' });
    chrome.action.setBadgeBackgroundColor({ color: '#FF0033' });
  } else {
    chrome.action.setBadgeText({ text: '' });
  }
}

// ── Message listener ─────────────────────────────────────────────────────────

/**
 * Listen for badge update requests from popup.js.
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'UPDATE_BADGE') {
    updateBadge(message.focusMode, message.learningMode);
    sendResponse({ ok: true });
  }
  return false; // No async response needed
});
