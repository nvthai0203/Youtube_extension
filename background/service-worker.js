/* global chrome, importScripts, YTE */
importScripts("../shared/defaults.js");

const YOUTUBE_URLS = ["*://www.youtube.com/*", "*://m.youtube.com/*"];

/**
 * Chrome does not inject manifest content scripts into tabs that were already
 * open when the extension is installed or updated, so do it here: the toggles
 * then work without reloading those tabs.
 */
async function injectIntoOpenTabs() {
  const tabs = await chrome.tabs.query({ url: YOUTUBE_URLS });
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined || tab.discarded) return;
      const target = { tabId: tab.id };
      try {
        await chrome.scripting.insertCSS({ target, files: ["content/hide.css"] });
        await chrome.scripting.executeScript({
          target,
          files: ["shared/defaults.js", "content/content.js"],
        });
      } catch (error) {
        console.warn("[YouTube UI Hide] Could not inject into tab", tab.id, error);
      }
    })
  );
}

/** Toolbar badge/title reflect the master switch. */
async function updateAction(enabled) {
  await chrome.action.setBadgeText({ text: enabled ? "" : "OFF" });
  await chrome.action.setBadgeBackgroundColor({ color: "#6b7280" });
  await chrome.action.setTitle({
    title: enabled ? "YouTube UI Hide" : "YouTube UI Hide (đang tắt)",
  });
}

async function refreshAction() {
  const stored = await chrome.storage.sync.get("enabled");
  await updateAction(YTE.normalizeSettings(stored).enabled);
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const stored = await chrome.storage.sync.get(Object.keys(YTE.DEFAULT_SETTINGS));
  await chrome.storage.sync.set(YTE.normalizeSettings(stored));
  await refreshAction();

  if (reason === "install" || reason === "update") {
    await injectIntoOpenTabs();
  }
});

// The badge is not persisted across browser restarts.
chrome.runtime.onStartup.addListener(refreshAction);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync" || !("enabled" in changes)) return;
  const { newValue } = changes.enabled;
  updateAction(typeof newValue === "boolean" ? newValue : YTE.DEFAULT_SETTINGS.enabled);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-extension") return;
  const stored = await chrome.storage.sync.get("enabled");
  const { enabled } = YTE.normalizeSettings(stored);
  await chrome.storage.sync.set({ enabled: !enabled });
});
