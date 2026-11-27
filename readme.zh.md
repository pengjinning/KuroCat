# 🐈‍⬛ KuroCat 本地启动步骤

源码运行、调试与打包的完整操作指南（macOS · Windows · Linux）。

[← 返回主 README](./README.md) · [English](./README.en.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md)

> 本文面向**从源码运行**的开发者。只想使用桌宠请直接下载安装包：<https://kurocat.org/download/> 或 `brew install --cask qianyiai/tap/kurocat`。

---

## ⚡ 快速开始（三步）

```bash
git clone https://github.com/qianyiai/KuroCat.git
cd KuroCat
npm install
npm run tauri:dev     # 启动 Mac / Windows / Linux 桌面客户端（热更新）
```

首次启动 Rust 会全量编译，耗时数分钟属正常现象；构建完成后桌面上会出现戴着透明置顶窗口的小黑猫。

---

## 📋 环境要求

| 依赖 | 版本要求 | 说明 |
| --- | --- | --- |
| Node.js | 18+（CI 使用 22） | 前端 Vite + TypeScript 构建 |
| Rust | stable（`cargo` / `rustc`） | Tauri v2 后端，edition 2021 |
| macOS | 10.15 Catalina+ | 需安装 Xcode Command Line Tools |
| Windows | 10 / 11（Win7 需专用绿包） | 需安装 MSVC 生成工具 + WebView2 Runtime |
| Linux | glibc ≥ 2.34（Ubuntu 22.04+ / Debian 12+） | 需安装 webkit2gtk 4.1 等系统库 |

环境自检：

```bash
node -v && npm -v && cargo -V && rustc -V
```

---

## 🍎 macOS 启动（详细步骤）

### 1. 安装前置工具

```bash
xcode-select --install                 # 若已装过会提示 already installed
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh   # 安装 Rust
node -v                                # 确认 Node 18+，未安装可用 nvm / Homebrew
```

### 2. 安装前端依赖

```bash
npm install        # 追求可复现安装可用 npm ci
```

### 3. 启动桌面客户端

```bash
npm run tauri:dev
```

执行链路：Tauri 先运行 `npm run dev` 拉起 Vite（`http://localhost:1420`），再以 `cargo run` 编译并启动 `src-tauri/target/debug/KuroCat`。

### 4. 实测参考（Apple Silicon M1–M4，macOS）

| 环节 | 实测结果 |
| --- | --- |
| `npm install` | 26 个包，约 6 秒 |
| Vite 启动 | 约 0.6 秒，端口 1420 |
| Rust 首次编译 | 约 52 秒（增量编译约 0.3 秒） |
| 运行进程 | `target/debug/KuroCat`，CPU ≈ 7–9% |
| MCP HTTP 端口 | `127.0.0.1:27420` 已监听 |

> 编译期出现 `game_detect.rs` 中 Windows 专用函数「never used」、`CFStringCreateWithBytes` 重复声明签名不一致等 warning 属跨平台既有告警，不影响运行。

### 5. 授予键鼠权限（关键）

窗口是**透明、无边框、置顶、不抢焦点**的，所以看不到常规窗口属正常现象。

要让小猫响应全局键鼠、输密码时自动闭眼，需在「系统设置 → 隐私与安全性」中为 KuroCat 勾选：

- **辅助功能（Accessibility）**
- **输入监控（Input Monitoring）**

开发模式下被授权的是二进制本体，路径为：

```
<仓库目录>/src-tauri/target/debug/KuroCat
```

> ⚠️ debug 二进制每次重新编译后哈希都会变化（ad hoc 签名绑定二进制哈希），macOS 会把它当成「新 App」从而失效。若授权后键鼠仍无反应：在列表中点 `-` 移除，再用 `+` 重新添加当前二进制的路径。
>
> 需要长期使用或验证正式版行为时，改用 `npm run tauri:build` 生成 `.app`，再 `open src-tauri/target/release/bundle/macos/KuroCat.app` 启动，权限更稳定。

### 6. 启动后验证

```bash
# 进程是否存活
ps -ax -o pid,command | grep "target/debug/KuroCat" | grep -v grep

# 前端 dev server（期望 200）
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:1420/

# MCP HTTP 服务（期望 405，表示服务在线而非 000 拒绝）
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:27420/mcp
```

右键点击小猫可打开菜单（切换皮肤 / 缩放 / 开启 MCP / 复制 OBS 透明源地址等）。

---

## 🪟 Windows 启动

