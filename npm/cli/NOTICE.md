# Mneko Binary Distribution & Open-Source Engine Notice

## Mneko (`mnekod`, `mneko`, `mnekoctl`, and Embedded UI)

Copyright (c) 2026 Grivn and Mnemon contributors. All rights reserved.

The Mneko service executable (`mnekod`), multicall command-line interfaces (`mneko`, `mnekoctl`), and embedded web user interface are proprietary closed-source software distributed solely in compiled binary form. Reverse engineering, decompilation, redistribution of modified binaries, or extraction of embedded assets is prohibited except to the extent expressly permitted by applicable law.

## Bundled Standalone Open-Source Database Engines

For convenience, platform runtime packages aggregate unmodified standalone release executables of the following independent open-source database engines, which `mnekod` invokes as separate out-of-process programs over standard CLI / stdio / HTTP interfaces:

- **`mnemon-index`** ([`mnemon-dev/index-rs`](https://github.com/mnemon-dev/index-rs)) — Licensed under the GNU General Public License v3.0 (`GPL-3.0-only`). Full source code and license text are available at https://github.com/mnemon-dev/index-rs.
- **`mnemon-horizon`** ([`mnemon-dev/horizon-rs`](https://github.com/mnemon-dev/horizon-rs)) — Licensed under the GNU General Public License v3.0 (`GPL-3.0-only`). Full source code and license text are available at https://github.com/mnemon-dev/horizon-rs.
