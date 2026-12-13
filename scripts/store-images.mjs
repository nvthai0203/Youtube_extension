#!/usr/bin/env node
/* global chrome, document, YTE */
// Generates Chrome Web Store images into store/images/<locale>/:
//   1-4 *.png  screenshots, 1280×800
//   promo-440x280.png  small promo tile
// Each screenshot shows the real extension popup (rendered from this repo in
// Chromium, in that locale) next to a headline. Images are 24-bit PNG (no
// alpha), as the Store requires.
//
// Needs Playwright with Chromium, which is not a project dependency:
//   npm install --no-save playwright && npx playwright install chromium
//   npm run store-images
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync, crc32 } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "store", "images");

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error(
    "✖ Playwright is not installed. Run:\n" +
      "  npm install --no-save playwright && npx playwright install chromium"
  );
  process.exit(1);
}

const ICON = `data:image/png;base64,${readFileSync(join(ROOT, "icons", "icon128.png")).toString("base64")}`;

// --- copy ---------------------------------------------------------------------

const COPY = {
  en: {
    lang: "en",
    chromeLang: "en-US",
    shots: [
      {
        file: "1-hide.png",
        title: "A calmer YouTube, your way",
        text: "Hide the parts that pull you away. One switch each, applied instantly to every open tab.",
        chips: [
          "Shorts",
          "Comments",
          "Recommendations",
          "Home feed",
          "Sidebar",
          "End screens",
          "Live chat",
        ],
        settings: { hideShorts: true, hideComments: true, hideRelated: true, hideHomeFeed: true },
      },
      {
        file: "2-shorts.png",
        title: "Watch Shorts as regular videos",
        text: "Every Shorts link opens in the standard player, with seek bar, speed and theater mode. Back still takes you where you were.",
        redirect: true,
        settings: { redirectShorts: true, hideComments: true },
      },
      {
        file: "3-pause.png",
        title: "Pause everything with one switch",
        text: "Keep your settings and see YouTube as usual. Turn it back on with a click or a shortcut.",
        pause: true,
        settings: { enabled: false, hideShorts: true, hideComments: true, hideRelated: true },
      },
      {
        file: "4-private.png",
        title: "Private by design",
        text: "Your choices stay in Chrome. Nothing else is collected.",
        bullets: [
          "No data collected or sent",
          "No servers, tracking or ads",
          "Open source, MIT license",
          "In English and Vietnamese",
        ],
        settings: { hideShorts: true, redirectShorts: true, hideHomeFeed: true },
      },
    ],
    promo: "Hide Shorts, comments and recommendations",
  },
  vi: {
    lang: "vi",
    chromeLang: "vi",
    shots: [
      {
        file: "1-hide.png",
        title: "YouTube gọn gàng, theo cách của bạn",
        text: "Ẩn những phần gây xao nhãng. Mỗi phần một công tắc, áp dụng ngay trên mọi tab đang mở.",
        chips: [
          "Shorts",
          "Bình luận",
          "Video đề xuất",
          "Trang chủ",
          "Thanh bên",
          "Màn hình kết thúc",
          "Trò chuyện trực tiếp",
        ],
        settings: { hideShorts: true, hideComments: true, hideRelated: true, hideHomeFeed: true },
      },
      {
        file: "2-shorts.png",
        title: "Xem Shorts như video thường",
        text: "Mọi link Shorts mở bằng trình phát quen thuộc: thanh tua, chỉnh tốc độ, chế độ rạp hát. Nút Back vẫn đưa bạn về trang trước.",
        redirect: true,
        settings: { redirectShorts: true, hideComments: true },
      },
      {
        file: "3-pause.png",
        title: "Tạm tắt tất cả chỉ với một công tắc",
        text: "Giữ nguyên cài đặt, YouTube hiển thị như bình thường. Bật lại bằng một cú bấm hoặc phím tắt.",
        pause: true,
        settings: { enabled: false, hideShorts: true, hideComments: true, hideRelated: true },
      },
      {
        file: "4-private.png",
        title: "Riêng tư ngay từ thiết kế",
        text: "Lựa chọn của bạn chỉ được lưu trong Chrome. Không thu thập gì khác.",
        bullets: [
          "Không thu thập hay gửi dữ liệu",
          "Không máy chủ, không theo dõi, không quảng cáo",
          "Mã nguồn mở, giấy phép MIT",
          "Tiếng Việt và tiếng Anh",
        ],
        settings: { hideShorts: true, redirectShorts: true, hideHomeFeed: true },
      },
    ],
    promo: "Ẩn Shorts, bình luận và video đề xuất",
  },
};

