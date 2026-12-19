/** Validate registry.json structure. Returns a list of error strings (empty = valid). */
export function validateRegistry(reg) {
  const errors = [];
  if (!Array.isArray(reg.packs) || !reg.packs.length) errors.push("packs must be a non-empty array");
  const packNames = new Set();
  const nodeOwner = new Map();
  const dirOwner = new Map();
  for (const pack of reg.packs ?? []) {
    if (!pack.name || typeof pack.name !== "string") { errors.push(`pack missing name: ${JSON.stringify(pack).slice(0, 80)}`); continue; }
    if (packNames.has(pack.name)) errors.push(`duplicate pack name: ${pack.name}`);
    packNames.add(pack.name);
    if (!/^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(pack.repo ?? "")) errors.push(`${pack.name}: repo must be a GitHub repo URL, got ${pack.repo}`);
    if (!Array.isArray(pack.nodes)) errors.push(`${pack.name}: nodes must be an array`);
    for (const n of pack.nodes ?? []) {
      if (typeof n !== "string" || !n.trim()) errors.push(`${pack.name}: empty node name`);
      else if (nodeOwner.has(n)) errors.push(`node "${n}" claimed by both ${nodeOwner.get(n)} and ${pack.name}`);
      else nodeOwner.set(n, pack.name);
    }
    for (const p of pack.patterns ?? []) {
      const keys = ["prefix", "suffix", "contains"].filter((k) => p[k]);
      if (keys.length !== 1) errors.push(`${pack.name}: pattern must have exactly one of prefix/suffix/contains: ${JSON.stringify(p)}`);
    }
    if (!pack.builtin) {
      if (!Array.isArray(pack.dirs) || !pack.dirs.length) errors.push(`${pack.name}: dirs (custom_nodes folder names) required for --check-local`);
      for (const d of pack.dirs ?? []) {
        const key = d.toLowerCase().replace(/[^a-z0-9]+/g, "");
        if (dirOwner.has(key) && dirOwner.get(key) !== pack.name) errors.push(`dir "${d}" claimed by both ${dirOwner.get(key)} and ${pack.name}`);
        dirOwner.set(key, pack.name);
      }
    }
  }
  for (const [kind, folder] of Object.entries(reg.modelFolders ?? {})) {
    if (!folder.startsWith("models/")) errors.push(`modelFolders.${kind} must start with models/, got ${folder}`);
  }
  for (const [loader, kind] of Object.entries(reg.loaderKinds ?? {})) {
    if (!(kind in (reg.modelFolders ?? {}))) errors.push(`loaderKinds.${loader} -> unknown kind ${kind}`);
  }
  for (const [input, kind] of Object.entries(reg.inputKinds ?? {})) {
    if (!(kind in (reg.modelFolders ?? {}))) errors.push(`inputKinds.${input} -> unknown kind ${kind}`);
  }
  return errors;
}
