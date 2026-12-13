# Chrome Web Store listing (English)

Text to paste into the Chrome Web Store Developer Dashboard for the English listing. The "Detailed description" field takes plain text only (no Markdown), so it is in a code block below to copy verbatim.

Keep this file in sync with `listing.vi.md` when features change.

## Short description

Comes from `extDescription` in `_locales/en/messages.json` (max 132 characters, checked by `npm run package`):

> Hide YouTube Shorts, comments, recommendations, home feed, sidebar, end screens and live chat. Watch Shorts as regular videos.

## Detailed description

```text
YouTube UI Hide helps you stay focused on YouTube by hiding the parts of the interface that pull your attention away. Each part has its own switch in the popup: turn it on to hide, turn it off to bring it back, with no page reload.

WHAT YOU CAN HIDE
• Shorts: Shorts shelves on the home and search pages, the Shorts entry in the navigation, and Shorts video cards
• Comments: the comment section below videos
• Recommendations: suggested videos next to or below the video you are watching
• Home feed: the grid of recommended videos on the home page
• Sidebar: the navigation menu on the left
• End screens: video and channel cards at the end of videos, and info cards in the player
• Live chat: live chat and chat replay

WATCH SHORTS AS REGULAR VIDEOS
Turn on "Shorts → regular video" to open every Shorts link in the standard video player, with a seek bar, playback speed and theater mode. It works both when you click a Short inside YouTube and when you open a shared Shorts link. The Back button still takes you to where you were.

QUICK ON/OFF
• A master switch at the top of the popup pauses the whole extension while keeping each setting.
• Press Alt+Shift+Y to turn it on or off (change it at chrome://extensions/shortcuts).
• While paused, the extension icon shows an OFF badge.

CONVENIENT
• Changes apply instantly to every open YouTube tab.
• Settings sync across your computers when Chrome sync is on.
• Works on www.youtube.com and m.youtube.com.
• Hides elements with CSS, so it stays lightweight.

PRIVACY
The extension does not collect, store or send any personal data or watch history. Only your on/off choices are saved, in Chrome's own storage. No servers, no tracking, no ads.

OPEN SOURCE
Source code is available under the MIT license: https://github.com/nvthai0203/Youtube_extension

NOTE
YouTube changes its layout often. If something stops being hidden, please report it on the GitHub page above so it can be fixed.

The extension is available in English and Vietnamese and follows your Chrome language.

YouTube UI Hide is an independent extension. It is not affiliated with, sponsored by or endorsed by YouTube or Google LLC.
```

## "Privacy practices" tab

The Dashboard asks these once for the whole item (not per language). The answers below are the English equivalents of those in `listing.vi.md`; use whichever language you prefer.

### Single purpose

```text
Customize the YouTube interface to reduce distractions: hide the parts the user chooses (Shorts, comments, recommendations, home feed, sidebar, end screens, live chat) and open Shorts in the regular video player.
```

### Permission justification

| Permission                                         | Justification                                                                                                                                                   |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                          | Saves the user's on/off choices and syncs them across devices with `chrome.storage.sync`.                                                                       |
| `scripting`                                        | When the extension is installed or updated, injects its CSS and script into YouTube tabs that are already open, so settings take effect without a page reload.  |
| Host permission `www.youtube.com`, `m.youtube.com` | Runs the content script on YouTube to hide the interface parts the user selected and to redirect Shorts links to the regular player. No other site is accessed. |

### Remote code

```text
No. All code is included in the extension package; no remote code is loaded or executed.
```

### Data usage

- Collects none of the data types listed by the Store. Leave every box unchecked.
- Tick all three certifications: no selling of data to third parties; no use or transfer of data for purposes unrelated to the item's single purpose; no use or transfer of data to determine creditworthiness or for lending purposes.

## Images

Ready in `store/images/en/` (Vietnamese in `store/images/vi/`); regenerate with `npm run store-images`:

- Screenshots, 1280×800, 24-bit PNG (upload in this order):
  1. `1-hide.png`: hide distracting parts
  2. `2-shorts.png`: watch Shorts as regular videos
  3. `3-pause.png`: master switch and shortcut
  4. `4-private.png`: privacy
- Small promo tile, 440×280: `promo-440x280.png`
- Icon, 128×128: `icons/icon128.png`

The images show the extension's real popup. You may add one real before/after screenshot of YouTube (up to 5 screenshots).
