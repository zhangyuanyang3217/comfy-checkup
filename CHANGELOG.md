# Changelog

## 0.2.0

- **`--check-local <ComfyUI dir>`**: pre-flight a workflow against your own
  install before opening it. Scans `custom_nodes/` folder names and
  `models/` subfolders, then reports each required pack/model as installed
  ✓, missing ✗, disabled (`.disabled`), or in the wrong folder — bilingual,
  included in `--json` as `localCheck`, exit 1 when not ready.
- **Registry expanded**: 19 → 46 packs, 204 → 1,968 exact node types.
  Exact names verified against ComfyUI-Manager's `extension-node-map`
  (2026-12-19); new packs include AnimateDiff-Evolved, Advanced-ControlNet,
  InstantID, IC-Light, LayerStyle, RMBG, SUPIR, WanVideoWrapper,
  HunyuanVideoWrapper, LTXVideo, CogVideoXWrapper, Easy-Use and more.
  Existing packs (Impact, KJNodes, IPAdapter Plus, controlnet_aux, …) now
  carry their full exact node lists, so pattern rules fire less often.
- Registry entries gained `dirs` (custom_nodes folder names) for local
  matching, plus `scripts/validate-registry.mjs` to catch duplicate node
  claims and malformed entries.
- Repo: CI workflow, issue templates (including registry additions),
  CONTRIBUTING.md, README badges.

## 0.1.0

- Initial release: dependency manifest from workflow JSON (UI + API
  formats) or PNG-embedded workflow; node packs, model files and target
  folders; `--md` / `--json` / `--lang zh|en`; unknown nodes reported,
  never guessed.
