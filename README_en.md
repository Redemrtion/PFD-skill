<div align="center">

# PFD-skill

**An AI Agent Skill for organizing Aspen HYSYS flowsheets and drawing editable Process Flow Diagrams (PFDs)**

[简体中文](./README.md) | English

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-green.svg)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.9-blue.svg)](https://www.python.org/)

</div>

---

## Overview

Cleaning up a simulation flowsheet or redrawing a Process Flow Diagram (PFD) for a paper or presentation is often tedious: pipes cross unnecessarily, heat exchangers sit at uneven heights, stream labels overlap lines, and static screenshots cannot be edited later in PowerPoint or Visio.

**PFD-skill** is a personal-use Agent Skill (combining layout guidelines, automation scripts, and starter templates) **primarily tailored for cryogenic / low-temperature process flowsheets** (such as LNG, helium/hydrogen/nitrogen liquefaction, and cryogenic refrigeration cycles featuring multi-stream heat exchangers and turbomachinery, while also supporting common general chemical units and PID control loops). It focuses on two concrete tasks:

1. **Organizing Aspen HYSYS flowsheets (`.hsc`)**: Works on a safe copy of an existing `.hsc` simulation file to align equipment, fix multi-stream heat exchanger pass ordering, rename streams by process cycle, reduce pipe bends, verify thermodynamic results remain unchanged, and export native 1:1 vector diagrams.
2. **Drawing clean vector flowsheets (SVG / PNG / `.pptx` / `.vsdx`)**: Turns text descriptions, rough sketches, or messy legacy diagrams into compact orthogonal flowsheets. After preview confirmation, the same diagram specification can be exported to **PowerPoint (`.pptx`)** and **Visio (`.vsdx`)** as individually editable vector shapes and text.

---

## Showcase (Input → Output)

### Example 1 | Text Description → Vector PFD & Editable PPTX / Visio

> **Example Prompt**
> "Draw a Single Mixed Refrigerant (SMR) natural gas liquefaction flowsheet: natural gas (NG1) passes through a 4-pass main heat exchanger MSHE-1 and valve V-1 to produce LNG; mixed refrigerant goes through two compression stages (C-1, C-2), aftercoolers (Co-1, Co-2), and flash separator S-1 into vapor and liquid passes, expands through V-2 and V-3, mixes in MIX-1, and returns to C-1. Use boxed stream tags and electric motor badges, then export editable PPTX and Visio files."

| Rendered Vector Preview (SVG / PNG) | Exported `.pptx` Opened in Presentation Software |
| :---: | :---: |
| ![SMR LNG Flowsheet Preview](docs/assets/showcase_smr_lng.png) | ![Exported Editable PPTX Slide](docs/assets/showcase_pptx_editable.png) |

- Folds the two-stage compression train into two compact rows aligned with the main heat exchanger, avoiding large empty voids on the left.
- The exported `.pptx` and `.vsdx` files contain native editable shapes (not pasted images), so every icon, arrow, tag, and legend symbol can be moved or edited directly.

---

### Example 2 | Cleaning Up & Redrawing a Messy Flowsheet (Before / After)

> **Input**: A rough nitrogen liquefaction diagram with crossing pipes, misaligned equipment, floating coils, raw stream numbers, and oversized title banners (left).
>
> **Example Prompt**
> "Clean up and redraw this nitrogen liquefaction flowsheet: remove redundant title banners and parameter notes, rename streams consistently by cycle, align the heat exchangers, eliminate line crossings, and use compartmented white cold boxes with unboxed stream tags."

| Input: Messy Draft | Output: Cleaned & Redrawn Flowsheet |
| :---: | :---: |
| ![Input Messy Draft](docs/assets/showcase_n2_before.png) | ![Output Redrawn Flowsheet](docs/assets/showcase_n2_after.png) |

- Removes redundant banners and replaces non-standard icons with clean equipment symbols and minimal dashed subsystem frames.
- Renames streams cleanly by cycle (`N1–N9` main loop, `F1–F5` feed liquefaction path) with zero line crossings.

---

### Example 3 | Reorganizing a Real Aspen HYSYS `.hsc` Flowsheet (Two Layout Options)

> **Input**: A converged cryogenic helium refrigeration `.hsc` case whose original PFD had raw stream numbers (`1–37`), misaligned multi-stream heat exchangers, crossing return lines, floating property tables, and orphan streams *(original HYSYS UI screenshot omitted to keep model details private)*.
>
> **Example Prompt**
> "Organize the PFD inside this `.hsc` file without modifying the original file: rename streams into precooling cycle (P) and main cycle (H), hide stray property tables and orphan streams, straighten lines between heat exchangers, minimize bends, and verify that simulation results do not change. Generate two options: one with taller cold boxes for straight lines, and one keeping original icon sizes."

| Option 1: Taller Cold Boxes (Recommended for Multi-HEX Cases) | Option 2: Native Icon Sizes with Separated Return Lanes |
| :---: | :---: |
| ![HYSYS Option 1 Resized Cold Boxes](docs/assets/showcase_hysys_resized.png) | ![HYSYS Option 2 Native Icon Sizes](docs/assets/showcase_hysys_native.png) |

- Both outputs are re-solved inside Aspen HYSYS and exported via native 1:1 `PFD.ExportSvg` (never manually redrawn to mimic HYSYS).
- Key metrics (`MinApproach`, `Duty`, outlet `T / P / VF`) are automatically checked before and after layout updates to confirm exact agreement to 4 decimal places (`0.0000` drift).

---

### Example 4 | Distillation Column & Dynamic PID Control Loops

> **Example Prompt**
> "Draw a distillation column flowsheet with dynamic PID controls: column T-101, overhead condenser E-101, reflux drum V-101, reflux pump P-101, recycle block RCY-1, reboiler E-102, and pressure (PIC-101), level (LIC-101), and temperature (TIC-101) control loops. Clearly distinguish solid process streams from dashed gray control signals."

![Distillation Column with Dynamic PID Control](docs/assets/showcase_column_pid.png)

- Covers general chemical engineering unit operations and dynamic control diagrams in addition to cryogenic and LNG cycles.

---

## Capabilities & Known Limitations

| Area | Included Features | Output Formats |
| :--- | :--- | :--- |
| **Aspen HYSYS PFD Organization** | Topology/nozzle inspection, lossless multi-stream exchanger pass reordering, collision-safe stream renaming, hiding stray tables/orphans, byte-safe XML affine layout updates, before/after convergence check | Converged `.hsc`, native 1:1 `.svg`, HiDPI `.png` |
| **Drawn Vector Flowsheets** | 15 common chemical/cryogenic/control unit symbols; two built-in visual styles (boxed tags + motor badges / unboxed tags + compartmented exchangers); automatic audits for cramped tags, clipped legends, and empty quadrant voids | `.svg`, 2× HiDPI `.png` |
| **Editable Office Export** | Exports the same JSON spec into native vector shapes and connectors where icons, lines, tags, and legend symbols remain individually editable | Native `.pptx` (PowerPoint / WPS), native `.vsdx` (Visio) |

### Known Limitations
- **Aspen HYSYS automation requires Windows** with Aspen HYSYS installed locally (uses HYSYS COM automation).
- **Custom stream colors in HYSYS require one manual step**: HYSYS COM/XML does not expose per-stream RGB line color properties. If you want color-coded cycles inside HYSYS, open the organized `.hsc` file, select streams by cycle, and use `PFD → Format → Change Stream Color` (takes ~30 seconds without disturbing layout coordinates).
- **PNG rasterization requires Chrome or Edge**: The rendering scripts auto-detect Google Chrome or Microsoft Edge (or use the `CHROME_PATH` environment variable). Pass `--no-png` if you only need `.svg`.

---

## Installation

The repository root follows the standard Agent Skill layout (`SKILL.md` at root) and can be cloned directly into your AI assistant's skills directory.

### 1. Install the Skill

**Antigravity (global skills directory):**
```bash
# Windows (PowerShell)
git clone https://github.com/Redemrtion/PFD-skill.git "$HOME\.gemini\config\skills\process-flowsheet"

# macOS / Linux
git clone https://github.com/Redemrtion/PFD-skill.git ~/.gemini/config/skills/process-flowsheet
```

**Other agents supporting `SKILL.md` (Claude Code, Cursor, etc.):**  
Clone this repository into the tool's `skills/process-flowsheet` directory.

### 2. Prerequisites

- **Node.js ≥ 18**: Runs SVG/PNG rendering and HYSYS XML layout scripts (zero npm dependencies).
- **Python ≥ 3.9 + `lxml`** (required only for `.pptx` / `.vsdx` export):
  ```bash
  pip install -r requirements.txt
  ```
- **Aspen HYSYS on Windows** (required only for organizing `.hsc` files).

---

## Usage

### Option A: Use Naturally Through Your AI Assistant (Recommended)

Once installed, prompt your assistant directly:
- `"Organize the PFD inside D:\work\lng.hsc without modifying the original file: rename streams by cycle, align the heat exchangers, and keep convergence unchanged."`
- `"Draw a flowsheet from the process description below. Show me a PNG preview first, and export editable PPTX and Visio files once I approve."`
- `"Redraw this messy flowsheet image with clean orthogonal routing, standard icons, and no extra text banners."`

### Option B: Run CLI Scripts Directly

```bash
# 1. Print the flowsheet JSON schema
node scripts/flowsheet_renderer.mjs --schema

# 2. Render built-in examples to SVG + 2x HiDPI PNG
node scripts/flowsheet_renderer.mjs --input examples/smr_lng_template.json --out ./out/smr_lng
node scripts/flowsheet_renderer.mjs --input examples/n2_liquefier_d40.json --out ./out/n2_liquefier
node scripts/flowsheet_renderer.mjs --input examples/distillation_pid_dynamic.json --out ./out/column_pid

# 3. Export native editable PowerPoint (.pptx) and Visio (.vsdx)
python scripts/export_pptx_vsdx.py \
  --input examples/smr_lng_template.json \
  --pptx ./out/smr_lng.pptx \
  --vsdx ./out/smr_lng.vsdx
```

Aspen HYSYS `.hsc` reorganization workflow (Windows PowerShell):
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

---

## Repository Structure

```text
PFD-skill/
├── SKILL.md                              # Agent Skill entry (triggers, workflows & self-check gate)
├── README.md                             # Chinese documentation (简体中文)
├── README_en.md                          # English documentation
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
│   ├── smr_lng_template.json             # Example 1: SMR LNG (boxed tags + motor badges)
│   ├── n2_liquefier_d40.json             # Example 2: Nitrogen liquefaction (unboxed + compartmented HX)
│   └── distillation_pid_dynamic.json     # Example 3: Distillation column + dynamic PID controls
└── docs/
    └── assets/                           # Showcase images used in README
```

---

## License

Released under the [MIT License](./LICENSE).