// --- templates ----------------------------------------------------------------

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
  );

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; }
  body {
    font-family: Inter, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    color: #f3f5f7;
    background:
      radial-gradient(90% 70% at 0% 0%, rgba(20, 184, 166, 0.22), transparent 60%),
      radial-gradient(70% 60% at 100% 100%, rgba(20, 184, 166, 0.10), transparent 60%),
      #0f1115;
    -webkit-font-smoothing: antialiased;
  }
`;

function visual(shot) {
  if (shot.chips) {
    return `<ul class="chips">${shot.chips.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`;
  }
  if (shot.bullets) {
    return `<ul class="bullets">${shot.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`;
  }
  if (shot.redirect) {
    return `<div class="urls">
      <div class="url from">youtube.com/<b>shorts/</b>aBcD123xyz0</div>
      <div class="arrow">↓</div>
      <div class="url to">youtube.com/<b>watch?v=</b>aBcD123xyz0</div>
    </div>`;
  }
  if (shot.pause) {
    return `<div class="pause">
      <div class="toolbar"><img src="${ICON}" alt="" /><span class="badge">OFF</span></div>
      <div class="keys"><kbd>Alt</kbd><span>+</span><kbd>Shift</kbd><span>+</span><kbd>Y</kbd></div>
    </div>`;
  }
  return "";
}

function screenshotHtml(copy, shot, popupDataUrl, popupSize) {
  // Fit the popup (captured at 2x) into the right column.
  const maxH = 704;
  const scale = Math.min(1, maxH / popupSize.height);
  const w = Math.round(popupSize.width * scale);
  const h = Math.round(popupSize.height * scale);
  return `<!doctype html><html lang="${copy.lang}"><head><meta charset="utf-8"><style>
    ${BASE_CSS}
    .wrap { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr auto;
            align-items: center; gap: 72px; padding: 48px 112px 48px 96px; }
    .brand { display: flex; align-items: center; gap: 12px; color: #c9ced6;
             font-size: 20px; font-weight: 600; letter-spacing: 0.01em; }
    .brand img { width: 36px; height: 36px; border-radius: 9px; }
    h1 { margin-top: 28px; font-family: "Inter Display", Inter, sans-serif; font-size: 56px;
         line-height: 1.08; font-weight: 700; letter-spacing: -0.02em; text-wrap: balance; }
    p.lead { margin-top: 20px; font-size: 22px; line-height: 1.5; color: #a9b1bc; max-width: 560px; }
    .chips { margin-top: 36px; display: flex; flex-wrap: wrap; gap: 10px; list-style: none; max-width: 600px; }
    .chips li { padding: 9px 16px 9px 14px; border-radius: 999px; font-size: 18px; font-weight: 600;
                background: rgba(20, 184, 166, 0.14); border: 1px solid rgba(20, 184, 166, 0.45); }
    .chips li::before { content: "✓"; margin-right: 8px; color: #2dd4bf; }
    .bullets { margin-top: 32px; list-style: none; display: grid; gap: 14px; }
    .bullets li { font-size: 21px; font-weight: 500; display: flex; align-items: center; gap: 14px; }
    .bullets li::before { content: "✓"; flex: none; width: 30px; height: 30px; border-radius: 50%;
                          display: grid; place-items: center; font-size: 16px; font-weight: 700;
                          background: rgba(20, 184, 166, 0.16); color: #2dd4bf; }
    .urls { margin-top: 36px; display: grid; gap: 10px; justify-items: start; }
    .url { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 21px; padding: 14px 20px;
           border-radius: 12px; background: #171a21; border: 1px solid rgba(255,255,255,0.1); }
    .url.from { color: #8b93a0; text-decoration: line-through; text-decoration-color: rgba(255,59,48,0.8); }
    .url.to { border-color: rgba(20, 184, 166, 0.55); }
    .url b { font-weight: 700; color: #f3f5f7; }
    .url.from b { color: #ff6b61; } .url.to b { color: #2dd4bf; }
    .arrow { font-size: 26px; color: #8b93a0; padding-left: 24px; }
    .pause { margin-top: 36px; display: flex; align-items: center; gap: 36px; }
    .toolbar { position: relative; width: 76px; height: 76px; border-radius: 18px; background: #171a21;
               border: 1px solid rgba(255,255,255,0.1); display: grid; place-items: center; }
    .toolbar img { width: 44px; height: 44px; filter: grayscale(0.2); }
    .badge { position: absolute; right: 6px; bottom: 8px; background: #6b7280; color: #fff;
             font-size: 13px; font-weight: 700; padding: 2px 6px; border-radius: 6px; }
    .keys { display: flex; align-items: center; gap: 10px; font-size: 22px; color: #8b93a0; }
    kbd { font-family: inherit; font-size: 20px; font-weight: 600; color: #f3f5f7; min-width: 52px;
          text-align: center; padding: 12px 16px; border-radius: 12px; background: #1d212a;
          border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 4px 0 rgba(0,0,0,0.45); }
    .popup { width: ${w}px; height: ${h}px; border-radius: 16px; overflow: hidden;
             border: 1px solid rgba(255,255,255,0.12);
             box-shadow: 0 30px 80px rgba(0,0,0,0.55), 0 0 0 8px rgba(255,255,255,0.03); }
    .popup img { width: 100%; height: 100%; display: block; }
  </style></head><body><div class="wrap">
    <div>
      <div class="brand"><img src="${ICON}" alt="" />YouTube UI Hide</div>
      <h1>${esc(shot.title)}</h1>
      <p class="lead">${esc(shot.text)}</p>
      ${visual(shot)}
    </div>
    <div class="popup"><img src="${popupDataUrl}" alt="" /></div>
  </div></body></html>`;
}

function promoHtml(copy) {
  return `<!doctype html><html lang="${copy.lang}"><head><meta charset="utf-8"><style>
    ${BASE_CSS}
    body { display: grid; place-items: center; }
    .tile { display: grid; justify-items: center; gap: 14px; text-align: center; padding: 0 28px; }
    img { width: 84px; height: 84px; border-radius: 20px; box-shadow: 0 12px 30px rgba(0,0,0,0.45); }
    h1 { font-family: "Inter Display", Inter, sans-serif; font-size: 34px; font-weight: 700; letter-spacing: -0.01em; }
    p { font-size: 17px; color: #a9b1bc; line-height: 1.35; text-wrap: balance; }
  </style></head><body><div class="tile">
    <img src="${ICON}" alt="" /><h1>YouTube UI Hide</h1><p>${esc(copy.promo)}</p>
  </div></body></html>`;
}

// --- PNG: drop the alpha channel (Store wants 24-bit PNG) ---------------------

function pngToRgb(buf) {
  const chunks = [];
  let ihdr;
  const idat = [];
  for (let off = 8; off < buf.length;) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") ihdr = data;
    else if (type === "IDAT") idat.push(data);
    else if (type !== "IEND") chunks.push({ type, data });
    off += 12 + len;
  }
  const width = ihdr.readUInt32BE(0);
  const height = ihdr.readUInt32BE(4);
  const [depth, colorType, , , interlace] = ihdr.subarray(8);
  if (depth !== 8 || interlace !== 0) throw new Error("Unsupported PNG");
  if (colorType === 2) return buf; // already RGB
  if (colorType !== 6) throw new Error(`Unsupported PNG color type ${colorType}`);

  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = width * bpp;
  const out = Buffer.alloc(height * (1 + width * 3));
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[i] = (line[i] + add) & 0xff;
    }
    const o = y * (1 + width * 3);
    out[o] = 0; // filter: none
    for (let x = 0; x < width; x++) line.copy(out, o + 1 + x * 3, x * 4, x * 4 + 3);
    prev = line;
  }

  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, crc]);
  };
  const header = Buffer.from(ihdr);
  header[9] = 2; // color type RGB
  return Buffer.concat([
    buf.subarray(0, 8),
    chunk("IHDR", header),
    ...chunks.map((c) => chunk(c.type, c.data)),
    chunk("IDAT", deflateSync(out, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- capture ------------------------------------------------------------------

async function capturePopups(copy) {
  const profile = mkdtempSync(join(tmpdir(), "yte-store-"));
  const [language] = copy.chromeLang.split("-");
  const context = await chromium.launchPersistentContext(profile, {
    headless: false,
    args: ["--headless=new", `--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`],
    env: { ...process.env, LANGUAGE: language, LANG: `${copy.chromeLang.replace("-", "_")}.UTF-8` },
    viewport: { width: 340, height: 1400 }, // tall enough that the popup never scrolls
    deviceScaleFactor: 2,
  });
  try {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent("serviceworker");
    const id = new URL(worker.url()).host;
    // onInstalled writes the defaults asynchronously; wait for it so it does
    // not overwrite the settings set for the first shot.
    await worker.evaluate(async () => {
      const keys = Object.keys(YTE.DEFAULT_SETTINGS);
      for (let i = 0; i < 100; i++) {
        const stored = await chrome.storage.sync.get(keys);
        if (keys.every((key) => key in stored)) return;
        await new Promise((r) => setTimeout(r, 50));
      }
    });
    await new Promise((r) => setTimeout(r, 300));
    const shots = [];
    for (const shot of copy.shots) {
      // Start from the defaults so each shot only lists what differs.
      await worker.evaluate(
        (settings) => chrome.storage.sync.set({ ...YTE.DEFAULT_SETTINGS, ...settings }),
        shot.settings
      );
      const page = await context.newPage();
      await page.goto(`chrome-extension://${id}/popup/popup.html`);
      await page.waitForSelector(".row");
      await page.evaluate(() => document.fonts.ready);
      // A real popup is sized to its content; do the same.
      const size = await page.evaluate(() => {
        const rect = document.body.getBoundingClientRect();
        return { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
      });
      await page.setViewportSize(size);
      const png = await page.screenshot({ animations: "disabled" });
      shots.push({ dataUrl: `data:image/png;base64,${png.toString("base64")}`, size });
      await page.close();
    }
    return shots;
  } finally {
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }
}

const browser = await chromium.launch();
try {
  for (const [locale, copy] of Object.entries(COPY)) {
    const popups = await capturePopups(copy);
    const dir = join(OUT, locale);
    mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    for (const [i, shot] of copy.shots.entries()) {
      await page.setContent(screenshotHtml(copy, shot, popups[i].dataUrl, popups[i].size));
      await page.evaluate(() => document.fonts.ready);
      writeFileSync(join(dir, shot.file), pngToRgb(await page.screenshot()));
      console.log(`✔ store/images/${locale}/${shot.file}`);
    }
    await page.setViewportSize({ width: 440, height: 280 });
    await page.setContent(promoHtml(copy));
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(join(dir, "promo-440x280.png"), pngToRgb(await page.screenshot()));
    console.log(`✔ store/images/${locale}/promo-440x280.png`);
    await page.close();
  }
} finally {
  await browser.close();
}
