<div align="center">

# PFD-skill

**An AI Agent Skill for organizing Aspen HYSYS flowsheets and drawing editable Process Flow Diagrams (PFDs)**

English | [简体中文](./README_zh.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-green.svg?style=flat-square)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.9-blue.svg?style=flat-square)](https://www.python.org/)
[![GitHub Stars](https://img.shields.io/github/stars/Redemrtion/PFD-skill?style=flat-square)](https://github.com/Redemrtion/PFD-skill/stargazers)

[Quick Start](#quick-start) · [Showcase](#showcase) · [Symbols](#built-in-equipment-symbols) · [How It Works](#how-it-works) · [FAQ](#faq)

</div>

> [!NOTE]
> This is a **personal-use** Agent Skill built to speed up everyday engineering drawing work. It is **primarily tailored for cryogenic / low-temperature process flowsheets** (such as LNG, helium/hydrogen/nitrogen liquefaction, and cryogenic refrigeration cycles with multi-stream heat exchangers and turbomachinery), while also supporting common general chemical unit operations and dynamic PID control loops.

<div align="center">
  <img src="docs/assets/showcase_hero.png" alt="PFD-skill Before and After Overview" width="100%" />
</div>

---

## What It Does

Cleaning up a simulation flowsheet or redrawing a Process Flow Diagram (PFD) for a paper or slide deck is often repetitive: pipes cross unnecessarily, heat exchangers sit at uneven heights, stream labels overlap lines, and static screenshots cannot be edited later in PowerPoint or Visio.

**PFD-skill** packages practical layout rules, starter templates, and automation scripts so your AI assistant can handle two workflows reliably:

1. **Organize Aspen HYSYS flowsheets (`.hsc`)**: Works on a safe copy of your `.hsc` simulation file to align equipment, fix multi-stream heat exchanger pass ordering, rename streams by process cycle, reduce pipe bends, verify thermodynamic results remain unchanged (`0.0000` drift), and export native 1:1 vector diagrams.
2. **Draw editable vector flowsheets (`SVG / PNG / .pptx / .vsdx`)**: Turns text descriptions, rough sketches, or messy legacy diagrams into compact orthogonal flowsheets. After preview confirmation, the same specification exports directly to **PowerPoint (`.pptx`)** and **Visio (`.vsdx`)** as individually editable shapes and text.

---

## Quick Start

### 1. Install the Skill

Clone this repository directly into your AI assistant's skills folder (`SKILL.md` sits at the repo root):

| AI Assistant | Target Directory (`git clone https://github.com/Redemrtion/PFD-skill.git <target>`) |
| :--- | :--- |
| **Antigravity** | `~/.gemini/config/skills/process-flowsheet` (Windows: `"$HOME\.gemini\config\skills\process-flowsheet"`) |
| **Claude Code** | `~/.claude/skills/process-flowsheet` |
| **Cursor** | `~/.cursor/skills/process-flowsheet` |
| **Codex** | `~/.codex/skills/process-flowsheet` |

### 2. Prerequisites

- **Node.js ≥ 18**: Runs SVG/PNG rendering and HYSYS XML layout scripts (zero npm dependencies).
- **Python ≥ 3.9 + `lxml`** *(needed only for `.pptx` / `.vsdx` export)*:
  ```bash
  pip install -r requirements.txt
  ```
- **Aspen HYSYS on Windows** *(needed only for organizing `.hsc` files)*.

### 3. Prompt Your AI Assistant

Once installed, just describe what you need in plain language:
- `"Organize the PFD inside D:\work\he_cycle.hsc without modifying the original file: rename streams by cycle, align the cold boxes, and verify simulation convergence stays unchanged."`
- `"Draw a flowsheet from the process description below. Show me a PNG preview first, and export editable PPTX and Visio files once I approve."`
- `"Redraw this messy flowsheet image with clean orthogonal routing, standard icons, and no extra text banners."`

---

## Showcase

### 1. Real Cryogenic Aspen HYSYS `.hsc` — Before vs. After (Native Reorganization)

> **Input**: A converged 4 K cryogenic helium refrigeration `.hsc` simulation whose original PFD had raw stream IDs (`1–37`), misaligned multi-stream cold boxes, crossing return lines, floating property tables, and an orphan stream (`11`). *(Property tables hidden in the Before export to keep specific design numbers private; raw geometry untouched.)*
>
> **Example Prompt**
> "Organize the PFD inside this `.hsc` file without modifying the original file: rename streams into precooling cycle (P) and main cycle (H), hide stray tables and orphan streams, straighten lines between cold boxes, minimize bends, and verify thermodynamic results do not change. Provide both a taller-cold-box option and a native-icon-size option."

| Before: Raw Aspen HYSYS PFD (1:1 Native Export) | After (Option 1): Taller Cold Boxes for Straight Lines |
| :---: | :---: |
| ![Before: Raw HYSYS PFD](docs/assets/showcase_hysys_before.png) | ![After Option 1: Taller Cold Boxes](docs/assets/showcase_hysys_resized.png) |

<details>
<summary><strong>View Option 2: Keep Native HYSYS Icon Sizes (Separated Cold Return Lanes)</strong></summary>

<br />

![After Option 2: Native Icon Sizes](docs/assets/showcase_hysys_native.png)

</details>

- Re-solved inside real Aspen HYSYS and exported via native 1:1 `PFD.ExportSvg` (never manually redrawn to mimic HYSYS).
- Automated audit checks `MinApproach`, `Duty`, and outlet `T / P / VF` before and after reorganization (`0.0000` drift to 4 decimal places).

---

### 2. Same Cryogenic Cycle — Two Built-in Drawn Styles (Side-by-Side)

> **Input**: The exact same 6-cold-box, 8-compressor, 2-expander 4 K helium refrigeration cycle from Showcase 1, drawn in both built-in visual styles for papers and presentations.

| Style A: Compartmented Cold Boxes + Square Drive + Unboxed Tags | Style B: Grey Wall-to-Wall Cold Boxes + Motor/Generator Badges + Boxed Tags |
| :---: | :---: |
| ![4 K Helium Cycle Style A](docs/assets/showcase_he4k_unboxed.png) | ![4 K Helium Cycle Style B](docs/assets/showcase_he4k_boxed.png) |

---

### 3. Messy Legacy Flowsheet → Clean Redraw (Before vs. After)

> **Input**: A rough nitrogen liquefaction draft with crossing pipes, misaligned exchangers, floating coils, raw stream numbers, and oversized text banners (left).
>
> **Example Prompt**
> "Clean up and redraw this nitrogen liquefaction flowsheet: remove redundant title banners and parameter notes, rename streams by cycle, align the heat exchangers, eliminate line crossings, and use compartmented white cold boxes with unboxed stream tags."

| Before: Messy Legacy Draft | After: Cleaned & Redrawn Flowsheet |
| :---: | :---: |
| ![Before: Messy Draft](docs/assets/showcase_n2_before.png) | ![After: Cleaned Flowsheet](docs/assets/showcase_n2_after.png) |

- Source JSON: [`examples/n2_liquefier_d40.json`](./examples/n2_liquefier_d40.json)

---

### 4. Text Description → Balanced Layout → Editable `.pptx` & `.vsdx`

> **Example Prompt**
> "Draw a Single Mixed Refrigerant (SMR) natural gas liquefaction flowsheet: natural gas (NG1) passes through 4-pass MSHE-1 and valve V-1 to produce LNG; mixed refrigerant goes through two compression stages (C-1, C-2), aftercoolers (Co-1, Co-2), and separator S-1 into vapor and liquid passes, expands through V-2 and V-3, mixes in MIX-1, and returns to C-1. Use boxed stream tags and motor badges, then export editable PPTX and Visio files."

| Generated Vector Preview (SVG / PNG) | Exported `.pptx` Opened in Presentation Software |
| :---: | :---: |
| ![SMR LNG Vector Preview](docs/assets/showcase_smr_lng.png) | ![Exported Editable PPTX](docs/assets/showcase_pptx_editable.png) |

<details>
<summary><strong>See Layout Self-Optimization: Eliminating Diagonal Dead Space (-26.3% Canvas Area)</strong></summary>

<br />

The renderer includes an automatic 4-quadrant balance audit that flags diagonal staircase voids (e.g., compression train high on the top-left while the main heat exchanger sits low on the bottom-right) and folds multi-stage trains into compact parallel rows aligned with the heat exchanger:

| Before: Single-Row Compression (Empty Bottom-Left, 986×516) | After: 2-Row Folded Compression (Balanced 4 Quadrants, 864×434) |
| :---: | :---: |
| ![Before Layout Balance](docs/assets/showcase_smr_lng_before.png) | ![After Layout Balance](docs/assets/showcase_smr_lng.png) |

</details>

- Exported `.pptx` and `.vsdx` files contain individually editable native shapes, connectors, tags, and matching vector legend icons (not pasted images).
- Source JSON: [`examples/smr_lng_template.json`](./examples/smr_lng_template.json)

---

### 5. Multi-Cycle Paper Comparison Panel: Stacked HYSYS Exports → Compact 2×2 Publication Grid

> **Input**: Four 20 K cryogenic reverse-Brayton refrigeration cycles (Single-Expander A, Two-Stage Series B, Warm-Split C, and Three-Expander Hybrid D) exported directly from Aspen HYSYS and stacked vertically—with protruding energy-stream tails (`W_C`, `Q_AC`, `W_EC`, `Q_c`), tight label spacing around `AC / TEE / MIX / LOAD`, unused space beside Cycle A, and small shrunk text in Cycle D.
>
> **Example Prompt**
> "Optimize the four-cycle reverse-Brayton flowsheets in Figure 3(a) using `pfd-skill` Style B (`d26`): grey wall-to-wall cold boxes, `(M)/(G)` motor/generator badges, red/amber/blue pressure coding (`p_H = 2.0 MPa`, intermediate `p_m`, low-pressure `p_L`), and a compact 2×2 grid with zero label collisions."

| Before: Stacked Native HYSYS Exports (Tall 4-Row Layout) | After: Compact 2×2 `d26` Vector Panel (−41% Height, 0 Warnings) |
| :---: | :---: |
| ![Before: Stacked HYSYS Reverse-Brayton Cycles](docs/assets/showcase_rbr_before.png) | ![After: Compact 2x2 Reverse-Brayton Cycles](docs/assets/showcase_rbr_after.png) |

- All four topologies share an identical `636 px` canvas width and uniform icon scale, with a shared top pressure/equipment legend bar; Cycles C & D fold warm compression (`C`, `AC`) into the upper band for balanced 4-quadrant density and clean white-gap underpasses (`0` crowding warnings).
- Standalone Cycle D JSON: [`examples/rbr_hybrid_cycle_d26.json`](./examples/rbr_hybrid_cycle_d26.json)

---

### 6. Beyond Cryogenics: Distillation Column & Dynamic PID Control Loops

> **Example Prompt**
> "Draw a distillation column flowsheet with dynamic PID controls: column T-101, condenser E-101, reflux drum V-101, reflux pump P-101, recycle block RCY-1, reboiler E-102, and pressure (PIC-101), level (LIC-101), and temperature (TIC-101) control loops. Clearly separate solid process lines from dashed gray control signals."

![Distillation Column with Dynamic PID Control](docs/assets/showcase_column_pid.png)

- Source JSON: [`examples/distillation_pid_dynamic.json`](./examples/distillation_pid_dynamic.json)

---

## Built-in Equipment Symbols

All 14 core equipment & control symbols rendered directly by the built-in vector engine (and exported as native shapes to `.pptx` / `.vsdx`) across both visual styles:

![Built-in Equipment Symbol Catalog](docs/assets/showcase_symbol_catalog.png)

---

## How It Works

```mermaid
flowchart LR
    subgraph HYSYS["Aspen HYSYS Flowsheet (.hsc)"]
        H1["Original .hsc (read-only)"] --> H2["Safe copy: inspect, swap passes & rename"]
        H2 --> H3["Byte-safe XML layout update"]
        H3 --> H4["Re-solve & verify 4-decimal match"]
        H4 --> H5["Clean .hsc + 1:1 SVG / PNG"]
    end

    subgraph DRAWN["Drawn Vector Flowsheet"]
        D1["Text / sketch / messy PFD"] --> D2["Structured flowsheet JSON"]
        D2 --> D3["Render SVG / 2x PNG + layout audit"]
        D3 --> D4["User preview approval"]
        D4 --> D5["Editable .pptx & .vsdx"]
    end
```

### Known Limitations
- **Aspen HYSYS automation requires Windows** with Aspen HYSYS installed locally (via COM).
- **Custom stream colors in HYSYS require one manual step**: HYSYS COM/XML does not expose per-stream RGB line color properties. To color-code cycles inside HYSYS, open the organized `.hsc`, select streams by cycle, and run `PFD → Format → Change Stream Color` (~30 seconds, layout coordinates stay intact).
- **PNG preview uses Chrome or Edge**: The scripts auto-detect Chrome/Edge (or `CHROME_PATH`). Pass `--no-png` if you only need `.svg`.

### Manual CLI Reference

<details>
<summary><strong>Expand: Drawn Flowsheet & PPTX / Visio CLI Commands</strong></summary>

```bash
# 1. Print the flowsheet JSON schema
node scripts/flowsheet_renderer.mjs --schema

# 2. Render built-in examples to SVG + 2x HiDPI PNG
node scripts/flowsheet_renderer.mjs --input examples/smr_lng_template.json --out ./out/smr_lng
node scripts/flowsheet_renderer.mjs --input examples/n2_liquefier_d40.json --out ./out/n2_liquefier
node scripts/flowsheet_renderer.mjs --input examples/rbr_hybrid_cycle_d26.json --out ./out/rbr_hybrid
node scripts/flowsheet_renderer.mjs --input examples/distillation_pid_dynamic.json --out ./out/column_pid

# 3. Export native editable PowerPoint (.pptx) and Visio (.vsdx)
python scripts/export_pptx_vsdx.py \
  --input examples/smr_lng_template.json \
  --pptx ./out/smr_lng.pptx \
  --vsdx ./out/smr_lng.vsdx
```

</details>

<details>
<summary><strong>Expand: Aspen HYSYS (.hsc) CLI Commands & Minimal Config Example</strong></summary>

```powershell
# 1) Read-only inspection of operations, nozzles, and baseline metrics
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action inspect -InputCase ".\case.hsc" -OutputJson ".\inspect.json"

# 2) Prepare a safe copy (pass swaps / stream renames / hide clutter) and export XML
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action prep -InputCase ".\case.hsc" -ConfigJson ".\prep_config.json" `
  -OutputXml ".\base.xml" -VerifyJson ".\verify.json"

# 3) Apply affine coordinates and cold-box scaling to the XML (byte-lossless)
node scripts/hysys_xml_layout.mjs apply `
  --base ".\base.xml" --layout ".\layout.json" --out ".\laid_out.xml"

# 4) Re-solve in HYSYS, verify metrics, save .hsc, and export 1:1 SVG + PNG
powershell -ExecutionPolicy Bypass -File scripts/hysys_pfd_tool.ps1 `
  -Action publish -InputXml ".\laid_out.xml" -ConfigJson ".\prep_config.json" `
  -OutputHsc ".\case_clean.hsc" -OutputSvg ".\case_clean.svg" -VerifyJson ".\verify.json"
node scripts/hysys_xml_layout.mjs render `
  --svg ".\case_clean.svg" --png ".\case_clean.png" --width 1400
```

Minimal `prep_config.json` & `layout.json` structure:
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

## FAQ

- **Will it overwrite or break my original `.hsc` file?**  
  No. The HYSYS script always copies your `.hsc` file to a temporary working copy first, never modifies the source file, and compares key thermodynamic metrics before and after reorganization to verify 4-decimal agreement.
- **Can I use this without Aspen HYSYS installed?**  
  Yes. Vector flowsheet rendering (`SVG / PNG`) and editable `.pptx / .vsdx` export are completely independent of HYSYS and run on Windows, macOS, and Linux.
- **Are text labels and equipment icons really editable in PowerPoint and Visio?**  
  Yes. `export_pptx_vsdx.py` writes native DrawingML shapes (`.pptx`) and Visio OPC shapes/connectors (`.vsdx`), rather than embedding a raster screenshot.
- **How do I switch drawing styles or adjust part of a generated diagram?**  
  Simply tell your assistant in follow-up messages (e.g., *"switch to Style A with unboxed stream tags"* or *"move C-1 and Co-1 into a lower row"*), confirm the updated PNG preview, and then export `.pptx` / `.vsdx`.

---

## Repository Structure

```text
PFD-skill/
├── SKILL.md                              # Agent Skill entry (triggers, workflows & self-check gate)
├── README.md                             # English documentation (default)
├── README_zh.md                          # Chinese documentation (简体中文)
├── LICENSE                               # MIT License
├── requirements.txt                      # Python dependency (lxml)
├── references/
│   ├── spec_v1.0.md                      # Detailed layout, icon & routing specification
│   ├── icon_and_color_catalog.md         # Icon styles, palettes & HYSYS affine matrix reference
│   └── test_scenarios.md                 # Regression test scenarios
├── scripts/
│   ├── hysys_pfd_tool.ps1                # Aspen HYSYS COM automation (inspect / prep / publish)
│   ├── hysys_xml_layout.mjs              # Byte-safe HYSYS XML layout applier & 1:1 PNG renderer
│   ├── flowsheet_renderer.mjs            # Flowsheet JSON -> SVG / PNG renderer & layout auditor
│   └── export_pptx_vsdx.py               # Flowsheet JSON -> editable .pptx & .vsdx exporter
├── examples/
│   ├── smr_lng_template.json             # Example: SMR LNG (boxed tags + motor badges)
│   ├── n2_liquefier_d40.json             # Example: Nitrogen liquefaction (unboxed + compartmented HX)
│   ├── rbr_hybrid_cycle_d26.json         # Example: 20 K 3-expander hybrid reverse-Brayton (d26, 3-pressure)
│   └── distillation_pid_dynamic.json     # Example: Distillation column + dynamic PID controls
└── docs/
    └── assets/                           # Showcase visuals & symbol sheet
```

---

## Contributing & License

This repository started as a personal tool for cryogenic process flowsheet work. Feel free to open an issue for bugs or additional unit-operation icon requests, or submit a pull request.

Released under the [MIT License](./LICENSE).
