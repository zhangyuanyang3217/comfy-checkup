import { inflateSync } from "node:zlib";

const MODEL_EXT = /\.(safetensors|ckpt|pt|pth|bin|onnx|gguf|sft)$/i;

/** Collect {type, values:[{key,value}]} from UI or API workflow JSON. */
export function parseWorkflow(data) {
  if (!data || typeof data !== "object") throw new Error("workflow is not a JSON object");
  if (Array.isArray(data.nodes)) return { format: "ui", nodes: collectUi(data) };
  const entries = Object.entries(data).filter(
    ([, v]) => v && typeof v === "object" && typeof v.class_type === "string"
  );
  if (entries.length) {
    return {
      format: "api",
      nodes: entries.map(([, v]) => ({
        type: v.class_type,
        values: Object.entries(v.inputs ?? {})
          .filter(([, val]) => typeof val === "string")
          .map(([key, value]) => ({ key, value })),
      })),
    };
  }
  throw new Error("unrecognized workflow: expected UI format (nodes array) or API format (class_type map)");
}

function collectUi(data) {
  const out = [];
  const walk = (nodes) => {
    for (const n of nodes ?? []) {
      if (!n || typeof n.type !== "string") continue;
      const values = [];
      const wv = n.widgets_values;
      if (Array.isArray(wv)) wv.forEach((value, i) => typeof value === "string" && values.push({ key: `widget_${i}`, value }));
      else if (wv && typeof wv === "object")
        for (const [key, value] of Object.entries(wv)) if (typeof value === "string") values.push({ key, value });
      // rgthree Power Lora Loader stores loras in properties
      const stack = (v, key) => {
        if (typeof v === "string") values.push({ key, value: v });
        else if (Array.isArray(v)) v.forEach((x) => stack(x, key));
        else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) stack(x, k);
      };
      if (n.properties) stack(n.properties, "properties");
      out.push({ type: n.type, values });
    }
  };
  walk(data.nodes);
  for (const sub of data.definitions?.subgraphs ?? []) walk(sub.nodes);
  return out;
}

export function isModelFile(value) {
  return typeof value === "string" && MODEL_EXT.test(value.trim()) && !/\s{2,}/.test(value);
}

function kindFromFilename(file) {
  const f = file.toLowerCase();
  if (/ip[-_]?adapter/.test(f)) return "ipadapter";
  if (/clip[-_]?vit|vit[-_][hlg]-/.test(f)) return "clip_vision";
  if (/controlnet|control_v\d|control[-_](canny|depth|openpose|scribble|tile|lineart|softedge)/.test(f)) return "controlnet";
  if (/lora/.test(f)) return "lora";
  if (/(^|[-_/])vae([-_.]|$)|ae\.safetensors/.test(f)) return "vae";
  if (/upscale|realesrgan|esrgan|4x[-_]|2x[-_]|swinir|hat[-_]/.test(f)) return "upscale";
  if (/yolo/.test(f)) return "ultralytics";
  if (/sam[-_]|mobile_sam|sam_vit/.test(f)) return "sam";
  if (/animatediff|mm_sd|motion[-_]module/.test(f)) return "animatediff";
  if (/t5xxl|clip_[lg]\b|text_encoder/.test(f)) return "text_encoder";
  return "unknown";
}

/** Extract model files with kind + target folder, deduped. */
export function extractModels(nodes, registry) {
  const byKey = new Map();
  for (const node of nodes) {
    for (const { key, value } of node.values) {
      const file = value.trim();
      if (!isModelFile(file) || file === "None") continue;
      let kind = registry.inputKinds?.[key];
      if (!kind || kind === "unknown") kind = registry.loaderKinds?.[node.type];
      if (!kind || kind === "unknown") kind = kindFromFilename(file);
      const folder = registry.modelFolders[kind] ?? registry.modelFolders.unknown;
      const id = `${folder}::${file}`;
      if (!byKey.has(id)) byKey.set(id, { file, kind, folder, usedBy: [] });
      const m = byKey.get(id);
      if (!m.usedBy.includes(node.type)) m.usedBy.push(node.type);
    }
  }
  return [...byKey.values()].sort((a, b) => a.folder.localeCompare(b.folder) || a.file.localeCompare(b.file));
}

// ---- PNG metadata ----
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Read tEXt/zTXt/iTXt text chunks -> {keyword: text}. */
export function readPngText(buf) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(sig)) throw new Error("not a PNG file");
  const out = {};
  let off = 8;
  while (off + 12 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (data.length < len) break;
    try {
      if (type === "tEXt") {
        const z = data.indexOf(0);
        if (z > 0) out[data.toString("latin1", 0, z)] = data.toString("latin1", z + 1);
      } else if (type === "zTXt") {
        const z = data.indexOf(0);
        if (z > 0) out[data.toString("latin1", 0, z)] = inflateSync(data.subarray(z + 2)).toString("utf8");
      } else if (type === "iTXt") {
        const z = data.indexOf(0);
        if (z > 0) {
          const keyword = data.toString("latin1", 0, z);
          const compressed = data[z + 1] === 1;
          let p = z + 3;
          p = data.indexOf(0, p) + 1; // language tag
          p = data.indexOf(0, p) + 1; // translated keyword
          const raw = data.subarray(p);
          out[keyword] = (compressed ? inflateSync(raw) : raw).toString("utf8");
        }
      }
    } catch { /* skip unreadable chunk */ }
    if (type === "IEND") break;
    off += 12 + len;
  }
  return out;
}

/** Extract embedded workflow (UI) or prompt (API) JSON from PNG text chunks. */
export function workflowFromPng(buf) {
  const text = readPngText(buf);
  for (const key of ["workflow", "prompt"]) {
    if (text[key]) {
      try { return { data: JSON.parse(text[key]), chunk: key }; }
      catch { throw new Error(`PNG "${key}" chunk is not valid JSON`); }
    }
  }
  throw new Error("no embedded workflow/prompt found in PNG metadata (it may have been stripped, e.g. by a social platform)");
}
