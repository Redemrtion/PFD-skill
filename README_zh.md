<div align="center">

# PFD-skill

**用于整理 Aspen HYSYS 流程图和绘制可编辑工艺流程图（PFD）的 AI Agent Skill**

[English](./README.md) | 简体中文

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-green.svg?style=flat-square)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.9-blue.svg?style=flat-square)](https://www.python.org/)
[![GitHub Stars](https://img.shields.io/github/stars/Redemrtion/PFD-skill?style=flat-square)](https://github.com/Redemrtion/PFD-skill/stargazers)

[快速开始](#快速开始) · [效果示例](#效果示例) · [内置图标库](#内置设备图标一览) · [工作流程](#工作流程) · [常见问题](#常见问题)

</div>

> [!NOTE]
> 这是一个**自用整理**的 Agent Skill，**主要适用于低温领域的工艺流程图**（如天然气液化 LNG、氦/氢/氮液化、低温制冷循环等多股流冷箱与透平压缩/膨胀流程），同时也兼容常见的常规化工单元与动态 PID 控制回路。

<div align="center">
  <img src="docs/assets/showcase_hero.png" alt="PFD-skill 整理与绘制前后效果总览" width="100%" />
</div>

---

## 它能做什么

画工艺流程图（Process Flow Diagram, PFD）和整理仿真软件里的流程图通常很耗时间：线容易绕弯交叉、设备高矮不齐、流股标签互相遮挡，导出图片后想放进论文或汇报里修改文字和图标也很麻烦。

**PFD-skill** 把整理好的排版规范、示例模板和自动化脚本打包成一个 Skill，帮 AI 助手完成两件事：

1. **整理 Aspen HYSYS 流程图（`.hsc`）**：在安全副本上调整真实 `.hsc` 文件中的设备对齐、多股流换热器流道顺序、流股命名和排线，不改变模拟计算结果（热力学核对误差 `0.0000`），并输出 1:1 比例的原生图与整理后的 `.hsc` 文件。
2. **绘制可编辑矢量流程图（`SVG / PNG / .pptx / .vsdx`）**：根据你的文字描述、草图或杂乱旧图，绘制布局紧凑、排线横平竖直的矢量流程图；预览确认无误后，可直接导出到 **PowerPoint (`.pptx`)** 和 **Visio (`.vsdx`)** 中继续单独编辑每个设备、箭头和文字。

---

## 快速开始

### 1. 安装 Skill

本仓库根目录即为标准 Agent Skill 结构（`SKILL.md` 位于根目录），按你使用的 AI 助手克隆到对应的 Skills 目录即可：

| AI 助手 | 克隆目标目录（`git clone https://github.com/Redemrtion/PFD-skill.git <目录>`） |
| :--- | :--- |
| **Antigravity** | `~/.gemini/config/skills/process-flowsheet`（Windows：`"${HOME}\.gemini\config\skills\process-flowsheet"`） |
| **Claude Code** | `~/.claude/skills/process-flowsheet` |
| **Cursor** | `~/.cursor/skills/process-flowsheet` |
| **Codex** | `~/.codex/skills/process-flowsheet` |

### 2. 环境依赖

- **Node.js ≥ 18**：用于渲染 SVG / PNG 与处理 HYSYS XML 布局（无额外 npm 依赖）。
- **Python ≥ 3.9 + `lxml`** *（仅导出 `.pptx` / `.vsdx` 时需要）*：
  ```bash
  pip install -r requirements.txt
  ```
- **Aspen HYSYS（Windows）** *（仅整理 `.hsc` 文件时需要）*。

### 3. 直接向 AI 助手提需求

安装完成后，在对话中直接用自然语言说明需求即可：
- `帮我把 D:\work\he_cycle.hsc 里的流程图整理一下，按循环重命名流股、拉直冷箱连线，不要改动原文件。`
- `根据下面这段工艺说明画一张流程图，先出预览图给我看，确认没问题再导出 PPT 和 Visio。`
- `把我上传的这张旧流程图重新画一遍，去掉冗余文字，排线理顺，风格简洁一点。`

---

## 效果示例

### 示例 1｜真实低温 Aspen HYSYS `.hsc` 流程图：整理前后对比

> **输入**：一个已收敛的 4 K 低温氦制冷机 `.hsc` 工程文件。整理前流股为 `1–37` 跳号，多台多股流冷箱高矮错位、部分换热流道交叉、左下角有孤立流股 `11` 且画布夹杂浮表。*（整理前对比图仅隐藏了具体物性数据表以保护模型参数，未改动任何原始设备位置与连线。）*
>
> **输入提示词示例**
> “帮我整理这个 `.hsc` 文件里的流程图（不要改原文件）：按预冷循环 P 和主循环 H 重命名流股，隐藏多余物性表和孤立流股，拉直冷箱之间的连线并减少折弯，同时核对关键换热温差和出口温度不能变化。请提供‘拉高冷箱直连’和‘保持原设备尺寸’两个方案。”

| 整理前：原始 Aspen HYSYS 流程图（1:1 原生导出） | 整理后（方案一）：纵向拉高多股流冷箱，全水平直连 |
| :---: | :---: |
| ![整理前：原始 HYSYS 流程图](docs/assets/showcase_hysys_before.png) | ![整理后方案一：拉高冷箱直连](docs/assets/showcase_hysys_resized.png) |

<details>
<summary><strong>点击查看方案二：保持 HYSYS 设备原尺寸（冷返流下移分道避让）</strong></summary>

<br />

![整理后方案二：保持原尺寸分道](docs/assets/showcase_hysys_native.png)

</details>

- 两种方案均在真实 Aspen HYSYS 中重新求解并导出 1:1 比例原生图，不靠手绘仿冒；
- 自动对比整理前后的冷箱最小温差（`MinApproach`）、热负荷（`Duty`）及关键流股 `T / P / VF`，确认四位小数完全一致（误差 `0.0000`）。

---

### 示例 2｜同一套复杂低温流程：两种内置手绘风格对比

> **输入**：基于示例 1 同一套 6 冷箱、8 压缩机、2 膨胀机的 4 K 氦制冷循环，分别按两种内置排版风格绘制，用于论文配图或汇报展示。

| 风格 A：白底分格冷箱 + 简化方块驱动 + 无框流股号 | 风格 B：浅灰穿墙冷箱 + 电机/制动圆标 + 带框流股号 |
| :---: | :---: |
| ![4 K 氦制冷循环风格 A](docs/assets/showcase_he4k_unboxed.png) | ![4 K 氦制冷循环风格 B](docs/assets/showcase_he4k_boxed.png) |

---

### 示例 3｜把杂乱的旧流程图整理重画（前后对比）

> **输入**：一张排线交叉、设备错位、带有大段文字横幅和原始跳号的旧草图（左图）。
>
> **输入提示词示例**
> “把这张氮气液化流程图重新整理画干净：去掉多余的标题横幅和参数说明，按循环重新给流股编号，把冷箱对齐、消除线条交叉，改用白底分格冷箱和无框流股号风格。”

| 整理前：原始杂乱草图 | 整理后：重构绘制的流程图 |
| :---: | :---: |
| ![整理前：原始杂乱草图](docs/assets/showcase_n2_before.png) | ![整理后：重构绘制的流程图](docs/assets/showcase_n2_after.png) |

- 对应示例配置：[`examples/n2_liquefier_d40.json`](./examples/n2_liquefier_d40.json)

---

### 示例 4｜从文字描述生成、自动均衡布局，并导出可编辑 PPT / Visio

> **输入提示词示例**
> “帮我画一张单混合制冷剂（SMR）天然气液化流程图：天然气（NG1）经四通道主冷箱 MSHE-1 液化并经节流阀 V-1 产出 LNG；混合制冷剂经两级压缩（C-1、C-2）、两级冷却（Co-1、Co-2）和气液分离罐 S-1 分成气液两路进冷箱，经 V-2、V-3 节流后在 MIX-1 混合复热返回 C-1。用带边框的流股号和电机图标，预览没问题后导出 PPTX 和 Visio 文件。”

| 生成的矢量预览图（SVG / PNG） | 导出的 `.pptx` 在演示软件中实际打开的效果 |
| :---: | :---: |
| ![SMR LNG 流程图预览](docs/assets/showcase_smr_lng.png) | ![导出的可编辑 PPTX 效果](docs/assets/showcase_pptx_editable.png) |

<details>
<summary><strong>点击查看布局均衡优化对比：消除左下方大块留白（画布缩减 26.3%）</strong></summary>

<br />

绘图脚本内置四象限空洞自动检查：当多级压缩机组单排高挂左上、主冷箱落于右下造成斜对角空洞时，会自动告警并建议折成与冷箱同高度带的紧凑双排布局：

| 优化前：单排压缩高置左上，左下空洞明显（986×516） | 优化后：双排折叠与冷箱同带，四角均衡（864×434） |
| :---: | :---: |
| ![布局优化前](docs/assets/showcase_smr_lng_before.png) | ![布局优化后](docs/assets/showcase_smr_lng.png) |

</details>

- 导出的 `.pptx` 和 `.vsdx` 均为独立可编辑的原生矢量图形、连接线、文字与同步图例小图标（不是整张截图）；
- 对应示例配置：[`examples/smr_lng_template.json`](./examples/smr_lng_template.json)

---

### 示例 5｜论文多流程对比图重构：纵向堆叠 HYSYS 导出图 → 2×2 紧凑出版级矢量网格

> **输入**：论文中 4 套 20 K 低温氦逆布雷顿制冷循环（单透平 A、两级串联 B、暖端分流 C、三透平串并联 D）的原生 Aspen HYSYS 纵向堆叠导出图——带有外伸能流箭（`W_C`、`Q_AC`、`W_EC`、`Q_c`），`AC / TEE / MIX / LOAD` 附近流股编号拥挤，流程 A 右侧空置、流程 D 整体缩得过小。
>
> **输入提示词示例**
> “用 `pfd-skill` 的风格 B（`d26` 灰底穿墙冷箱 + `(M)/(G)` 电机/透平圆标 + 带框流股号）重绘这四套逆布雷顿流程对比图，按高压 `p_H = 2.0 MPa`（红）、级间中压 `p_m`（琥珀橙）、低压冷返流 `p_L`（蓝）三压级配色，改为 2×2 紧凑排版并消除所有标签撞线。”

| 整理前：原生 HYSYS 纵向四排堆叠图 | 整理后：2×2 紧凑 `d26` 出版级对比网格（高度缩减 41%，0 告警） |
| :---: | :---: |
| ![整理前：逆布雷顿四流程 HYSYS 堆叠图](docs/assets/showcase_rbr_before.png) | ![整理后：逆布雷顿四流程 2x2 矢量网格](docs/assets/showcase_rbr_after.png) |

- 四个流程锁定完全一致的 `636 px` 画布宽度与统一设备缩放比例，共用顶部压力/设备图例条；流程 C 与 D 将压缩机与后冷器（`C`、`AC`）折叠至上排实现四角均衡，跨线采用“蓝线实穿 + 红线白断口”，全程 **0 拥挤告警**；
- 独立流程 D 示例配置：[`examples/rbr_hybrid_cycle_d26.json`](./examples/rbr_hybrid_cycle_d26.json)

---

### 示例 6｜兼容常规化工：精馏塔与动态 PID 控制回路

> **输入提示词示例**
> “画一张精馏塔动态控制流程图，包含精馏塔 T-101、塔顶冷凝器 E-101、回流罐 V-101、回流泵 P-101、循环逻辑块 RCY-1、塔底再沸器 E-102，以及塔压 PIC-101、液位 LIC-101、塔底温度 TIC-101 三套 PID 控制回路，区分主工艺实线和灰色虚线控制信号。”

![精馏塔动态 PID 控制流程图](docs/assets/showcase_column_pid.png)

- 对应示例配置：[`examples/distillation_pid_dynamic.json`](./examples/distillation_pid_dynamic.json)

---

## 内置设备图标一览

内置绘图引擎与 `.pptx` / `.vsdx` 导出器支持 14 类常用低温、化工与控制单元图标，均提供风格 A（渐变分格）与风格 B（浅灰电机标）两套完整样式：

![内置设备图标一览](docs/assets/showcase_symbol_catalog.png)

---

## 工作流程

```mermaid
flowchart LR
    subgraph HYSYS["Aspen HYSYS 流程图整理 (.hsc)"]
        H1["原始 .hsc (只读不改)"] --> H2["安全副本：巡检、换道与重命名"]
        H2 --> H3["无损修改 XML 坐标与冷箱尺寸"]
        H3 --> H4["HYSYS 重新求解并核对数据"]
        H4 --> H5["整理后的 .hsc + 1:1 SVG / PNG"]
    end

    subgraph DRAWN["手绘风格流程图绘制"]
        D1["文字 / 草图 / 杂乱旧图"] --> D2["生成结构化流程 JSON"]
        D2 --> D3["渲染 SVG / 2x PNG + 自动排版检查"]
        D3 --> D4["用户确认预览图"]
        D4 --> D5["导出可编辑 .pptx 与 .vsdx"]
    end
```

### 已知限制
- **HYSYS 自动整理仅支持 Windows**，且需要本机已安装 Aspen HYSYS（通过 COM 接口调用）。
- **HYSYS 流股染色需手动一步完成**：Aspen HYSYS 的 COM 和 XML 接口未开放单条流股自定义颜色。如需按循环区分线条颜色，可在整理好的 `.hsc` 中按循环框选流股，点击 `PFD → Format → Change Stream Color`（约半分钟，不改变任何已对齐的坐标）。
- **高清 PNG 预览依赖浏览器**：渲染脚本会自动查找系统中的 Google Chrome 或 Microsoft Edge（也可通过环境变量 `CHROME_PATH` 指定）。若仅需矢量 `.svg`，运行时加 `--no-png` 即可。

### 手动运行命令行参考

<details>
<summary><strong>展开查看：手绘流程图渲染与 PPTX / Visio 导出命令</strong></summary>

```bash
# 1. 查看手绘流程图 JSON 格式说明
node scripts/flowsheet_renderer.mjs --schema

# 2. 运行内置示例，生成 SVG 和 2x 高清 PNG
node scripts/flowsheet_renderer.mjs --input examples/smr_lng_template.json --out ./out/smr_lng
node scripts/flowsheet_renderer.mjs --input examples/n2_liquefier_d40.json --out ./out/n2_liquefier
node scripts/flowsheet_renderer.mjs --input examples/rbr_hybrid_cycle_d26.json --out ./out/rbr_hybrid
node scripts/flowsheet_renderer.mjs --input examples/distillation_pid_dynamic.json --out ./out/column_pid

# 3. 导出为可编辑的 PowerPoint (.pptx) 和 Visio (.vsdx)
python scripts/export_pptx_vsdx.py \
  --input examples/smr_lng_template.json \
  --pptx ./out/smr_lng.pptx \
  --vsdx ./out/smr_lng.vsdx
```

</details>

<details>
<summary><strong>展开查看：Aspen HYSYS (.hsc) 整理命令与极简配置示例</strong></summary>

```powershell
# 1) 只读巡检设备、喷嘴与基准参数
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action inspect -InputCase ".\case.hsc" -OutputJson ".\inspect.json"

# 2) 在安全副本上预处理（换道 / 重命名 / 隐藏杂项）并导出 XML
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action prep -InputCase ".\case.hsc" -ConfigJson ".\prep_config.json" `
  -OutputXml ".\base.xml" -VerifyJson ".\verify.json"

# 3) 字节无损写入新坐标与冷箱缩放矩阵
node scripts/hysys_xml_layout.mjs apply `
  --base ".\base.xml" --layout ".\layout.json" --out ".\laid_out.xml"

# 4) 在 HYSYS 中重新求解、核对数据、保存 .hsc 并导出 1:1 SVG 与 PNG
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action publish -InputXml ".\laid_out.xml" -ConfigJson ".\prep_config.json" `
  -OutputHsc ".\case_clean.hsc" -OutputSvg ".\case_clean.svg" -VerifyJson ".\verify.json"
node scripts/hysys_xml_layout.mjs render `
  --svg ".\case_clean.svg" --png ".\case_clean.png" --width 1400
```

`prep_config.json` 与 `layout.json` 极简结构示意：
```json
// prep_config.json
{
  "lngSideOrders": { "HEX1": [1, 2, 0] },
  "renameStreams": { "1": "P1", "2": "P2" },
  "hideItems": ["11", "SPRDSHT-1"],
  "hideAllTables": true,
  "watchBefore": ["HEX1", "1"],
  "watchAfter": ["HEX1", "P1"]
}
```
```json
// layout.json
{
  "operations": [
    { "name": "HEX2", "x": 420, "y": 400, "w": 68, "h": 68, "mode": "FV", "sx": 1, "sy": 2 }
  ],
  "streams": [
    { "name": "H14", "x": 520, "y": 482, "dir": "R" }
  ]
}
```

</details>

---

## 常见问题

- **会改坏我原来的 Aspen HYSYS `.hsc` 文件吗？**  
  不会。脚本始终先把你的 `.hsc` 拷贝到临时副本再操作，不触碰原文件，并在整理前后自动核对关键热力学结果（四位小数一致）。
- **没有安装 Aspen HYSYS，只画手绘流程图和导 PPT / Visio 可以吗？**  
  完全可以。手绘矢量渲染（SVG / PNG）和 `.pptx` / `.vsdx` 导出不依赖 HYSYS，在 Windows / macOS / Linux 下均可独立使用。
- **导出的 `.pptx` 和 `.vsdx` 里的字和图标真的能改吗？**  
  可以。`export_pptx_vsdx.py` 生成的是原生矢量图形、连接线和文本框，不是贴进去的整张图片，在 PowerPoint / WPS / Visio 中均可单独选中修改。
- **怎么在对话里切换绘图风格或微调局部布局？**  
  直接在后续对话中说明即可（例如“换成风格 A 的无框流股号和白底分格冷箱”或“把 C-1 和 Co-1 折到下面一排”），等预览图确认无误后再让它导出 `.pptx` / `.vsdx`。

---

## 目录结构

```text
PFD-skill/
├── SKILL.md                              # Agent Skill 主说明（触发条件、工作流与自检清单）
├── README.md                             # 英文说明文档（默认首页）
├── README_zh.md                          # 中文说明文档（简体中文）
├── LICENSE                               # MIT 开源协议
├── requirements.txt                      # Python 依赖（lxml）
├── references/
│   ├── spec_v1.0.md                      # 详细排版、图标与排线工程规范
│   ├── icon_and_color_catalog.md         # 图标样式、配色表与 HYSYS 坐标矩阵速查
│   └── test_scenarios.md                 # 回归测试场景清单
├── scripts/
│   ├── hysys_pfd_tool.ps1                # Aspen HYSYS COM 整理脚本（inspect / prep / publish）
│   ├── hysys_xml_layout.mjs              # HYSYS XML 无损布局写入与 1:1 PNG 渲染工具
│   ├── flowsheet_renderer.mjs            # 流程图 JSON -> SVG / PNG 渲染与布局检查工具
│   └── export_pptx_vsdx.py               # 流程图 JSON -> 可编辑 .pptx / .vsdx 导出工具
├── examples/
│   ├── smr_lng_template.json             # 示例：SMR 天然气液化（带框流股号 + 电机图标）
│   ├── n2_liquefier_d40.json             # 示例：氮气液化循环（无框流股号 + 分格冷箱）
│   ├── rbr_hybrid_cycle_d26.json         # 示例：20 K 三透平串并联逆布雷顿循环（d26 三压级配色）
│   └── distillation_pid_dynamic.json     # 示例：精馏塔 + 动态 PID 控制回路
└── docs/
    └── assets/                           # README 效果展示图与内置图标一览
```

---

## 反馈与开源协议

本项目源于日常低温工艺流程图整理的个人自用积累，欢迎通过 Issue 反馈问题或提出常用设备图标需求，也欢迎提交 PR。

基于 [MIT License](./LICENSE) 开源。
