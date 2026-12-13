(function (root) {
  const DEFAULT_SETTINGS = Object.freeze({
    // Master switch: when false, nothing is hidden or redirected.
    enabled: true,
    hideShorts: false,
    redirectShorts: false,
    hideComments: false,
    hideRelated: false,
    hideHomeFeed: false,
    hideSidebar: false,
    hideEndScreens: false,
    hideLiveChat: false,
  });

  // Order of the switches in the popup. Labels and descriptions are in
  // _locales/*/messages.json as "<key>_label" and "<key>_desc".
  const TOGGLE_META = Object.freeze(
    [
      "hideShorts",
      "redirectShorts",
      "hideComments",
      "hideRelated",
      "hideHomeFeed",
      "hideSidebar",
      "hideEndScreens",
      "hideLiveChat",
    ].map((key) =>
      Object.freeze({ key, labelMessage: `${key}_label`, descriptionMessage: `${key}_desc` })
    )
  );

  const CLASS_MAP = Object.freeze({
    hideShorts: "yte-hide-shorts",
    hideComments: "yte-hide-comments",
    hideRelated: "yte-hide-related",
    hideHomeFeed: "yte-hide-home-feed",
    hideSidebar: "yte-hide-sidebar",
    hideEndScreens: "yte-hide-end-screens",
    hideLiveChat: "yte-hide-live-chat",
  });

  function normalizeSettings(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    const next = {};
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      next[key] = typeof source[key] === "boolean" ? source[key] : DEFAULT_SETTINGS[key];
    }
    return next;
  }

  root.YTE = Object.freeze({
    DEFAULT_SETTINGS,
    TOGGLE_META,
    CLASS_MAP,
    normalizeSettings,
  });
})(typeof globalThis !== "undefined" ? globalThis : self);
