#!/usr/bin/env node
// Validates the extension and packs it into dist/<name>-v<version>.zip for
// upload to the Chrome Web Store. No dependencies; the zip is reproducible
// (sorted entries, fixed timestamps), so the same sources give the same file.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
// Everything the extension needs at runtime; nothing else goes in the zip.
const INCLUDE = ["manifest.json", "_locales", "background", "content", "popup", "shared", "icons"];

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}

const toPosix = (p) => p.split(sep).join("/");

function listFiles(entry) {
  const abs = join(ROOT, entry);
  if (!existsSync(abs)) fail(`Missing ${entry}`);
  if (statSync(abs).isFile()) return [entry];
  return readdirSync(abs, { withFileTypes: true })
    .filter((d) => !d.name.startsWith("."))
    .flatMap((d) => listFiles(posix.join(entry, d.name)));
}

// --- validate ---------------------------------------------------------------

let manifest;
try {
  manifest = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));
} catch (error) {
  fail(`manifest.json is not valid JSON: ${error.message}`);
}
if (manifest.manifest_version !== 3) fail("manifest_version must be 3");
if (!/^\d+(\.\d+){0,3}$/.test(manifest.version || "")) {
  fail(`Invalid version "${manifest.version}" (expected 1-4 dot-separated integers)`);
}

// --- locales (chrome.i18n) --------------------------------------------------

/** locale -> { lower-cased message key -> message } (Chrome matches keys case-insensitively). */
const locales = {};
const LOCALES_DIR = join(ROOT, "_locales");
if (existsSync(LOCALES_DIR)) {
  for (const dir of readdirSync(LOCALES_DIR, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const file = `_locales/${dir.name}/messages.json`;
    if (!existsSync(join(ROOT, file))) fail(`Missing ${file}`);
    let raw;
    try {
      raw = JSON.parse(readFileSync(join(ROOT, file), "utf8"));
    } catch (error) {
      fail(`${file} is not valid JSON: ${error.message}`);
    }
    locales[dir.name] = Object.fromEntries(
      Object.entries(raw).map(([key, value]) => [key.toLowerCase(), value?.message])
    );
  }
}
const localeNames = Object.keys(locales).sort();
if (localeNames.length && !manifest.default_locale) {
  fail("_locales exists but manifest.json has no default_locale");
}
if (manifest.default_locale && !locales[manifest.default_locale]) {
  fail(`default_locale "${manifest.default_locale}" has no _locales/${manifest.default_locale}`);
}

/**
 * The value of a manifest string in every locale: { locale: text }, or
 * { "": text } when it is not a __MSG_key__ placeholder. Every locale must
 * define the key, so no Store listing silently falls back to another language.
 */
function resolveAll(field, value) {
  const match = /^__MSG_(\w+?)__$/.exec(value);
  if (!match) return { "": value };
  if (!localeNames.length) fail(`${field} uses ${value} but there is no _locales folder`);
  const out = {};
  for (const locale of localeNames) {
    const message = locales[locale][match[1].toLowerCase()];
    if (typeof message !== "string" || !message) {
      fail(`_locales/${locale}/messages.json has no "${match[1]}" (used by ${field})`);
    }
    out[locale] = message;
  }
  return out;
}

// Every locale must translate the same keys as the default locale.
if (manifest.default_locale) {
  const expected = Object.keys(locales[manifest.default_locale]);
  for (const locale of localeNames) {
    const keys = new Set(Object.keys(locales[locale]));
    const missing = expected.filter((key) => !keys.has(key));
    const extra = [...keys].filter((key) => !(key in locales[manifest.default_locale]));
    if (missing.length) fail(`_locales/${locale} is missing: ${missing.join(", ")}`);
    if (extra.length) {
      fail(`_locales/${locale} has keys not in ${manifest.default_locale}: ${extra.join(", ")}`);
    }
  }
}

// Chrome Web Store limits (counted in characters), checked in every locale.
for (const [field, max] of [
  ["name", 75],
  ["short_name", 12],
  ["description", 132],
]) {
  if (manifest[field] === undefined) continue;
  for (const [locale, text] of Object.entries(resolveAll(field, manifest[field]))) {
    const length = [...text].length;
    if (length > max) {
      fail(`${field}${locale ? ` (${locale})` : ""} is ${length} characters (Store limit ${max})`);
    }
  }
}
// Other localized strings only need to exist.
if (manifest.action?.default_title)
  resolveAll("action.default_title", manifest.action.default_title);
for (const [name, command] of Object.entries(manifest.commands || {})) {
  if (command.description) resolveAll(`commands.${name}.description`, command.description);
}

const files = [...new Set(INCLUDE.flatMap(listFiles))].sort();
const packed = new Set(files);

/** Paths the manifest refers to, relative to the extension root. */
const referenced = [
  ...Object.values(manifest.icons || {}),
  ...Object.values(manifest.action?.default_icon || {}),
  manifest.action?.default_popup,
  manifest.background?.service_worker,
  ...(manifest.content_scripts || []).flatMap((cs) => [...(cs.js || []), ...(cs.css || [])]),
].filter(Boolean);

// Local files referenced from extension HTML pages (script/link/img).
for (const page of files.filter((f) => f.endsWith(".html"))) {
  const html = readFileSync(join(ROOT, page), "utf8");
  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    if (/^[a-z]+:|^#|^\/\//i.test(url)) continue; // external or anchor
    referenced.push(posix.normalize(posix.join(posix.dirname(page), url)));
  }
}

// Messages used by data-i18n* attributes in extension pages must exist.
if (localeNames.length) {
  const defaults = locales[manifest.default_locale];
  for (const page of files.filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(join(ROOT, page), "utf8");
    for (const [, key] of html.matchAll(/\bdata-i18n(?:-[\w-]+)?="([^"]+)"/g)) {
      if (!defaults[key.toLowerCase()]) fail(`${page} uses message "${key}" not in _locales`);
    }
  }
}

const missing = [...new Set(referenced)].filter((p) => !packed.has(p.replace(/^\//, "")));
if (missing.length) fail(`Referenced but not packaged:\n  ${missing.join("\n  ")}`);

// --- zip --------------------------------------------------------------------

const DOS_TIME = 0; // 00:00:00
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01
const UTF8_FLAG = 0x0800;

function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const deflated = deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(stored ? 0 : 8, 8); // method
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28); // extra length

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made by: Unix, v2.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(UTF8_FLAG, 8);
    central.writeUInt16LE(stored ? 0 : 8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    // extra, comment, disk start, internal attrs: 0
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // -rw-r--r--
    central.writeUInt32LE(offset, 42);

    locals.push(local, nameBuf, body);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }

  const centralDir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDir, end]);
}

const entries = files.map((name) => ({ name, data: readFileSync(join(ROOT, name)) }));
const archive = zip(entries);

const names = resolveAll("name", manifest.name || "extension");
const slug = String(names[manifest.default_locale] ?? Object.values(names)[0])
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");
const outFile = join(DIST, `${slug}-v${manifest.version}.zip`);
mkdirSync(DIST, { recursive: true });
writeFileSync(outFile, archive);

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const rawSize = entries.reduce((sum, e) => sum + e.data.length, 0);
console.log(
  `✔ ${toPosix(relative(ROOT, outFile))}: ${entries.length} files, ${kb(rawSize)} → ${kb(archive.length)}`
);
for (const { name } of entries) console.log(`  ${name}`);
