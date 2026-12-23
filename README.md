# PFD-skill (`process-flowsheet`)

> **双轨化工 / 深冷工艺流程图 AI Agent Skill** — 涵盖 **Aspen HYSYS 原生流程图无损重排整理** 与 **出版级矢量 / PowerPoint (`.pptx`) / Visio (`.vsdx`) 流程图自动生成与重构**。
>
> **Dual-Track Chemical & Cryogenic Process Flowsheet Agent Skill** — Native **Aspen HYSYS `.hsc` PFD reorganization** (zero thermodynamic drift) + **Publication-grade SVG / HiDPI PNG / Editable `.pptx` & `.vsdx` generation**.

---

## 核心特性 / Key Features

### 轨道一 · Aspen HYSYS 原生流程图整理（Track 1 — Native HYSYS `.hsc`）
- **原生整理、绝不仿画**：全程在安全副本中通过真实 Aspen HYSYS COM 接口操作并由 `PFD.ExportSvg` 输出 **1:1 原生矢量图**（杜绝拉伸变形）。
- **突破 COM 缩放限制的 `GB18030` 字节无损 XML 仿射矩阵法**：以原始字节模式（`latin1`）读写 HYSYS XML `<PFDs><FSO>` 节点，保护中文流道名与物性参数零损坏，支持两套期刊验证范式：
  - **方案 A（`H09` 修长等比拉高冷箱）**：保持 `|Sx1| = 1.0` 修长不拉胖，全部多股流冷箱统一 `|Sy2| = 2.0`（单通道步距统一为 `40.0`），冷箱间连线 `Δy = 0` 绝对水平直连、零文字压线；
  - **方案 B（`H18` 原尺寸流股分道）**：保持 `1.0×` 原始设备尺寸，拉宽间距并令冷返流下沉至独立下通道。
- **热力学零漂移自动审计**：支持多股流冷箱（`LNG1`）无损换道、两阶段防重名流股语义重命名、隐藏孤立杂项/浮表，并在重排前后自动校验 `MinApproach`、`Duty`、关键流股 `T / P / VF` 四位小数全等（`0.0000` 偏差）。

### 轨道二 · 出版级手绘与可编辑导出（Track 2 — Publication-Grade Drawn + PPTX / VSDX）
- **双期刊美学主题**：
  - **`d40`（`D40` + `D27` 方块驱动）**：白底分格封头板翅冷箱、鲜明红/绿/蓝渐变、极简虚线分区框、无框粗体 Times New Roman 流股标签；
  - **`d26`（`D26/D27` + `(M)/(G)` 电机/制动徽章）**：顶部按字宽自适应循环图例条、浅灰底 60° 穿墙锯齿冷箱、骑线白底彩框流股标签。
- **15 类化工/深冷/控制标准矢量图元**：多股流冷箱、径向顶口下沉对齐压缩机/膨胀机、冷却器/加热器/冷负荷、节流阀、三通/混合器、气液分离罐、精馏塔、离心泵、反应器、循环逻辑块（`RCY`）、`H22` 风格红色动态 PID 控制器（`TIC/PIC/LIC/FIC`）。
- **自动化工程质量审计**：
  - 盒装标签最小净跨距校验（$L_{\text{net}} \ge 58\text{ px}$）；
  - 四象限布局均衡与斜对角阶梯空洞自动检测；
  - 图例最小高度自扩容与画布底边防截断告警。
- **一键导出 100% 原生可编辑 `.pptx` & `.vsdx`**：纯 Python（仅依赖 `lxml` + 标准库 `zipfile`）输出原生 DrawingML 与 Visio OPC 矢量图元，所有设备、箭头、彩框、文字与图例小图标均可单独选中、拖拽与改字。

---

## 效果展示 / Visual Showcase

### 1. 轨道一 · Aspen HYSYS 原生 1:1 整理效果（方案 A：`H09` 修长冷箱 + 最小折弯）
![Native Aspen HYSYS Scheme A](docs/assets/showcase_hysys_schemeA.png)

### 2. 轨道二 · 纯文字生成 SMR LNG 液化流程（`D26/D27` 盒装标签 + `(M)` 电机 + 双排折叠均衡布局）
![SMR LNG D26/D27 Flowsheet](docs/assets/showcase_smr_lng_d26.png)

### 3. 轨道二 · 杂乱旧图整理重制：`D40` 分格封头冷箱 + `D27` 方块驱动（氮气液化循环）
![N2 Liquefier D40 Flowsheet](docs/assets/showcase_n2_liquefier_d40.png)

### 4. 轨道二 · 导出的原生可编辑 `.pptx` 在真实演示软件中的渲染效果
![Editable PPTX Rendered](docs/assets/showcase_pptx_editable.png)

### 5. 跨领域通用能力 · 非深冷精馏塔 `T-101` + `RCY-1` + `H22` 动态 PID 控制回路
![Distillation Column + H22 Dynamic PID](docs/assets/showcase_column_pid_h22.png)

---

## 安装指南 / Installation

本仓库根目录即为标准 Agent Skill 结构（包含 `SKILL.md`、`references/`、`scripts/`、`examples/`），可直接克隆至技能目录立即生效：

### Antigravity（全局 Skill 目录）
```bash
# Windows (PowerShell)
git clone https://github.com/Redemrtion/PFD-skill.git "$HOME\.gemini\config\skills\process-flowsheet"

# macOS / Linux
git clone https://github.com/Redemrtion/PFD-skill.git ~/.gemini/config/skills/process-flowsheet
```

