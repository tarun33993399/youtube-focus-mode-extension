/**
 * content.js - YouTube Focus Mode Extension
 * ──────────────────────────────────────────
 * Injected into every YouTube page. Reads preferences from storage,
 * applies DOM-level hiding rules, and keeps them applied across
 * YouTube's client-side (SPA) navigation via MutationObserver.
 *
 * KEY DESIGN DECISIONS:
 *  - Elements are NEVER deleted; they receive the class .ytfm-hidden
 *    so they can be cleanly restored just by removing that class.
 *  - MutationObserver callbacks are debounced to avoid excessive work.
 *  - The main video player (#primary, #movie_player, video) is
 *    explicitly protected and never touched.
 */

'use strict';

// ── State ────────────────────────────────────────────────────────────────────

/** Current preferences loaded from storage */
let prefs = null;

/** True while applyFocusMode() is already scheduled */
let applyScheduled = false;

/** MutationObserver instance watching for YouTube SPA changes */
let observer = null;

/** Last known URL used to detect SPA navigation */
let lastUrl = location.href;

// ── CSS Class constants ──────────────────────────────────────────────────────

const HIDDEN_CLASS  = 'ytfm-hidden';
const MSG_CLASS     = 'ytfm-message';
const MSG_ID_PREFIX = 'ytfm-msg-';

// ── Selectors ────────────────────────────────────────────────────────────────

/**
 * Each group contains one or more CSS selectors, tried in order.
 * We hide every element that matches ANY selector in the list.
 *
 * PROTECTED selectors (NEVER hidden):
 *   #primary, #movie_player, ytd-player, video, #masthead, #search
 */
const SELECTORS = {
  shorts: [
    'ytd-reel-shelf-renderer',
    'ytd-rich-shelf-renderer[is-shorts]',
    'ytd-guide-entry-renderer a[href="/shorts"]',
    'ytd-mini-guide-entry-renderer a[href="/shorts"]',
    'a[href^="/shorts/"]',
    // Shorts tab on channel pages
    'yt-tab-shape[tab-title="Shorts"]',
    // Search result short items
    'ytd-video-renderer a[href^="/shorts/"]'
  ],

  comments: [
    'ytd-comments#comments',
    '#comments',
    'ytd-item-section-renderer#sections',
    '#comments-test-id' // Fallback for some layouts
  ],

  recommendations: [
    '#secondary',
    '#secondary-inner',
    '#related',
    'ytd-watch-next-secondary-results-renderer'
  ],

  homeFeed: [
    'ytd-rich-grid-renderer',
    '#contents.ytd-rich-grid-renderer',
    'ytd-browse[page-subtype="home"] #primary'
  ],

  autoplay: [
    // Autoplay toggle
    '.ytp-autonav-toggle-button-container',
    // End-screen suggestions panel
    '.ytp-endscreen-content',
    // "Up next" panel below player (non-playlist)
    'ytd-compact-autoplay-renderer',
    // Merch shelf
    'ytd-merch-shelf-renderer',
    // Mix / playlist suggestions in sidebar
    'ytd-compact-radio-renderer',
    // Chips / filter bar on home
    'yt-chip-cloud-renderer'
  ]
};

/** Elements we must NEVER hide regardless of selectors above */
const PROTECTED_SELECTORS = [
  '#primary',
  '#movie_player',
  'ytd-player',
  'video',
  '#masthead',
  '#search',
  'ytd-searchbox'
];

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns true if the given element matches any protected selector.
 * @param {Element} el
 * @returns {boolean}
 */
function isProtected(el) {
  return PROTECTED_SELECTORS.some((sel) => {
    try { return el.matches(sel) || el.closest(sel) !== null; }
    catch (_) { return false; }
  });
}

/**
 * Simple debounce factory.
 * @param {Function} fn
 * @param {number} delay  ms
 * @returns {Function}
 */
function debounce(fn, delay) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Checks if we are currently on a YouTube page.
 * (Content scripts only load on YouTube, but guards against edge cases.)
 * @returns {boolean}
 */
function isYouTubePage() {
  return location.hostname.includes('youtube.com');
}

/**
 * Detects the current YouTube page type.
 * @returns {'home'|'watch'|'search'|'channel'|'other'}
 */
