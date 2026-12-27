# Mneko Releases (`mnemon-dev/mneko-release`)

[English](#english) | [简体中文](#简体中文)

---

<a id="english"></a>

## English

`mnemon-dev/mneko-release` is the official binary distribution repository for **Mneko** — publishing native desktop installers alongside cross-platform headless runtime bundles for **DeepSeek Harness (DSH)** and standalone CLI workflows.

> **Releases & Downloads:** [github.com/mnemon-dev/mneko-release/releases](https://github.com/mnemon-dev/mneko-release/releases)

### Release Assets

The [latest release](https://github.com/mnemon-dev/mneko-release/releases/latest) includes six installers, six headless runtimes and a SHA-256 manifest.

| Asset | Platform / Architecture | Description |
| :--- | :--- | :--- |
| `Mneko-<version>-darwin-arm64.dmg` | macOS (Apple Silicon `arm64`) | Native Tauri v2 desktop application installer (menu bar & spatial companion app + bundled local runtime) |
| `Mneko-<version>-darwin-amd64.dmg` | macOS (Intel) | Desktop installer |
| `Mneko-<version>-windows-<arch>-setup.exe` | Windows (`amd64`, `arm64`) | Per-user installer |
| `Mneko-<version>-linux-<arch>.AppImage` | Linux (`amd64`, `arm64`) | Desktop AppImage |
| `mneko-runtime-<version>-darwin-arm64.tar.gz` | macOS (`arm64`) | Headless runtime bundle for DSH & CLI |
| `mneko-runtime-<version>-darwin-amd64.tar.gz` | macOS (`x86_64`) | Headless runtime bundle for DSH & CLI |
| `mneko-runtime-<version>-linux-arm64.tar.gz` | Linux (`arm64`) | Headless runtime bundle for DSH & CLI |
| `mneko-runtime-<version>-linux-amd64.tar.gz` | Linux (`x86_64`) | Headless runtime bundle for DSH & CLI |
| `mneko-runtime-<version>-windows-arm64.tar.gz` | Windows (`arm64`) | Headless runtime bundle for DSH & CLI |
| `mneko-runtime-<version>-windows-amd64.tar.gz` | Windows (`x86_64`) | Headless runtime bundle for DSH & CLI |
| `checksums.txt` | All platforms | Sorted `<sha256>  <filename>` manifest covering every release artifact |

#### Headless Runtime Archive Layout

All `mneko-runtime-<version>-<os>-<arch>.tar.gz` packages are standard POSIX `ustar` `.tar.gz` archives:

- **macOS & Linux (`darwin`, `linux`)**:
  - `bin/mnekod` — 3-in-1 local Mneko service with embedded web UI and multicall CLI dispatch
  - `bin/mneko-node` — Node.js for the built-in Pi agent. Keep it alongside the daemon.
  - `bin/mneko` — symlink to `mnekod` (agent memory & View CLI)
  - `bin/mnekoctl` — symlink to `mnekod` (daemon lifecycle & control CLI)
  - `bin/mnemon-index` — local full-text & passage indexing engine
  - `bin/mnemon-horizon` — local structured memory & synthesis engine
- **Windows (`windows`)**:
  - `bin/mnekod.exe` — 3-in-1 multicall binary (`mnekod`, `mneko`, `mnekoctl`; installers link or copy `mneko.exe` and `mnekoctl.exe` on unpack to keep downloads compact)
  - `bin/mneko-node.exe` — Node.js for the built-in Pi agent. Keep it alongside the daemon.
  - `bin/mnemon-index.exe` — local indexing engine
  - `bin/mnemon-horizon.exe` — local structured memory engine

### Quick Install

#### 1. Via DeepSeek Harness (`dsh-mnemon` / `dsh-mneko`)

If you use **DeepSeek Harness** with `dsh-mnemon` or the [`dsh-mneko`](https://github.com/Grivn/dsh-mneko) companion plugin (`1.0.0`):

1. Open **Memory System → Mneko** in DeepSeek Harness and enable **Use Mneko in DSH**.
2. If Mneko is not yet installed locally, click **Install & Start Local Runtime**.
3. `dsh-mneko` automatically fetches `checksums.txt` and the matching `mneko-runtime-<version>-<os>-<arch>.tar.gz` bundle from this repository, verifies the SHA-256 checksum before unpacking into `~/.mneko/bin/`, and launches `mnekod` on `127.0.0.1`.

#### 2. Standalone Desktop App (macOS Apple Silicon)

1. Download `Mneko-v1.0.3-darwin-arm64.dmg` (and `checksums.txt`) from [Releases](https://github.com/mnemon-dev/mneko-release/releases).
2. Verify the SHA-256 digest (see below), open the `.dmg`, drag **Mneko.app** into `/Applications`, and launch it.

#### 3. Via npm (`@mnemon-dev/mneko`)

```sh
npm install --global @mnemon-dev/mneko
mneko --help
mnekoctl --help

# Update an existing npm installation in place:
mneko update
```

#### 4. Manual CLI / Headless Runtime Setup

```sh
VERSION="v1.0.3"
OS="darwin"    # darwin | linux
ARCH="arm64"   # arm64  | amd64
ARCHIVE="mneko-runtime-${VERSION}-${OS}-${ARCH}.tar.gz"
BASE_URL="https://github.com/mnemon-dev/mneko-release/releases/download/${VERSION}"

curl -fsSLO "${BASE_URL}/checksums.txt"
curl -fsSLO "${BASE_URL}/${ARCHIVE}"

# Verify SHA-256 before extracting
grep "  ${ARCHIVE}\$" checksums.txt | shasum -a 256 -c -

mkdir -p ~/.mneko
tar -xzf "${ARCHIVE}" -C ~/.mneko
export PATH="$HOME/.mneko/bin:$PATH"

mneko --help
```

### SHA-256 Verification

Always verify downloaded installers and runtime archives against `checksums.txt` prior to execution:

- **macOS**:
  ```sh
  shasum -a 256 -c --ignore-missing checksums.txt
  ```
- **Linux**:
  ```sh
  sha256sum -c --ignore-missing checksums.txt
  ```
- **Windows (PowerShell)**:
  ```powershell
  $hash = (Get-FileHash .\mneko-runtime-v1.0.3-windows-amd64.tar.gz -Algorithm SHA256).Hash.ToLower()
  Select-String -Path .\checksums.txt -Pattern "^$hash  mneko-runtime-v1.0.3-windows-amd64\.tar\.gz$"
  ```

### Open-Source Engine Attribution

Mneko pairs its closed-source desktop shell, embedded UI, and `mnekod` service with official open-source Rust storage and memory engines developed by Mnemon:

- **[`mnemon-dev/index-rs`](https://github.com/mnemon-dev/index-rs)** (`mnemon-index` v1.1.0) — high-performance local passage and session indexer.
- **[`mnemon-dev/horizon-rs`](https://github.com/mnemon-dev/horizon-rs)** (`mnemon-horizon` v1.1.0) — local View synthesis and structured memory store.

Each bundled `mnemon-index` and `mnemon-horizon` executable is verified against its upstream release SHA-256 digest during release packaging. Source code and open-source licenses for both engines are available in their respective repositories.

---

<a id="简体中文"></a>

## 简体中文

`mnemon-dev/mneko-release` 是 **Mneko** 的官方二进制分发仓库，统一发布桌面客户端安装包，以及面向 **DeepSeek Harness (DSH)** 与命令行场景的跨平台无头运行时（Headless Runtime）压缩包。

> **版本发布与下载页：** [github.com/mnemon-dev/mneko-release/releases](https://github.com/mnemon-dev/mneko-release/releases)

### 发布产物列表

[最新正式版](https://github.com/mnemon-dev/mneko-release/releases/latest) 包含六个桌面安装包、六个无头运行时压缩包和一份 SHA-256 校验清单。

| 文件名 | 平台 / 架构 | 说明 |
| :--- | :--- | :--- |
| `Mneko-<version>-darwin-arm64.dmg` | macOS (Apple Silicon `arm64`) | Tauri v2 原生桌面端安装包（内置菜单栏伴侣界面与本地运行时） |
| `Mneko-<version>-darwin-amd64.dmg` | macOS (Intel) | 桌面端安装包 |
| `Mneko-<version>-windows-<arch>-setup.exe` | Windows (`amd64`, `arm64`) | 当前用户安装包 |
| `Mneko-<version>-linux-<arch>.AppImage` | Linux (`amd64`, `arm64`) | 桌面端 AppImage |
| `mneko-runtime-<version>-darwin-arm64.tar.gz` | macOS (`arm64`) | 面向 DSH 与 CLI 的无头运行时包 |
| `mneko-runtime-<version>-darwin-amd64.tar.gz` | macOS (`x86_64`) | 面向 DSH 与 CLI 的无头运行时包 |
| `mneko-runtime-<version>-linux-arm64.tar.gz` | Linux (`arm64`) | 面向 DSH 与 CLI 的无头运行时包 |
| `mneko-runtime-<version>-linux-amd64.tar.gz` | Linux (`x86_64`) | 面向 DSH 与 CLI 的无头运行时包 |
| `mneko-runtime-<version>-windows-arm64.tar.gz` | Windows (`arm64`) | 面向 DSH 与 CLI 的无头运行时包 |
| `mneko-runtime-<version>-windows-amd64.tar.gz` | Windows (`x86_64`) | 面向 DSH 与 CLI 的无头运行时包 |
| `checksums.txt` | 全平台 | 按文件名排序的 `<sha256>  <filename>` 完整性校验清单 |

#### 运行时归档内部结构

所有 `mneko-runtime-<version>-<os>-<arch>.tar.gz` 均为标准 POSIX `ustar` `.tar.gz` 归档：

- **macOS 与 Linux (`darwin`, `linux`)**：
  - `bin/mnekod` — 三合一本机守护服务（内置内存加密 Web UI 与多入口 CLI 分发）
  - `bin/mneko-node` — 内置 Pi 使用的 Node.js 运行时，请与守护进程放在同一目录
  - `bin/mneko` — 指向 `mnekod` 的符号链接（Agent 记忆与 View 命令行工具）
  - `bin/mnekoctl` — 指向 `mnekod` 的符号链接（守护进程生命周期与控制工具）
  - `bin/mnemon-index` — 本地全文与片段检索引擎
  - `bin/mnemon-horizon` — 本地结构化记忆与综合引擎
- **Windows (`windows`)**：
  - `bin/mnekod.exe` — 三合一可执行程序（安装器在解包时自动通过硬链接或复制生成 `mneko.exe` 与 `mnekoctl.exe`，以保持下载包紧凑）
  - `bin/mneko-node.exe` — 内置 Pi 使用的 Node.js 运行时，请与守护进程放在同一目录
  - `bin/mnemon-index.exe` — 本地检索引擎
  - `bin/mnemon-horizon.exe` — 本地结构化记忆引擎

### 快速安装

#### 1. 通过 DeepSeek Harness (`dsh-mnemon` / `dsh-mneko`) 一键安装

在集成了 `dsh-mnemon` 或 [`dsh-mneko`](https://github.com/Grivn/dsh-mneko)（`1.0.0`）插件的 **DeepSeek Harness** 中：

1. 打开 **「记忆系统 → Mneko」** 页面并开启 **「在 DSH 中使用 Mneko」**。
2. 若本机尚未安装 Mneko，点击 **「一键下载并启动本机运行时」**（或侧栏中的安装按钮）。
3. `dsh-mneko` 将自动从本仓库下载 `checksums.txt` 与对应平台的 `mneko-runtime-<version>-<os>-<arch>.tar.gz`，在解包前完成 SHA-256 严格校验，安装至 `~/.mneko/bin/` 并自动拉起本机 `127.0.0.1` 上的 `mnekod` 服务。

#### 2. 独立桌面客户端（macOS Apple Silicon）

1. 前往 [Releases](https://github.com/mnemon-dev/mneko-release/releases) 下载 `Mneko-v1.0.3-darwin-arm64.dmg`（及 `checksums.txt`）。
2. 完成 SHA-256 校验后打开 `.dmg`，将 **Mneko.app** 拖入 `/Applications` 即可启动使用。

#### 3. 通过 npm 全局安装 (`@mnemon-dev/mneko`)

```sh
npm install --global @mnemon-dev/mneko
mneko --help
mnekoctl --help

# 原地升级已安装的 npm 版本：
mneko update
```

#### 4. 命令行手动安装无头运行时

```sh
VERSION="v1.0.3"
OS="darwin"    # darwin | linux
ARCH="arm64"   # arm64  | amd64
ARCHIVE="mneko-runtime-${VERSION}-${OS}-${ARCH}.tar.gz"
BASE_URL="https://github.com/mnemon-dev/mneko-release/releases/download/${VERSION}"

curl -fsSLO "${BASE_URL}/checksums.txt"
curl -fsSLO "${BASE_URL}/${ARCHIVE}"

# 解包前校验 SHA-256 摘要
grep "  ${ARCHIVE}\$" checksums.txt | shasum -a 256 -c -

mkdir -p ~/.mneko
tar -xzf "${ARCHIVE}" -C ~/.mneko
export PATH="$HOME/.mneko/bin:$PATH"

mneko --help
```

### SHA-256 完整性校验

建议在运行安装包或解包运行时前，使用 `checksums.txt` 校验文件完整性：

- **macOS**：
  ```sh
  shasum -a 256 -c --ignore-missing checksums.txt
  ```
- **Linux**：
  ```sh
  sha256sum -c --ignore-missing checksums.txt
  ```
- **Windows (PowerShell)**：
  ```powershell
  $hash = (Get-FileHash .\mneko-runtime-v1.0.3-windows-amd64.tar.gz -Algorithm SHA256).Hash.ToLower()
  Select-String -Path .\checksums.txt -Pattern "^$hash  mneko-runtime-v1.0.3-windows-amd64\.tar\.gz$"
  ```

### 开源引擎致谢与说明

Mneko 将闭源桌面外壳、内嵌 UI 及 `mnekod` 服务与 Mnemon 官方开源的 Rust 存储及记忆引擎组合分发：

- **[`mnemon-dev/index-rs`](https://github.com/mnemon-dev/index-rs)**（`mnemon-index` v1.1.0）— 高性能本地会话与原文片段索引引擎。
- **[`mnemon-dev/horizon-rs`](https://github.com/mnemon-dev/horizon-rs)**（`mnemon-horizon` v1.1.0）— 本地 View 综合与结构化记忆存储引擎。

归档中随附的 `mnemon-index` 与 `mnemon-horizon` 二进制在打包构建阶段均经过上游发布版 SHA-256 固定摘要校验；两款开源引擎的源代码与开源许可证请参阅各自仓库。