1. 安装 **Node.js 18+**、**Rust（stable-x86_64-pc-windows-msvc）**、**Microsoft C++ 生成工具**（含 Windows SDK）。
2. 确认系统已具备 **WebView2 Runtime**（Win11 内置；Win10 缺失时安装 [MicrosoftEdgeWebview2Setup.exe](https://go.microsoft.com/fwlink/p/?LinkId=2124703)）。
3. 在仓库目录执行：

```powershell
npm install
npm run tauri:dev
```

构建产物为 `src-tauri\target\debug\KuroCat.exe`。若需捕获管理员权限窗口的键鼠，右键托盘选择「以管理员身份重启」。

---

## 🐧 Linux 启动

```bash
sudo apt-get update
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev \
  librsvg2-dev patchelf
npm install
npm run tauri:dev
```

- Wayland 环境下自动回退 `evdev` 捕获键鼠；X11 使用 `XRecord`（免 root）。
- 要求 `glibc >= 2.34`，暂不支持 `glibc 2.31` 的银河麒麟 V10 SP1。

---

## 🧪 测试与代码检查

```bash
cargo test --manifest-path src-tauri/Cargo.toml   # Rust 单元测试（与 CI 一致）
npx tsc --noEmit                                  # 前端类型检查
```

---

## 📦 生产构建

```bash
npm run tauri:build
```

| 平台 | 常用命令 | 产物路径 |
| --- | --- | --- |
| macOS（本机架构） | `npm run tauri:build` | `src-tauri/target/release/bundle/macos/KuroCat.app`、`bundle/dmg/*.dmg` |
| macOS（Intel + Apple Silicon 通用包） | `npm run tauri -- build --target universal-apple-darwin --bundles app` | `src-tauri/target/universal-apple-darwin/release/bundle/macos/KuroCat.app` |
| Windows | `npm run tauri -- build --bundles nsis` | `src-tauri/target/release/bundle/nsis/*.exe` |
| Linux | `npm run tauri -- build --bundles deb` | `src-tauri/target/release/bundle/deb/*.deb` |

通用包需要先添加目标架构：

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
```

**macOS 签名（可选但推荐）**：用同一张证书签名后，用户覆盖升级不会丢失「辅助功能 / 输入监控」授权；未配置时回退 ad hoc 签名，升级后需重新授权。

```bash
scripts/macos-codesign.sh create-cert /path/outside/repo/kurocat-signing
scripts/macos-codesign.sh sign src-tauri/target/release/bundle/macos/KuroCat.app
```

---

## 🛠️ 命令速查

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 只启动 Vite 前端（浏览器调试：`http://localhost:1420`） |
| `npm run tauri:dev` | **启动桌面客户端（开发模式，热更新）** |
| `npm run tauri:build` | 编译 Release 安装包 |
| `npm run build` | `tsc` 类型检查 + Vite 打包到 `dist/` |
| `npm run build:web` | 构建官网静态站点 |
| `npm run build:android-web` | 构建 Android 内嵌 Web 资源 |
| `npm run preview` | 预览 `dist/` 构建结果 |
| `npm run tauri -- <args>` | 直接透传 Tauri CLI 参数 |

---

## 🚑 常见问题

<details>
<summary><b>1. 启动报 <code>Port 1420 is already in use</code></b></summary>

`vite.config.ts` 中 `port: 1420` + `strictPort: true`，端口被占用会直接失败而不会自动换端口。找出并结束占用进程：

```bash
lsof -nP -iTCP:1420 -sTCP:LISTEN
lsof -t -iTCP:1420 -sTCP:LISTEN | xargs kill
```

</details>

<details>
<summary><b>2. macOS 报 <code>xcrun: error: invalid active developer path</code></b></summary>

```bash
xcode-select --install
```

</details>

<details>
<summary><b>3. Rust 依赖下载慢 / 卡在 <code>Updating crates.io index</code></b></summary>

在 `~/.cargo/config.toml` 配置镜像（本项目日志中即使用 rsproxy）：

```toml
[source.crates-io]
replace-with = "rsproxy-sparse"

[source.rsproxy-sparse]
registry = "sparse+https://rsproxy.cn/index/"
```

</details>

<details>
<summary><b>4. 启动成功但桌面上看不到小猫</b></summary>

- 窗口为透明置顶无边框窗口，默认出现在主屏右下区域附近，可按住鼠标拖动。
- 首次加载 3D 模型与贴图需要数秒；若开游戏全屏或「仅 OBS 显示」模式可能被隐藏，右键托盘菜单检查。
- 多显示器环境中窗口可能被固定在其他工作区，可用托盘菜单重置位置。

</details>

<details>
<summary><b>5. 敲键盘小猫不动</b></summary>

未授予「辅助功能」与「输入监控」权限，或重新编译后权限失效。见上文《授予键鼠权限》。若使用 Karabiner-Elements 等重映射工具，确认二者可共存（KuroCat 已做兼容）。

</details>

<details>
<summary><b>6. Windows 提示缺少 WebView2</b></summary>

安装微软官方引导程序 [MicrosoftEdgeWebview2Setup.exe](https://go.microsoft.com/fwlink/p/?LinkId=2124703)；Win7 请改用内置 WebView2 109 的离线绿包。

</details>

---

## 🧹 停止与清理

```bash
# 停止客户端（结束后台 dev 进程树）
kill <KuroCat-PID>

# 或按端口清理整个开发进程（含 Vite）
lsof -t -iTCP:1420 -sTCP:LISTEN | xargs kill

# 清理构建产物后重新编译
rm -rf dist src-tauri/target
```

Vite 监听前端源码（`src/` 等），Rust 监听 `src-tauri/`，修改后自动重载；`src-tauri` 已被 Vite 的 watch 忽略，避免重复触发。