### 其他支持 `SKILL.md` 的 AI 编码助手（Claude Code / Cursor 等）
将本仓库克隆至对应工具的 `skills/process-flowsheet` 目录即可自动加载 `SKILL.md`。

### 运行环境依赖 / Prerequisites
- **Node.js ≥ 18**：运行 `scripts/flowsheet_renderer.mjs` 与 `scripts/hysys_xml_layout.mjs`（零 npm 外部依赖）。
- **Google Chrome 或 Microsoft Edge**（可选，用于 2× HiDPI PNG 渲染）：脚本会自动探测系统中的 Chrome/Edge，也可通过环境变量 `CHROME_PATH` 指定；若仅需 SVG 可传 `--no-png`。
- **Python ≥ 3.9 + `lxml`**（用于 `.pptx` / `.vsdx` 导出）：
  ```bash
  pip install -r requirements.txt
  ```
- **Aspen HYSYS（Windows COM）**（仅轨道一需要）：运行 `scripts/hysys_pfd_tool.ps1`。

---

## 快速上手 / Quick Start

### 1. 使用内置示例一键渲染出版级 SVG + 2× HiDPI PNG
```bash
# 查看完整 JSON Schema
node scripts/flowsheet_renderer.mjs --schema

# 示例 1：SMR LNG（D26/D27 盒装标签 + 电机徽章 + 双排折叠压缩）
node scripts/flowsheet_renderer.mjs --input examples/smr_lng_template.json --out ./out/smr_lng

# 示例 2：氮气液化循环（D40 分格冷箱 + D27 方块驱动）
node scripts/flowsheet_renderer.mjs --input examples/n2_liquefier_d40.json --out ./out/n2_liquefier

# 示例 3：精馏塔 + H22 动态 PID 控制回路
node scripts/flowsheet_renderer.mjs --input examples/distillation_pid_dynamic.json --out ./out/column_pid
```

### 2. 一键导出原生可编辑 `.pptx` 与 `.vsdx`
```bash
python scripts/export_pptx_vsdx.py \
  --input examples/smr_lng_template.json \
  --pptx ./out/smr_lng.pptx \
  --vsdx ./out/smr_lng.vsdx
```

### 3. 整理真实 Aspen HYSYS `.hsc` 文件（Windows PowerShell）
```powershell
# 1) 只读安全巡检设备、喷嘴与基准参数
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action inspect -InputCase ".\case.hsc" -OutputJson ".\inspect.json"

# 2) 安全副本预处理（冷箱换道 / 流股重命名 / 隐藏杂项）并保存 GB18030 XML
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action prep -InputCase ".\case.hsc" -ConfigJson ".\prep_config.json" `
  -OutputXml ".\base.xml" -VerifyJson ".\verify.json"

# 3) 字节无损写入 <FSO> 仿射布局（方案 A 修长冷箱 / 方案 B 原尺寸分道）
node scripts/hysys_xml_layout.mjs apply `
  --base ".\base.xml" --layout ".\layout_schemeA.json" --out ".\schemeA.xml"

# 4) 在 HYSYS 中重开重算、校验四位小数零漂移、保存 .hsc 并导出 1:1 SVG & PNG
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action publish -InputXml ".\schemeA.xml" -ConfigJson ".\prep_config.json" `
  -OutputHsc ".\case_clean.hsc" -OutputSvg ".\case_clean.svg" -VerifyJson ".\verify.json"
node scripts/hysys_xml_layout.mjs render `
  --svg ".\case_clean.svg" --png ".\case_clean.png" --width 1400
```

---

## 目录结构 / Repository Layout

```text
PFD-skill/
├── SKILL.md                              # Agent Skill 主入口（触发条件、工作流与视觉门禁）
├── README.md                             # 项目说明与效果展示
├── LICENSE                               # MIT 开源协议
├── requirements.txt                      # Python 导出依赖（lxml）
├── references/
│   ├── spec_v1.0.md                      # 工艺流程图双轨工程规范 v1.0 完整正文
│   ├── icon_and_color_catalog.md         # 期刊标杆库、HYSYS <FSO> 仿射矩阵与色板速查
│   └── test_scenarios.md                 # 5 大高频指令回归测试矩阵
├── scripts/
│   ├── hysys_pfd_tool.ps1                # Aspen HYSYS COM 自动化工具（inspect / prep / publish）
│   ├── hysys_xml_layout.mjs              # GB18030 无损 XML 仿射写入与 1:1 PNG 渲染器
│   ├── flowsheet_renderer.mjs            # 出版级 JSON -> SVG/PNG 渲染与质量审计引擎
│   └── export_pptx_vsdx.py               # 纯 Python DrawingML .pptx & Visio .vsdx 导出器
├── examples/
│   ├── smr_lng_template.json             # 示例 1：SMR LNG（D26/D27 双排均衡版）
│   ├── n2_liquefier_d40.json             # 示例 2：氮气液化循环（D40）
│   └── distillation_pid_dynamic.json     # 示例 3：精馏塔 + H22 动态 PID 控制
└── docs/
    └── assets/                           # README 效果展示高清图
```

---

## 开源协议 / License

本项目采用 [MIT License](LICENSE) 开源协议。
