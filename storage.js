/**
 * storage.js - YouTube Focus Mode Extension
 * ─────────────────────────────────────────
 * A clean Promise-based wrapper around chrome.storage.local.
 * Shared between popup.js and content.js.
 */

/**
 * Default preferences applied on first install or after reset.
 */
const DEFAULT_PREFERENCES = {
  focusMode: false,
  hideShorts: true,
  hideComments: false,
  hideRecommendations: true,
  hideHomeFeed: false,
  hideAutoplay: true,
  learningMode: false
};

/**
 * Returns the default preferences object (a fresh copy each time).
 * @returns {Object}
 */
function getDefaultPreferences() {
  return { ...DEFAULT_PREFERENCES };
}

/**
 * Loads preferences from chrome.storage.local.
 * Merges with defaults to ensure all keys are present even after updates.
 * @returns {Promise<Object>} - Resolved preferences object
 */
function getPreferences() {
  return new Promise((resolve) => {
    chrome.storage.local.get('preferences', (result) => {
      if (chrome.runtime.lastError) {
        console.warn('[YTFocusMode] Storage read error:', chrome.runtime.lastError.message);
        resolve(getDefaultPreferences());
        return;
      }

      const saved = result.preferences || {};
      // Merge saved prefs over defaults so new keys always have a value
      const merged = { ...getDefaultPreferences(), ...saved };
      resolve(merged);
    });
  });
}

/**
 * Saves the given preferences object to chrome.storage.local.
 * @param {Object} preferences - The preferences to persist
 * @returns {Promise<void>}
 */
function savePreferences(preferences) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ preferences }, () => {
      if (chrome.runtime.lastError) {
        console.warn('[YTFocusMode] Storage write error:', chrome.runtime.lastError.message);
        reject(chrome.runtime.lastError);
        return;
      }
      resolve();
    });
  });
}

/**
 * Resets preferences to factory defaults.
 * @returns {Promise<Object>} - The default preferences that were saved
 */
function resetPreferences() {
  const defaults = getDefaultPreferences();
  return savePreferences(defaults).then(() => defaults);
}
