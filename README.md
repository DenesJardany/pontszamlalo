# Pontszámláló

[![License: DJ-NCSA v1.0.0](https://img.shields.io/badge/License-DJ--NCSA%20v1.0.0-blue.svg)](https://github.com/DenesJardany/license/blob/v1.0.0/LICENSE)

Standalone Hungarian tabletop score-counter web app with a warm wood-panel scoreboard design and per-device automatic saving.

## Usage

Open `index.html` directly in any modern browser (`file://`) — no build step or server required.

## Features

- **Starts with 2 players**, with the ability to add or remove players anytime (with Undo support).
- **Add, subtract, and type points:** quick `-5`, `-1`, `+1`, `+5` buttons, custom numeric add/subtract entry, and click-to-edit exact score input.
- **Inline editable names** directly on each player plaque.
- **Unique color per player** from a 12-color tabletop palette (plus dynamic unique colors beyond 12) with color swapping so no two players share a color.
- **Wood-panel scoreboard backdrop** with switchable **Világos tölgy** (Light Oak) and **Sötét dió** (Dark Walnut) themes.
- **Per-device persistence:** automatically saves players, scores, names, colors, history, and theme locally on each device (`localStorage` + `IndexedDB` mirror + cross-tab sync), plus JSON export/import and device reset controls.

## License

This project is licensed under the **Denes Jardany Non-Commercial Source-Available License (`DJ-NCSA v1.0.0`)** — see the [LICENSE](LICENSE) file and the [canonical license repository](https://github.com/DenesJardany/license/blob/v1.0.0/LICENSE) for full terms.

- Free for personal, academic, research, and non-profit educational use (with attribution & share-alike).
- Commercial use requires a separate written license from [Denes Jardany](mailto:denes.jardany@gmail.com).
