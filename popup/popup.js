(function () {
  const listEl = document.getElementById("toggles");
  const resetBtn = document.getElementById("reset-btn");
  const masterInput = document.getElementById("enabled");
  const pausedNote = document.getElementById("paused-note");
  const shortcutHint = document.getElementById("shortcut-hint");
  const SETTING_KEYS = Object.keys(YTE.DEFAULT_SETTINGS);

  const t = (name, substitutions) => chrome.i18n.getMessage(name, substitutions);

  /** Fill in static text from _locales via data-i18n* attributes. */
  function localizePage() {
    document.documentElement.lang = t("htmlLang") || "en";
    document.title = t("extName");
    for (const el of document.querySelectorAll("[data-i18n]")) {
      el.textContent = t(el.dataset.i18n);
    }
    for (const el of document.querySelectorAll("[data-i18n-title]")) {
      el.title = t(el.dataset.i18nTitle);
    }
    for (const el of document.querySelectorAll("[data-i18n-aria-label]")) {
      el.setAttribute("aria-label", t(el.dataset.i18nAriaLabel));
    }
  }

  /** key -> { row, input } so updates can be applied in place. */
  const rows = new Map();
  let masterEnabled = YTE.DEFAULT_SETTINGS.enabled;

  function setMasterState(enabled) {
    masterEnabled = enabled;
    masterInput.checked = enabled;
    pausedNote.hidden = enabled;
    listEl.classList.toggle("is-paused", !enabled);
    for (const { input } of rows.values()) input.disabled = !enabled;
  }

  function setRowState(key, checked) {
    if (key === "enabled") {
      setMasterState(checked);
      return;
    }
    const entry = rows.get(key);
    if (!entry) return;
    entry.input.checked = checked;
    entry.row.classList.toggle("is-on", checked);
  }

  async function saveSetting(key, value) {
    try {
      await chrome.storage.sync.set({ [key]: value });
    } catch (error) {
      console.warn("[YouTube UI Hide] Failed to save setting", key, error);
      // Roll back the UI so it reflects what is actually stored.
      const stored = await chrome.storage.sync.get(key).catch(() => ({}));
      setRowState(key, YTE.normalizeSettings(stored)[key]);
    }
  }

  function createToggleRow(meta, checked) {
    const row = document.createElement("label");
    row.className = "row";

    const copy = document.createElement("div");
    copy.className = "row-copy";
    const title = document.createElement("h2");
    title.textContent = t(meta.labelMessage);
    const description = document.createElement("p");
    description.textContent = t(meta.descriptionMessage);
    copy.append(title, description);

    const switchWrap = document.createElement("div");
    switchWrap.className = "switch";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = meta.key;
    input.setAttribute("aria-label", title.textContent);
    input.disabled = !masterEnabled;

    const slider = document.createElement("span");
    slider.className = "slider";

    switchWrap.append(input, slider);
    row.append(copy, switchWrap);

    input.addEventListener("change", () => {
      row.classList.toggle("is-on", input.checked);
      saveSetting(meta.key, input.checked);
    });

    rows.set(meta.key, { row, input });
    setRowState(meta.key, checked);
    return row;
  }

  async function init() {
    const stored = await chrome.storage.sync.get(SETTING_KEYS);
    const settings = YTE.normalizeSettings(stored);
    masterEnabled = settings.enabled;

    const fragment = document.createDocumentFragment();
    for (const meta of YTE.TOGGLE_META) {
      fragment.appendChild(createToggleRow(meta, settings[meta.key]));
    }
    listEl.replaceChildren(fragment);
    setMasterState(settings.enabled);
    showShortcut();
  }

  /** Show the keyboard shortcut the user actually has set, if any. */
  async function showShortcut() {
    try {
      const commands = await chrome.commands.getAll();
      const command = commands.find((c) => c.name === "toggle-extension");
      shortcutHint.textContent =
        command && command.shortcut ? ` ${t("shortcutHint", [command.shortcut])}` : "";
    } catch (_) {
      shortcutHint.textContent = "";
    }
  }

  masterInput.addEventListener("change", () => {
    setMasterState(masterInput.checked);
    saveSetting("enabled", masterInput.checked);
  });

  resetBtn.addEventListener("click", async () => {
    try {
      // The UI is updated by the storage.onChanged listener below.
      await chrome.storage.sync.set({ ...YTE.DEFAULT_SETTINGS });
    } catch (error) {
      console.warn("[YouTube UI Hide] Failed to reset settings", error);
    }
  });

  // Keep the popup in sync with changes from elsewhere (reset, another
  // device via sync) without rebuilding the DOM, so focus and the switch
  // animation are preserved.
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") return;
    for (const key of SETTING_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(changes, key)) continue;
      const { newValue } = changes[key];
      setRowState(key, typeof newValue === "boolean" ? newValue : YTE.DEFAULT_SETTINGS[key]);
    }
  });

  localizePage();
  init();
})();
