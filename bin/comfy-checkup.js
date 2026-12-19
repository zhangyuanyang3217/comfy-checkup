#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { manifestFromBuffer } from "../src/manifest.js";
import { renderText, renderMarkdown } from "../src/report.js";
import { checkLocalDir } from "../src/local.js";

const VERSION = "0.2.0";
const HELP = `comfy-checkup ${VERSION} — dependency manifest for a ComfyUI workflow, before you share it.
分享 ComfyUI 工作流前，先生成依赖清单：要装哪些节点包、下载哪些模型、放哪个文件夹。

Usage: comfy-checkup <workflow.json | image.png> [options]

Options:
  --md              Markdown manifest (paste into Civitai / a forum post)
  --json            Machine-readable JSON
  --lang <en|zh>    Report language (default: system language)
  --check-local <dir>  Compare against your ComfyUI folder: which packs/models are
                    already installed, which are missing (pre-flight before opening)
  --allow-unknown   Exit 0 even if unknown node types are found
  -h, --help        Show this help
  -v, --version     Show version

Exit codes: 0 identified (and, with --check-local, ready to open) · 1 unknown nodes
or missing local packs/models · 2 could not run.
Pure local, read-only: never downloads, never installs, never modifies your files.`;

const args = process.argv.slice(2);
let file = null, lang = (process.env.LANG ?? "").toLowerCase().startsWith("zh") ? "zh" : "en";
let md = false, json = false, allowUnknown = false, checkLocal = null;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "-h" || a === "--help") { console.log(HELP); process.exit(0); }
  else if (a === "-v" || a === "--version") { console.log(VERSION); process.exit(0); }
  else if (a === "--md") md = true;
  else if (a === "--json") json = true;
  else if (a === "--allow-unknown") allowUnknown = true;
  else if (a === "--check-local") checkLocal = args[++i];
  else if (a.startsWith("--check-local=")) checkLocal = a.slice(14);
  else if (a === "--lang") lang = args[++i];
  else if (a.startsWith("--lang=")) lang = a.slice(7);
  else if (a.startsWith("-")) { console.error(`unknown option: ${a}\n\n${HELP}`); process.exit(2); }
  else file = a;
}
if (!file) { console.error(HELP); process.exit(2); }
if (!["en", "zh"].includes(lang)) { console.error(`--lang must be en or zh`); process.exit(2); }

let buf;
try { buf = readFileSync(file); }
catch (e) { console.error(`cannot read ${file}: ${e.message}`); process.exit(2); }

let manifest;
try { manifest = manifestFromBuffer(buf, file); }
catch (e) { console.error(`comfy-checkup: ${e.message}`); process.exit(2); }

let local = null;
if (checkLocal) {
  try { local = checkLocalDir(manifest, checkLocal); }
  catch (e) { console.error(`comfy-checkup: ${e.message}`); process.exit(2); }
}

if (json) console.log(JSON.stringify(local ? { ...manifest, localCheck: local } : manifest, null, 2));
else if (md) process.stdout.write(renderMarkdown(manifest, { lang, local }));
else process.stdout.write(renderText(manifest, { lang, file, local }));

const unknownFail = manifest.unknownNodes.length && !allowUnknown;
process.exit(unknownFail || (local && !local.ready) ? 1 : 0);
