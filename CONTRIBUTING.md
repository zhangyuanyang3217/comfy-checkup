# Contributing

The registry is the product. Most contributions are registry additions.

## Add a node pack or node type

1. Verify the exact node type name(s) against the pack's own repo source
   (where it registers `NODE_CLASS_MAPPINGS`) or ComfyUI-Manager's
   `extension-node-map.json`. **We only merge verified mappings** — a wrong
   attribution is worse than an honest "unknown".
2. Edit [`src/registry.json`](src/registry.json):
   - Existing pack: add exact names to its `nodes` array.
   - New pack: add `{ "name", "nodes", "repo", "dirs" }`, where `dirs` are
     the folder names the pack uses under `custom_nodes/` (for
     `--check-local` matching).
   - A `patterns` entry (`prefix` / `suffix` / `contains`) is only for packs
     that stamp a namespace on every node, e.g. `(rgthree)`, `|pysssss`.
3. Run the checks:

   ```bash
   npm test
   node scripts/validate-registry.mjs
   ```

   The validator rejects duplicate node claims across packs, malformed
   repo URLs, missing `dirs`, and model-folder typos.

## False positives are bugs

If a node is attributed to the wrong pack, or a model lands in the wrong
folder, open an issue with a minimal workflow snippet that reproduces it.

## Development

```bash
npm test
node bin/comfy-checkup.js examples/ui-workflow.json --lang zh
node bin/comfy-checkup.js examples/ui-workflow.json --check-local ~/ComfyUI
node scripts/make-example-png.mjs   # regenerate the example PNG
```

Zero runtime dependencies, Node.js 18+. Please keep it that way: pure
local, read-only, no network, no installs, never modify user files.
