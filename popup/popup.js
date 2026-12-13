/* global chrome, YTE */
(function () {
  const listEl = document.getElementById("toggles");
  const resetBtn = document.getElementById("reset-btn");
  const SETTING_KEYS = Object.keys(YTE.DEFAULT_SETTINGS);

  /** key -> { row, input } so updates can be applied in place. */
  const rows = new Map();

  function setRowState(key, checked) {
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
    title.textContent = meta.label;
    const description = document.createElement("p");
    description.textContent = meta.description;
    copy.append(title, description);

    const switchWrap = document.createElement("div");
    switchWrap.className = "switch";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = meta.key;
    input.setAttribute("aria-label", meta.label);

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

    const fragment = document.createDocumentFragment();
    for (const meta of YTE.TOGGLE_META) {
      fragment.appendChild(createToggleRow(meta, settings[meta.key]));
    }
    listEl.replaceChildren(fragment);
  }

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
      setRowState(
        key,
        typeof newValue === "boolean" ? newValue : YTE.DEFAULT_SETTINGS[key]
      );
    }
  });

  init();
})();
