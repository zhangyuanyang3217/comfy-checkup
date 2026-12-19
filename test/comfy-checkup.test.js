import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { parseWorkflow, readPngText, pngChunk, workflowFromPng } from "../src/parse.js";
import { buildManifest, manifestFromBuffer, packFor } from "../src/manifest.js";
import { renderText, renderMarkdown } from "../src/report.js";

const ui = JSON.parse(readFileSync(new URL("../examples/ui-workflow.json", import.meta.url), "utf8"));
const api = JSON.parse(readFileSync(new URL("../examples/api-workflow.json", import.meta.url), "utf8"));
const bin = new URL("../bin/comfy-checkup.js", import.meta.url).pathname;
const ex = (f) => new URL(`../examples/${f}`, import.meta.url).pathname;

test("UI format: packs, models, folders", () => {
  const m = buildManifest(ui);
  assert.equal(m.format, "ui");
  assert.deepEqual(m.packs.map((p) => p.name), ["ComfyUI-Impact-Pack", "ComfyUI-Impact-Subpack"]);
  const byFile = Object.fromEntries(m.models.map((x) => [x.file, x.folder]));
  assert.equal(byFile["dreamshaperXL_v21TurboDPMSDE.safetensors"], "models/checkpoints");
  assert.equal(byFile["detail-tweaker-xl.safetensors"], "models/loras");
  assert.equal(byFile["bbox/face_yolov8m.pt"], "models/ultralytics");
  assert.equal(byFile["4x-UltraSharp.pth"], "models/upscale_models");
  assert.equal(m.unknownNodes.length, 0);
});

test("API format: input keys classify models", () => {
  const m = buildManifest(api);
  assert.equal(m.format, "api");
  const byFile = Object.fromEntries(m.models.map((x) => [x.file, x.folder]));
  assert.equal(byFile["flux1-dev-fp8.safetensors"], "models/diffusion_models");
  assert.equal(byFile["t5xxl_fp8_e4m3fn.safetensors"], "models/text_encoders");
  assert.equal(byFile["ae.safetensors"], "models/vae");
  assert.equal(byFile["controlnet-canny-sdxl-1.0.safetensors"], "models/controlnet");
  assert.ok(m.packs.some((p) => p.name === "comfyui_controlnet_aux"));
  assert.ok(m.packs.some((p) => p.name === "ComfyUI_IPAdapter_plus"));
  assert.equal(m.unknownNodes.length, 0);
});

test("unknown nodes are reported, not guessed", () => {
  const m = buildManifest({ nodes: [{ type: "KSampler", widgets_values: [] }, { type: "TotallyMadeUpNode", widgets_values: ["mystery.safetensors"] }] });
  assert.deepEqual(m.unknownNodes, ["TotallyMadeUpNode"]);
  assert.equal(m.models[0].kind, "unknown");
});

test("pattern packs: rgthree / pysssss / VHS / GGUF", () => {
  assert.equal(packFor("Power Lora Loader (rgthree)").name, "rgthree-comfy");
  assert.equal(packFor("ShowText|pysssss").name, "ComfyUI-Custom-Scripts");
  assert.equal(packFor("VHS_VideoCombine").name, "ComfyUI-VideoHelperSuite");
  assert.equal(packFor("UnetLoaderGGUF").name, "ComfyUI-GGUF");
  assert.equal(packFor("KSampler").builtin, true);
});

test("filename hints classify models without loader context", () => {
  const m = buildManifest({ "1": { class_type: "SomeLoader", inputs: { a: "ip-adapter-plus_sdxl_vit-h.safetensors", b: "CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors", c: "control_v11p_sd15_canny.pth" } } });
  const byFile = Object.fromEntries(m.models.map((x) => [x.file, x.folder]));
  assert.equal(byFile["ip-adapter-plus_sdxl_vit-h.safetensors"], "models/ipadapter");
  assert.equal(byFile["CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors"], "models/clip_vision");
  assert.equal(byFile["control_v11p_sd15_canny.pth"], "models/controlnet");
});

function makePng(chunks) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr), ...chunks,
    pngChunk("IDAT", deflateSync(Buffer.from([0, 0, 0, 0]))),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

