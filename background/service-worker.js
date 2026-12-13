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

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const stored = await chrome.storage.sync.get(Object.keys(YTE.DEFAULT_SETTINGS));
  await chrome.storage.sync.set(YTE.normalizeSettings(stored));

  if (reason === "install" || reason === "update") {
    await injectIntoOpenTabs();
  }
});
