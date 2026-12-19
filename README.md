# 📋 comfy-checkup

**Before you share a ComfyUI workflow, generate its dependency manifest.**
One command reads your workflow JSON — or the PNG you exported — and lists
exactly what someone else needs to open it without a wall of red nodes:
which custom node packs to install, which model files to download, and
which `models/` subfolder each file belongs in.

[中文说明](README.zh-CN.md)

- **For sharers, not fixers.** ComfyUI-Manager helps the *receiver* install
  missing nodes after the workflow already failed to load. comfy-checkup
  helps the *sharer* attach a complete manifest up front — paste the
  `--md` output into your Civitai / forum post.
- **Pure local, read-only.** No network, no downloads, no installs, never
  modifies your files. Zero runtime dependencies.
- **Bilingual.** English and Chinese reports (`--lang zh`), auto-detected.

## Quick start

```bash
npx comfy-checkup my-workflow.json
npx comfy-checkup my-workflow.json --md      # Markdown, ready to paste into a post
npx comfy-checkup exported-image.png         # reads the workflow embedded in the PNG
npx comfy-checkup my-workflow.json --lang zh
npx comfy-checkup my-workflow.json --json    # machine-readable
```

Requires Node.js 18+.

## What it looks like

```text
📋 comfy-checkup — workflow dependency manifest
Checking examples/ui-workflow.json (ui format)

🧩 Custom node packs to install:
   - ComfyUI-Impact-Pack — https://github.com/ltdrdata/ComfyUI-Impact-Pack
     (FaceDetailer)
   - ComfyUI-Impact-Subpack — https://github.com/ltdrdata/ComfyUI-Impact-Subpack
     (UltralyticsDetectorProvider)

💾 Model files to download:
   - dreamshaperXL_v21TurboDPMSDE.safetensors  →  models/checkpoints/
   - detail-tweaker-xl.safetensors  →  models/loras/
   - bbox/face_yolov8m.pt  →  models/ultralytics/
   - 4x-UltraSharp.pth  →  models/upscale_models/

Built-in core node types: 7 (no install needed)
9 node type(s) · 2 custom pack(s) · 4 model file(s) · 0 unknown
```

Try the bundled examples: `examples/ui-workflow.json`,
`examples/api-workflow.json`, `examples/shared-workflow.png`.

## Supported input

| Input | Notes |
|---|---|
| UI workflow JSON | `nodes` + `widgets_values`, including subgraph definitions |
| API workflow JSON | `class_type` + `inputs` map |
| PNG with embedded workflow | `workflow` / `prompt` text chunks (tEXt, zTXt, iTXt), as written by ComfyUI's SaveImage. Platforms that strip metadata will break this — use the JSON instead. |

Models are classified by loader node / input name first, then by filename
hints (`ip-adapter…`, `control_v11p…`, `4x-…`): checkpoint, LoRA, VAE,
ControlNet, upscale, diffusion model (UNET), text encoder, CLIP Vision,
IPAdapter, SAM, Ultralytics, and more — each mapped to its `models/`
subfolder.

Node types are matched against a built-in registry
([`src/registry.json`](src/registry.json)): ComfyUI core plus well-known
packs (Impact Pack, KJNodes, WAS Node Suite, IPAdapter Plus,
controlnet_aux, rgthree, VideoHelperSuite, Efficiency Nodes, GGUF,
ReActor, Florence2, UltimateSDUpscale, …), including namespace patterns
like `(rgthree)`, `|pysssss`, `VHS_`, `…Preprocessor`. Anything not in the
registry is reported as **unknown** — never guessed — so you can check it
before sharing.

## Exit codes

`0` every node type identified · `1` unknown node types found
(`--allow-unknown` to override) · `2` could not run (bad file, no embedded
workflow, …). Handy in CI for workflow repos.

## How is this different from ComfyUI-Manager / comfy-pack?

- **ComfyUI-Manager** runs inside ComfyUI and installs missing nodes for
  the person who *received* the workflow. comfy-checkup runs anywhere
  (no ComfyUI, no GPU) and produces the list *before* sharing, including
  model files and their target folders, which Manager doesn't list.
- **comfy-pack** captures a whole environment (Python versions, node
  revisions, model hashes) into an artifact. comfy-checkup is the
  lightweight human-readable manifest you paste into a post.

## Contributing

The registry is the product. To add a pack or node type, edit
[`src/registry.json`](src/registry.json): add exact node type names under
the pack that registers them (verify against the pack's repo), or a
`prefix` / `suffix` / `contains` pattern if the pack stamps a namespace on
every node. False positives are bugs — please include a minimal workflow
snippet.

Development:

```bash
npm test
node bin/comfy-checkup.js examples/api-workflow.json --md
node scripts/make-example-png.mjs   # regenerate the example PNG
```

## License

MIT