test("PNG tEXt workflow chunk", () => {
  const png = makePng([pngChunk("tEXt", Buffer.concat([Buffer.from("workflow\0"), Buffer.from(JSON.stringify(ui))]))]);
  const m = manifestFromBuffer(png, "x.png");
  assert.equal(m.source, "png:workflow");
  assert.equal(m.format, "ui");
  assert.ok(m.packs.some((p) => p.name === "ComfyUI-Impact-Pack"));
});

test("PNG zTXt prompt chunk", () => {
  const data = Buffer.concat([Buffer.from("prompt\0\0"), deflateSync(Buffer.from(JSON.stringify(api)))]);
  const { data: parsed, chunk } = workflowFromPng(makePng([pngChunk("zTXt", data)]));
  assert.equal(chunk, "prompt");
  assert.equal(parseWorkflow(parsed).format, "api");
});

test("PNG iTXt compressed workflow chunk", () => {
  const head = Buffer.concat([Buffer.from("workflow\0"), Buffer.from([1, 0]), Buffer.from("\0\0")]);
  const png = makePng([pngChunk("iTXt", Buffer.concat([head, deflateSync(Buffer.from(JSON.stringify(ui)))]))]);
  assert.equal(manifestFromBuffer(png, "x.png").format, "ui");
});

test("PNG without workflow throws a clear error", () => {
  assert.throws(() => workflowFromPng(makePng([])), /no embedded workflow/);
  assert.throws(() => readPngText(Buffer.from("not png")), /not a PNG/);
});

test("reports: text zh + markdown", () => {
  const m = buildManifest(ui);
  assert.match(renderText(m, { lang: "zh", file: "w.json" }), /需要安装的自定义节点包/);
  assert.match(renderText(m, { lang: "en", file: "w.json" }), /ComfyUI-Impact-Pack/);
  const md = renderMarkdown(m, { lang: "en" });
  assert.match(md, /\[ComfyUI-Impact-Pack\]\(https:\/\/github\.com\/ltdrdata\/ComfyUI-Impact-Pack\)/);
  assert.match(md, /\| `4x-UltraSharp\.pth` \| `models\/upscale_models\/` \|/);
});

test("CLI exit codes: 0 clean, 1 unknown, 2 bad input", () => {
  assert.equal(spawnSync("node", [bin, ex("ui-workflow.json")]).status, 0);
  assert.equal(spawnSync("node", [bin, ex("shared-workflow.png"), "--lang", "zh"]).status, 0);
  const unknown = spawnSync("node", [bin, "-"], { input: "" });
  assert.equal(unknown.status, 2);
  const tmp = spawnSync("node", ["-e", `require('fs').writeFileSync('/tmp/cc-unknown.json', JSON.stringify({nodes:[{type:'NopeNode',widgets_values:[]}]}))`]);
  assert.equal(tmp.status, 0);
  assert.equal(spawnSync("node", [bin, "/tmp/cc-unknown.json"]).status, 1);
  assert.equal(spawnSync("node", [bin, "/tmp/cc-unknown.json", "--allow-unknown"]).status, 0);
  assert.equal(spawnSync("node", [bin, "/nonexistent.json"]).status, 2);
});

import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanLocal, checkLocal, checkLocalDir } from "../src/local.js";
import { validateRegistry } from "../src/registry-validate.js";
import { registry } from "../src/manifest.js";

function fakeComfy({ packs = [], models = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), "cc-comfy-"));
  for (const p of packs) mkdirSync(join(root, "custom_nodes", p), { recursive: true });
  for (const m of models) {
    mkdirSync(join(root, m, ".."), { recursive: true });
    writeFileSync(join(root, m), "x");
  }
  mkdirSync(join(root, "custom_nodes"), { recursive: true });
  mkdirSync(join(root, "models"), { recursive: true });
  return root;
}