function getPageType() {
  const path = location.pathname;
  if (path === '/' || path === '') return 'home';
  if (path.startsWith('/watch'))    return 'watch';
  if (path.startsWith('/results'))  return 'search';
  if (path.startsWith('/shorts'))   return 'shorts';
  return 'other';
}

// ── Message injection ────────────────────────────────────────────────────────

/**
 * Injects a small informational message after a hidden element's parent.
 * Only one message per msgKey is ever inserted.
 *
 * @param {Element} referenceEl  - Element to insert message after
 * @param {string}  text         - Message text
 * @param {string}  msgKey       - Unique key (prevents duplicates)
 */
function injectHiddenMessage(referenceEl, text, msgKey) {
  const id = MSG_ID_PREFIX + msgKey;
  if (document.getElementById(id)) return; // already present

  const parent = referenceEl.parentElement;
  if (!parent) return;

  const msg = document.createElement('div');
  msg.id = id;
  msg.className = MSG_CLASS;
  msg.textContent = text;
  parent.insertBefore(msg, referenceEl.nextSibling);
}

/**
 * Removes all injected messages from the page.
 */
function removeAllMessages() {
  document.querySelectorAll(`.${MSG_CLASS}`).forEach((el) => el.remove());
}

// ── Core hide / restore ──────────────────────────────────────────────────────

/**
 * Hides all elements matching the given selectors,
 * skipping anything that is protected.
 *
 * @param {string[]} selectors
 * @param {string}   [msgText]   - Optional placeholder message
 * @param {string}   [msgKey]    - Required if msgText provided
 */
function hideElements(selectors, msgText, msgKey) {
  let firstHidden = null;

  selectors.forEach((sel) => {
    let elements;
    try { elements = document.querySelectorAll(sel); }
    catch (_) { return; }

    elements.forEach((el) => {
      if (isProtected(el)) return;
      if (!el.classList.contains(HIDDEN_CLASS)) {
        el.classList.add(HIDDEN_CLASS);
        if (!firstHidden) firstHidden = el;
      }
    });
  });

  if (msgText && msgKey && firstHidden) {
    injectHiddenMessage(firstHidden, msgText, msgKey);
  }
}

/**
 * Restores elements that were hidden by this extension (removes HIDDEN_CLASS).
 * @param {string[]} selectors
 */
function restoreElements(selectors) {
  selectors.forEach((sel) => {
    let elements;
    try { elements = document.querySelectorAll(sel); }
    catch (_) { return; }
    elements.forEach((el) => el.classList.remove(HIDDEN_CLASS));
  });
}

/**
 * Removes .ytfm-hidden from every element on the page.
 */
function restoreAllHiddenElements() {
  document.querySelectorAll(`.${HIDDEN_CLASS}`)
    .forEach((el) => el.classList.remove(HIDDEN_CLASS));
}

// ── Feature functions ────────────────────────────────────────────────────────

function hideShorts() {
  // Also find rich-shelf that CONTAINS the word "Shorts" in its title
  document.querySelectorAll('ytd-rich-shelf-renderer, ytd-reel-shelf-renderer').forEach((el) => {
    const title = el.querySelector('#title, .title, yt-formatted-string');
    if (title && /shorts/i.test(title.textContent)) {
      if (!isProtected(el)) el.classList.add(HIDDEN_CLASS);
    }
  });

  // Hide all Shorts link items in guide/mini-guide
  document.querySelectorAll('ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer').forEach((el) => {
    const link = el.querySelector('a[href]');
    if (link && link.getAttribute('href') === '/shorts') {
      if (!isProtected(el)) el.classList.add(HIDDEN_CLASS);
    }
  });

  // Use selector-based approach for remaining targets
  hideElements(
    SELECTORS.shorts,
    '⚡ Shorts hidden by YouTube Focus Mode',
    'shorts'
  );
}

function hideComments() {
  hideElements(
    SELECTORS.comments,
    '💬 Comments hidden for focused learning',
    'comments'
  );
}

function hideRecommendations() {
  hideElements(
    SELECTORS.recommendations,
    '🎯 Recommendations hidden to reduce distraction',
    'recommendations'
  );
}

function hideHomeFeed() {
  const pageType = getPageType();
  if (pageType !== 'home') return;

  hideElements(
    SELECTORS.homeFeed,
    '🏠 Homepage feed hidden. Search intentionally for what you want to learn.',
    'homefeed'
  );
}

