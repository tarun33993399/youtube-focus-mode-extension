# YouTube Focus Mode Extension

> **Distraction-Free YouTube Learning Extension**  
> *Watch. Learn. Stay focused.*

A professional **Chrome / Brave / Chromium** browser extension built with Manifest V3 that transforms YouTube into a clean, distraction-free learning environment by hiding Shorts, comments, recommended videos, homepage feed, and autoplay distractions.

---

## ✨ Features

| Feature | Description |
|---|---|
| **Focus Mode Toggle** | Master switch — one click to hide all selected distractions |
| **Hide Shorts** | Removes Shorts from feed, sidebar, search results & channel tabs |
| **Hide Comments** | Hides the comments section on video pages |
| **Hide Recommendations** | Removes the right-sidebar suggested videos panel |
| **Hide Homepage Feed** | Hides the homepage video grid — forces intentional searching |
| **Hide Autoplay & Distractions** | Removes end-screen suggestions, merch shelves, mix suggestions |
| **🎓 Learning Mode** | One-click preset: enables all focus features for studying |
| **Saved Preferences** | All settings persist locally via `chrome.storage.local` |
| **SPA Navigation Support** | Works across YouTube's client-side navigation (no page reload needed) |
| **Clean Popup UI** | Premium dark-mode dashboard with animated toggles |

---

## 🛠️ Tech Stack

- **HTML5** — Popup structure
- **CSS3** — Premium dark-mode UI, animated toggles, glassmorphism accents
- **Vanilla JavaScript** — Zero dependencies
- **Chrome Extension Manifest V3** — Latest extension API
- **DOM Manipulation** — CSS-class-based hiding (elements are never deleted)
- **MutationObserver** — Watches YouTube's dynamic DOM for SPA navigation
- **`chrome.storage.local`** — Local preference persistence
- **`chrome.tabs`** — Live message passing from popup → content script

---

## 📁 Project Structure

```
youtube-focus-mode-extension/
│
├── manifest.json       ← Manifest V3 config
├── popup.html          ← Extension popup dashboard
├── popup.css           ← Premium dark-mode popup styles
├── popup.js            ← Popup logic, toggle events, quick actions
│
├── content.js          ← Injected into YouTube pages (DOM manipulation)
├── content.css         ← Styles injected into YouTube (hidden class, messages)
├── background.js       ← Service worker (install, badge management)
├── storage.js          ← Promise-wrapped chrome.storage.local helpers
│
├── README.md
│
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 🚀 Installation

### Load as an Unpacked Extension (Developer Mode)

1. **Download or clone** this repository to your computer.
2. Open **Chrome** or **Brave** browser.
3. Navigate to `chrome://extensions` in the address bar.
4. Toggle **Developer Mode** on (top-right corner).
5. Click **"Load unpacked"**.
6. Select the `youtube-focus-mode-extension` folder.
7. The extension will appear in your toolbar — **pin it** for quick access.

> ✅ Works on: Chrome, Brave, Edge, and all Chromium-based browsers.

---

## 🎯 Usage

1. Open **YouTube** in your browser.
2. Click the **YouTube Focus Mode** icon in the toolbar.
3. Turn on **Focus Mode** (master toggle).
4. Enable individual filters based on your needs.
5. Use **Learning Mode** for study sessions — it enables all focus settings in one click.

### Quick Actions

| Button | Action |
|---|---|
| 🎓 **Learning Mode** | Enables all filters optimised for educational video watching |
| ✕ **Disable All** | Turns everything off and restores YouTube instantly |
| 🧹 **Clean Page** | Re-runs DOM cleanup on the current YouTube page |
| ↺ **Reset** | Restores factory default preferences |

---

## ⚙️ Default Preferences

```json
{
  "focusMode":           false,
  "hideShorts":          true,
  "hideComments":        false,
  "hideRecommendations": true,
  "hideHomeFeed":        false,
  "hideAutoplay":        true,
  "learningMode":        false
}
```

---

## 🔒 Privacy

- ✅ **No user data collected**
- ✅ **No external servers contacted**
- ✅ **No analytics or tracking**
- ✅ **All preferences stored locally in your browser only**
- ✅ **Open source — inspect every line of code**

---

## 🧠 How It Works

### MutationObserver + SPA Navigation

YouTube is a Single-Page Application (SPA) — it uses `pushState` navigation without full page reloads. Standard `DOMContentLoaded` events don't fire on navigation.

This extension patches `history.pushState`, listens for `popstate`, and runs a **debounced MutationObserver** to re-apply focus rules whenever YouTube renders new content.

### CSS-Class Hiding (Non-Destructive)

Elements are **never permanently removed** from the DOM. Instead, the class `.ytfm-hidden { display: none !important; }` is added. When Focus Mode is toggled off, the class is simply removed — YouTube is fully restored.

### Protected Elements

The following are **never hidden** regardless of settings:
- `#primary` — Main video player area
- `#movie_player` — Video player itself
- `video` — HTML video element
- `#masthead` — YouTube header/search bar
- `ytd-player` — Player component

---

## 🗺️ YouTube Selectors Used

| Feature | Selectors |
|---|---|
| Shorts | `ytd-reel-shelf-renderer`, `ytd-guide-entry-renderer a[href="/shorts"]`, `a[href^="/shorts/"]` |
| Comments | `ytd-comments#comments`, `#comments` |
| Recommendations | `#secondary`, `ytd-watch-next-secondary-results-renderer` |
| Homepage Feed | `ytd-rich-grid-renderer` |
| Autoplay | `.ytp-endscreen-content`, `ytd-compact-autoplay-renderer`, `ytd-merch-shelf-renderer` |

---

## 🔮 Future Improvements

- [ ] Scheduled Focus Mode (enable automatically during study hours)
- [ ] Keyword-based video filtering
- [ ] Whitelist educational channels
- [ ] Focus session timer / analytics
- [ ] Sync settings across devices (`chrome.storage.sync`)
- [ ] Light / Dark popup theme toggle
- [ ] Custom CSS rule editor
- [ ] Keyboard shortcuts

---

## 📄 Resume Line

> **YouTube Focus Mode Extension** — Developed a Manifest V3 Chrome/Brave extension that enhances productivity on YouTube by hiding Shorts, comments, recommended videos, autoplay sections, and sidebar distractions using JavaScript DOM manipulation, MutationObserver, and local preference storage.

---

## 📜 License

MIT License — Free to use, modify, and distribute.

---

*Built for focused learning · YouTube Focus Mode v1.0.0*
