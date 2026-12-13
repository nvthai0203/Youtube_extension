/* global chrome, YTE */
(function () {
  if (typeof YTE === "undefined") return;

  const SETTING_KEYS = Object.keys(YTE.DEFAULT_SETTINGS);
  let current = YTE.normalizeSettings(YTE.DEFAULT_SETTINGS);

  /** False once the extension was reloaded/updated and this script orphaned. */
  function isContextValid() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function syncClasses() {
    const root = document.documentElement;
    if (!root) return;
    for (const [key, className] of Object.entries(YTE.CLASS_MAP)) {
      // toggle(name, force) is a no-op (no mutation) when already in the
      // desired state, so this does not retrigger the observer below.
      root.classList.toggle(className, Boolean(current[key]));
    }
  }

  function applySettings(settings) {
    current = YTE.normalizeSettings(settings);
    syncClasses();
  }

  async function loadAndApply() {
    try {
      applySettings(await chrome.storage.sync.get(SETTING_KEYS));
    } catch (error) {
      console.warn("[YouTube UI Hide] Failed to load settings", error);
      applySettings(YTE.DEFAULT_SETTINGS);
    }
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") return;

    const touched = SETTING_KEYS.some((key) =>
      Object.prototype.hasOwnProperty.call(changes, key)
    );
    if (!touched) return;

    const next = { ...current };
    for (const key of SETTING_KEYS) {
      if (Object.prototype.hasOwnProperty.call(changes, key)) {
        next[key] = changes[key].newValue;
      }
    }
    applySettings(next);
  });

  // Re-apply our classes if the page overwrites <html class="...">.
  const observer = new MutationObserver(() => {
    if (!isContextValid()) {
      // An orphaned copy must stop, or it would fight the freshly injected one.
      observer.disconnect();
      return;
    }
    syncClasses();
  });

  function observeRoot() {
    if (!document.documentElement) return false;
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    syncClasses();
    return true;
  }

  if (!observeRoot()) {
    // Extremely early document_start: <html> may not exist yet.
    document.addEventListener("readystatechange", observeRoot, { once: true });
  }

  loadAndApply();
})();