test("registry is valid and expanded", () => {
  assert.deepEqual(validateRegistry(registry), []);
  assert.ok(registry.packs.length >= 40, `packs=${registry.packs.length}`);
  const nodes = registry.packs.reduce((s, p) => s + p.nodes.length, 0);
  assert.ok(nodes >= 1500, `nodes=${nodes}`);
  assert.equal(packFor("ADE_AdjustPEManual").name, "ComfyUI-AnimateDiff-Evolved");
  assert.equal(packFor("LayerColor: AutoAdjust").name, "ComfyUI_LayerStyle");
  assert.equal(packFor("easy a1111Loader").name, "ComfyUI-Easy-Use");
});

test("registry validator catches duplicates", () => {
  const bad = JSON.parse(JSON.stringify(registry));
  bad.packs[1].nodes.push(bad.packs[2].nodes[0]);
  assert.ok(validateRegistry(bad).some((e) => /claimed by both/.test(e)));
});

test("check-local: ready when packs and models are in place", () => {
  const root = fakeComfy({
    packs: ["ComfyUI-Impact-Pack", "ComfyUI-Impact-Subpack"],
    models: [
      "models/checkpoints/dreamshaperXL_v21TurboDPMSDE.safetensors",
      "models/loras/detail-tweaker-xl.safetensors",
      "models/ultralytics/bbox/face_yolov8m.pt",
      "models/upscale_models/4x-UltraSharp.pth",
    ],
  });
  const local = checkLocalDir(buildManifest(ui), root);
  assert.equal(local.ready, true);
  assert.equal(local.summary.packsInstalled, 2);
  assert.equal(local.summary.modelsFound, 4);
});

test("check-local: missing pack, wrong-folder model, disabled pack", () => {
  const root = fakeComfy({
    packs: ["ComfyUI-Impact-Pack.disabled"],
    models: [
      "models/loras/dreamshaperXL_v21TurboDPMSDE.safetensors",
      "models/loras/detail-tweaker-xl.safetensors",
    ],
  });
  const local = checkLocal(buildManifest(ui), scanLocal(root));
  assert.equal(local.ready, false);
  const impact = local.packs.find((p) => p.name === "ComfyUI-Impact-Pack");
  assert.equal(impact.installed, false);
  assert.equal(impact.disabled, true);
  assert.equal(local.packs.find((p) => p.name === "ComfyUI-Impact-Subpack").installed, false);
  const ckpt = local.models.find((m) => m.file.startsWith("dreamshaper"));
  assert.equal(ckpt.status, "elsewhere");
  assert.equal(local.summary.modelsMissing, 2);
});

test("check-local: rejects a folder that is not ComfyUI", () => {
  const root = mkdtempSync(join(tmpdir(), "cc-notcomfy-"));
  assert.throws(() => checkLocalDir(buildManifest(ui), root), /does not look like a ComfyUI folder/);
  assert.throws(() => checkLocalDir(buildManifest(ui), join(root, "nope")), /not a directory/);
});

test("CLI --check-local exit codes and zh/json output", () => {
  const ready = fakeComfy({
    packs: ["ComfyUI-Impact-Pack", "ComfyUI-Impact-Subpack"],
    models: [
      "models/checkpoints/dreamshaperXL_v21TurboDPMSDE.safetensors",
      "models/loras/detail-tweaker-xl.safetensors",
      "models/ultralytics/bbox/face_yolov8m.pt",
      "models/upscale_models/4x-UltraSharp.pth",
    ],
  });
  const ok = spawnSync("node", [bin, ex("ui-workflow.json"), "--check-local", ready, "--lang", "zh"], { encoding: "utf8" });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /可以打开|可以直接打开/);
  assert.match(ok.stdout, /✓ ComfyUI-Impact-Pack/);
  const empty = fakeComfy();
  const miss = spawnSync("node", [bin, ex("ui-workflow.json"), "--check-local", empty], { encoding: "utf8" });
  assert.equal(miss.status, 1);
  assert.match(miss.stdout, /MISSING/);
  const js = spawnSync("node", [bin, ex("ui-workflow.json"), "--check-local", ready, "--json"], { encoding: "utf8" });
  assert.equal(JSON.parse(js.stdout).localCheck.ready, true);
  assert.equal(spawnSync("node", [bin, ex("ui-workflow.json"), "--check-local", "/nonexistent-dir"]).status, 2);
});
