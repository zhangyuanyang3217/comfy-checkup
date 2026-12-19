# 📋 comfy-checkup

**分享 ComfyUI 工作流之前，先生成一份依赖清单。**
一条命令读取你的工作流 JSON（或导出的 PNG），列清别人打开它所需的全部东西：
要装哪些自定义节点包、下载哪些模型文件、每个文件放进哪个 `models/` 子文件夹——
不再让对方打开就是半屏红节点。

[English](README.md)

- **给分享者，不是给修复者。** ComfyUI-Manager 是帮*接收者*在工作流已经报错后
  装缺失节点；comfy-checkup 帮*分享者*提前附上完整清单，`--md` 输出直接贴到
  Civitai / 论坛帖子里。
- **纯本地、只读。** 不联网、不下载、不安装、不改你的文件。零运行时依赖。
- **中英双语。** `--lang zh` 中文报告，默认按系统语言自动检测。

## 快速开始

```bash
npx comfy-checkup my-workflow.json
npx comfy-checkup my-workflow.json --md      # Markdown 清单，贴帖子用
npx comfy-checkup exported-image.png         # 读取 PNG 内嵌的工作流
npx comfy-checkup my-workflow.json --lang zh
npx comfy-checkup my-workflow.json --json    # 机器可读 JSON
```

需要 Node.js 18+。

## 输出示例

```text
📋 comfy-checkup — 工作流依赖清单
检查 examples/ui-workflow.json（ui 格式）

🧩 需要安装的自定义节点包:
   - ComfyUI-Impact-Pack — https://github.com/ltdrdata/ComfyUI-Impact-Pack
     (FaceDetailer)
   - ComfyUI-Impact-Subpack — https://github.com/ltdrdata/ComfyUI-Impact-Subpack
     (UltralyticsDetectorProvider)

💾 需要下载的模型文件:
   - dreamshaperXL_v21TurboDPMSDE.safetensors  →  models/checkpoints/
   - detail-tweaker-xl.safetensors  →  models/loras/
   - bbox/face_yolov8m.pt  →  models/ultralytics/
   - 4x-UltraSharp.pth  →  models/upscale_models/

内置核心节点类型：7 个（无需安装）
9 种节点 · 2 个自定义节点包 · 4 个模型文件 · 0 个未知节点
```

自带示例：`examples/ui-workflow.json`、`examples/api-workflow.json`、
`examples/shared-workflow.png`。

## 支持的输入

| 输入 | 说明 |
|---|---|
| UI 工作流 JSON | `nodes` + `widgets_values`，含子图定义 |
| API 工作流 JSON | `class_type` + `inputs` |
| 带内嵌工作流的 PNG | `workflow` / `prompt` 文本块（tEXt、zTXt、iTXt），即 ComfyUI SaveImage 写入的元数据。被平台剥离元数据的图片读不出来，请改用 JSON。 |

模型分类先看加载节点 / 输入名，再看文件名特征（`ip-adapter…`、`control_v11p…`、
`4x-…`）：checkpoint、LoRA、VAE、ControlNet、放大模型、扩散模型（UNET）、
文本编码器、CLIP Vision、IPAdapter、SAM、Ultralytics 等，各自映射到对应的
`models/` 子文件夹。

节点类型与内置注册表（[`src/registry.json`](src/registry.json)）匹配：
ComfyUI 核心节点 + 知名节点包（Impact Pack、KJNodes、WAS Node Suite、
IPAdapter Plus、controlnet_aux、rgthree、VideoHelperSuite、Efficiency Nodes、
GGUF、ReActor、Florence2、UltimateSDUpscale 等），含 `(rgthree)`、`|pysssss`、
`VHS_`、`…Preprocessor` 等命名空间规则。注册表里没有的节点会标为**未知**，
绝不猜测，方便你分享前核对。

## 退出码

`0` 全部节点已识别 · `1` 存在未知节点（`--allow-unknown` 可忽略）·
`2` 无法运行（文件损坏、PNG 无内嵌工作流等）。适合放进工作流仓库的 CI。

## 和 ComfyUI-Manager / comfy-pack 有什么区别？

- **ComfyUI-Manager** 在 ComfyUI 内部帮*接收者*装缺失节点；comfy-checkup
  在任何地方都能跑（不用装 ComfyUI、不用 GPU），分享前就生成清单，还包含
  Manager 不列的模型文件及目标文件夹。
- **comfy-pack** 把整个环境（Python 版本、节点版本、模型哈希）打包成制品；
  comfy-checkup 是贴到帖子里的人话清单，轻量得多。

## 参与贡献

注册表就是产品本身。补充节点包/节点类型请改
[`src/registry.json`](src/registry.json)：把确切的节点类型名加到注册它的
节点包下（请对照该包仓库核实），或在节点包给所有节点打命名空间时加
`prefix` / `suffix` / `contains` 规则。误报是 bug，请附最小工作流片段。

开发：

```bash
npm test
node bin/comfy-checkup.js examples/api-workflow.json --md
node scripts/make-example-png.mjs   # 重新生成示例 PNG
```

## 许可证

MIT