function hideAutoplayDistractions() {
  hideElements(SELECTORS.autoplay, null, null);
}

/**
 * Enables Learning Mode – turns on all focus-related features.
 */
function applyLearningMode() {
  hideShorts();
  hideComments();
  hideRecommendations();
  hideHomeFeed();
  hideAutoplayDistractions();

  // Inject a subtle Learning Mode badge if not already present
  if (!document.getElementById('ytfm-learning-badge')) {
    const badge = document.createElement('div');
    badge.id = 'ytfm-learning-badge';
    badge.className = 'ytfm-focus-badge';
    badge.textContent = '🎓 Learning Mode Active';
    document.body.appendChild(badge);
  }
}

function removeLearningBadge() {
  const badge = document.getElementById('ytfm-learning-badge');
  if (badge) badge.remove();
}

// ── Main apply / remove ──────────────────────────────────────────────────────

/**
 * Applies all active hiding rules according to current preferences.
 */
function applyFocusMode() {
  if (!prefs || !isYouTubePage()) return;

  if (!prefs.focusMode && !prefs.learningMode) {
    removeFocusMode();
    return;
  }

  if (prefs.learningMode) {
    applyLearningMode();
    return;
  }

  // Standard focus mode – apply each toggle individually
  if (prefs.hideShorts)          hideShorts();
  if (prefs.hideComments)        hideComments();
  if (prefs.hideRecommendations) hideRecommendations();
  if (prefs.hideHomeFeed)        hideHomeFeed();
  if (prefs.hideAutoplay)        hideAutoplayDistractions();
}

/**
 * Restores YouTube to its normal state.
 */
function removeFocusMode() {
  restoreAllHiddenElements();
  removeAllMessages();
  removeLearningBadge();
}

// ── MutationObserver & SPA navigation ───────────────────────────────────────

/**
 * Debounced version of applyFocusMode so the observer doesn't fire
 * applyFocusMode hundreds of times per second during heavy DOM updates.
 */
const debouncedApply = debounce(() => {
  // Also check for URL change (YouTube SPA navigation)
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    // Give YouTube's React a tick to render the new page
    setTimeout(applyFocusMode, 500);
    return;
  }
  applyFocusMode();
}, 400);

/**
 * Starts observing YouTube DOM mutations and URL changes.
 */
function observeYouTubeChanges() {
  if (observer) return; // already running

  observer = new MutationObserver(() => {
    debouncedApply();
  });

  // Observe the whole document for subtree changes (child additions / removals)
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  // YouTube uses pushState for navigation; intercept it
  const originalPushState = history.pushState.bind(history);
  history.pushState = function (...args) {
    originalPushState(...args);
    lastUrl = location.href;
    setTimeout(applyFocusMode, 600);
  };

  window.addEventListener('popstate', () => {
    lastUrl = location.href;
    setTimeout(applyFocusMode, 600);
  });

  // YouTube native event for SPA navigation finish
  document.addEventListener('yt-navigate-finish', () => {
    lastUrl = location.href;
    setTimeout(applyFocusMode, 600);
  });
}

/**
 * Stops the MutationObserver.
 */
function disconnectObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

// ── Message listener (from popup.js) ────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'APPLY_SETTINGS') {
    prefs = message.preferences;

    if (prefs.focusMode || prefs.learningMode) {
      applyFocusMode();
    } else {
      removeFocusMode();
    }

    sendResponse({ ok: true, url: location.href });
  }

  if (message.type === 'CLEAN_PAGE') {
    // Force immediate re-apply
    applyFocusMode();
    sendResponse({ ok: true });
  }

  if (message.type === 'RESTORE_PAGE') {
    removeFocusMode();
    sendResponse({ ok: true });
  }

  return false;
});

// ── Initialisation ───────────────────────────────────────────────────────────

/**
 * Entry point: load preferences, apply rules, start observer.
 */
async function init() {
  if (!isYouTubePage()) return;

  try {
    prefs = await getPreferences();
  } catch (err) {
    console.warn('[YTFocusMode] Could not load preferences:', err);
    prefs = getDefaultPreferences();
  }

  applyFocusMode();
  observeYouTubeChanges();
}

// Run after DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
