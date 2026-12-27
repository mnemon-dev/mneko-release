# Mneko Runtime & CLI (`@mnemon-dev/mneko`)

This package installs the native **Mneko** headless runtime and CLIs (`mneko`, `mnekod`, `mnekoctl`), bundled with verified standalone database engines (`mnemon-index` and `mnemon-horizon`). The built-in Pi agent uses the bundled `mneko-node` executable. The CLI supports x86-64 and ARM64 on macOS, Linux, and Windows with Node.js 20 or newer.

本包安装原生 **Mneko** 本地无头运行时与命令行工具（`mneko`、`mnekod`、`mnekoctl`），并随附经过 SHA-256 校验的独立数据库引擎（`mnemon-index` 与 `mnemon-horizon`）。内置 Pi 使用随包提供的 `mneko-node`。命令行工具支持 macOS、Linux 和 Windows 的 x86-64 与 ARM64 架构，需要 Node.js 20 或更高版本。

```bash
npm install --global @mnemon-dev/mneko
mneko --help
mnekoctl --help
```

Run `mneko update` to update an npm installation in place. Existing `~/.mneko` state, configuration, and memory stores remain intact.

通过 npm 安装后可运行 `mneko update` 原地更新，现有的 `~/.mneko` 配置与本地记忆数据保持不变。

[Releases & Documentation](https://github.com/mnemon-dev/mneko-release#readme)
