#!/usr/bin/env node
// Generate examples/shared-workflow.png: a 1x1 PNG with the example UI
// workflow embedded as a tEXt "workflow" chunk, like ComfyUI's SaveImage.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { pngChunk } from "../src/parse.js";

const workflow = readFileSync(new URL("../examples/ui-workflow.json", import.meta.url), "utf8");
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const idat = deflateSync(Buffer.from([0, 255, 128, 0])); // filter byte + one orange pixel
const text = Buffer.concat([Buffer.from("workflow\0", "latin1"), Buffer.from(workflow, "latin1")]);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  pngChunk("IHDR", ihdr),
  pngChunk("tEXt", text),
  pngChunk("IDAT", idat),
  pngChunk("IEND", Buffer.alloc(0)),
]);
const out = new URL("../examples/shared-workflow.png", import.meta.url);
writeFileSync(out, png);
console.log(`wrote ${out.pathname} (${png.length} bytes)`);
