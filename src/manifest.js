import { readFileSync } from "node:fs";
import { parseWorkflow, extractModels, workflowFromPng } from "./parse.js";

export const registry = JSON.parse(readFileSync(new URL("./registry.json", import.meta.url), "utf8"));

export function packFor(type, reg = registry) {
  for (const pack of reg.packs) if (pack.nodes.includes(type)) return pack;
  for (const pack of reg.packs)
    for (const p of pack.patterns ?? []) {
      if (p.prefix && type.startsWith(p.prefix)) return pack;
      if (p.suffix && type.endsWith(p.suffix)) return pack;
      if (p.contains && type.includes(p.contains)) return pack;
    }
  return null;
}

/** Build the dependency manifest from parsed workflow data. */
export function buildManifest(data, reg = registry) {
  const { format, nodes } = parseWorkflow(data);
  const counts = new Map();
  for (const n of nodes) counts.set(n.type, (counts.get(n.type) ?? 0) + 1);

  const nodeTypes = [...counts.entries()]
    .map(([type, count]) => {
      const pack = packFor(type, reg);
      return { type, count, pack: pack?.name ?? null, repo: pack?.repo ?? null, builtin: !!pack?.builtin };
    })
    .sort((a, b) => a.type.localeCompare(b.type));

  const packsMap = new Map();
  for (const nt of nodeTypes) {
    if (!nt.pack || nt.builtin) continue;
    if (!packsMap.has(nt.pack)) packsMap.set(nt.pack, { name: nt.pack, repo: nt.repo, nodes: [] });
    packsMap.get(nt.pack).nodes.push(nt.type);
  }

  const unknownNodes = nodeTypes.filter((n) => !n.pack).map((n) => n.type);
  const models = extractModels(nodes, reg);
  return {
    format,
    nodeCount: nodes.length,
    nodeTypes,
    packs: [...packsMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    builtinNodeTypes: nodeTypes.filter((n) => n.builtin).map((n) => n.type),
    unknownNodes,
    models,
    summary: {
      nodeTypes: nodeTypes.length,
      customPacks: packsMap.size,
      unknownNodeTypes: unknownNodes.length,
      modelFiles: models.length,
    },
  };
}

/** Build manifest from a file buffer (JSON workflow or PNG with embedded workflow). */
export function manifestFromBuffer(buf, filename = "") {
  const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50;
  if (isPng || /\.png$/i.test(filename)) {
    const { data, chunk } = workflowFromPng(buf);
    return { ...buildManifest(data), source: `png:${chunk}` };
  }
  let data;
  try { data = JSON.parse(buf.toString("utf8")); }
  catch (e) { throw new Error(`not valid JSON: ${e.message}`); }
  return { ...buildManifest(data), source: "json" };
}
