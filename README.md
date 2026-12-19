# 📋 comfy-checkup

[![npm](https://img.shields.io/npm/v/comfy-checkup)](https://www.npmjs.com/package/comfy-checkup)
[![test](https://github.com/zhangyuanyang3217/comfy-checkup/actions/workflows/test.yml/badge.svg)](https://github.com/zhangyuanyang3217/comfy-checkup/actions/workflows/test.yml)
[![license](https://img.shields.io/npm/l/comfy-checkup)](LICENSE)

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
npx comfy-checkup my-workflow.json --check-local ~/ComfyUI   # pre-flight vs your install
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

## Pre-flight before opening: `--check-local`

Received a workflow and want to know if *your* ComfyUI can open it, before
the red nodes tell you? Point comfy-checkup at your install:

```bash
npx comfy-checkup downloaded-workflow.json --check-local ~/ComfyUI
```

It scans your `custom_nodes/` folder names and `models/` subfolders
(read-only) and marks every required pack and model ✓ installed/found or
✗ missing — including packs that are installed but `.disabled`, and model
files sitting in the wrong folder where ComfyUI won't see them. Exit code
is `1` when something is missing, so scripts can gate on it; `--json`
includes the full result as `localCheck`.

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
([`src/registry.json`](src/registry.json)): 46 packs and 1,968 exact node
types — ComfyUI core plus Impact Pack, KJNodes, AnimateDiff-Evolved,
WanVideoWrapper, LayerStyle, Easy-Use, IPAdapter Plus, controlnet_aux,
rgthree, VideoHelperSuite, GGUF, ReActor, Florence2 and more, including
namespace patterns like `(rgthree)`, `|pysssss`, `VHS_`, `…Preprocessor`.
Exact names are verified against ComfyUI-Manager's extension-node-map.
Anything not in the registry is reported as **unknown** — never guessed —
so you can check it before sharing.

## Exit codes

`0` every node type identified (and, with `--check-local`, ready to open)
· `1` unknown node types found (`--allow-unknown` to override) or missing
local packs/models · `2` could not run (bad file, no embedded workflow,
not a ComfyUI folder, …). Handy in CI for workflow repos.

## How is this different from ComfyUI-Manager / comfy-pack?

- **ComfyUI-Manager** runs inside ComfyUI and installs missing nodes for
  the person who *received* the workflow. comfy-checkup runs anywhere
  (no ComfyUI, no GPU) and produces the list *before* sharing, including
  model files and their target folders, which Manager doesn't list.
- **comfy-pack** captures a whole environment (Python versions, node
  revisions, model hashes) into an artifact. comfy-checkup is the
  lightweight human-readable manifest you paste into a post.

## Contributing

The registry is the product — see [CONTRIBUTING.md](CONTRIBUTING.md).
Short version: verify exact node names against the pack's repo, edit
[`src/registry.json`](src/registry.json), then `npm test` and
`node scripts/validate-registry.mjs`. False positives are bugs — please
include a minimal workflow snippet.

Development:

```bash
npm test
node bin/comfy-checkup.js examples/api-workflow.json --md
node scripts/make-example-png.mjs   # regenerate the example PNG
```

## License

MIT
