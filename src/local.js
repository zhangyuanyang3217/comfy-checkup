import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { registry } from "./manifest.js";

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Scan a local ComfyUI install: custom_nodes folder names + model files. Read-only. */
export function scanLocal(root) {
  const customDir = join(root, "custom_nodes");
  const modelsDir = join(root, "models");
  if (!existsSync(customDir) && !existsSync(modelsDir)) {
    throw new Error(
      `${root} does not look like a ComfyUI folder (no custom_nodes/ or models/ inside). ` +
      `Point --check-local at your ComfyUI directory.`
    );
  }
  const customNodes = [];
  if (existsSync(customDir)) {
    for (const e of readdirSync(customDir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith(".") || e.name === "__pycache__") continue;
      const disabled = /\.disabled$/i.test(e.name);
      customNodes.push({ dir: e.name, disabled });
    }
  }
  // models: folder (models/<sub>) -> set of relative paths + basenames, lowercased
  const modelFiles = [];
  if (existsSync(modelsDir)) {
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.isFile()) {
          const rel = relative(root, p).split(sep).join("/");
          modelFiles.push({ path: rel, base: e.name.toLowerCase(), folder: rel.split("/").slice(0, 2).join("/") });
        }
      }
    };
    walk(modelsDir);
  }
  return { root, customNodes, modelFiles };
}

/** Compare a manifest against a scanned local install. */
export function checkLocal(manifest, local, reg = registry) {
  const installedDirs = local.customNodes.filter((d) => !d.disabled);
  const packs = manifest.packs.map((p) => {
    const regPack = reg.packs.find((r) => r.name === p.name);
    const aliases = new Set([p.name, p.repo?.split("/").pop(), ...(regPack?.dirs ?? [])].filter(Boolean).map(norm));
    const hit = installedDirs.find((d) => aliases.has(norm(d.dir)));
    const disabledHit = !hit && local.customNodes.find((d) => d.disabled && aliases.has(norm(d.dir.replace(/\.disabled$/i, ""))));
    return {
      name: p.name, repo: p.repo, nodes: p.nodes,
      installed: !!hit, matchedDir: hit?.dir ?? null,
      disabled: !!disabledHit,
    };
  });

  const models = manifest.models.map((m) => {
    const base = m.file.split("/").pop().toLowerCase();
    const rel = m.file.toLowerCase();
    const expectedFolder = m.folder.replace(/\/$/, "");
    const inPlace = local.modelFiles.find(
      (f) => f.folder === expectedFolder && (f.base === base || f.path.toLowerCase() === `${expectedFolder}/${rel}`)
    );
    const elsewhere = !inPlace && local.modelFiles.find((f) => f.base === base);
    return {
      file: m.file, folder: m.folder, kind: m.kind,
      status: inPlace ? "found" : elsewhere ? "elsewhere" : "missing",
      foundIn: inPlace ? inPlace.path : elsewhere ? elsewhere.path : null,
    };
  });

  const summary = {
    packsTotal: packs.length,
    packsInstalled: packs.filter((p) => p.installed).length,
    packsMissing: packs.filter((p) => !p.installed).length,
    modelsTotal: models.length,
    modelsFound: models.filter((m) => m.status === "found").length,
    modelsElsewhere: models.filter((m) => m.status === "elsewhere").length,
    modelsMissing: models.filter((m) => m.status === "missing").length,
    unknownNodeTypes: manifest.unknownNodes.length,
  };
  return {
    root: local.root,
    ready: summary.packsMissing === 0 && summary.modelsMissing === 0 && summary.modelsElsewhere === 0,
    packs, models,
    unknownNodes: manifest.unknownNodes,
    summary,
  };
}

export function checkLocalDir(manifest, root, reg = registry) {
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`--check-local: ${root} is not a directory`);
  }
  return checkLocal(manifest, scanLocal(root), reg);
}
