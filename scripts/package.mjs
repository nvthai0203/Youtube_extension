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
const INCLUDE = ["manifest.json", "background", "content", "popup", "shared", "icons"];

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

// Chrome Web Store limits (counted in characters).
for (const [field, max] of [
  ["name", 75],
  ["short_name", 12],
  ["description", 132],
]) {
  const value = manifest[field];
  if (value !== undefined && [...value].length > max) {
    fail(`manifest ${field} is ${[...value].length} characters (Store limit ${max})`);
  }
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

const slug = String(manifest.name || "extension")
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
