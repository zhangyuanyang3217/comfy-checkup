#!/usr/bin/env node
// Validate src/registry.json: no duplicate node claims, sane pack/dir/model-folder entries.
import { readFileSync } from "node:fs";
import { validateRegistry } from "../src/registry-validate.js";

const reg = JSON.parse(readFileSync(new URL("../src/registry.json", import.meta.url), "utf8"));
const errors = validateRegistry(reg);
const nodes = reg.packs.reduce((s, p) => s + p.nodes.length, 0);
if (errors.length) {
  console.error(`registry.json: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`registry.json OK: ${reg.packs.length} packs, ${nodes} exact node types`);
