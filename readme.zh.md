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

```text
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
npm run build                                     # 类型检查 + Vite 打包（桌面端前端，验证可编译)
npm run build:web                                 # 构建官网静态站点到 dist-web/
```

### 网页嵌入 SDK（`kurocat-embed.js`）的构建与测试

KuroCat 可以通过一行 `<script>` 嵌入第三方网页（见 [docs/embed.md](./docs/embed.md)）。该 SDK 与桌面端共用同一套引擎源码，但单独打包成一个自包含的单文件，**不依赖 Tauri / Rust**，因此只需 Node 环境即可构建和测试。

**1. 构建（无需安装额外依赖，`npm install` 已足够）**

```bash
npm run build:embed
```

执行链路：`tsc` 类型检查 → `vite build --config vite.embed.config.ts`（IIFE 单文件，CSS 与 three.js 全部内联）→ `scripts/postbuild-embed.mjs`（生成 npm 包清单）。成功后输出：

```text
[embed] kurocat-embed.js  1556.1 KB (single file: CSS + 3D engine inlined)
[embed] package.json     kurocat-embed@5.1.3
```

产物在 `dist-embed/`：`kurocat-embed.js`、`package.json`、`README.md`、`LICENSE`，整个目录可直接 `npm publish`。

> 默认 `KuroCat.version` 为 `dev`；发布时通过环境变量写入真实版本号，与 `package.json` 保持一致：
>
> ```bash
> KUROCAT_EMBED_VERSION=$(node -p "require('./package.json').version") npm run build:embed
> ```

**2. 本地测试（浏览器实测）**

仓库自带一个全功能演示页 `embed-demo/index.html`，它通过真实的 `<script src="./kurocat-embed.js">` 加载**构建产物**（与第三方站点的使用方式完全一致）。页面只有一个 `<div id="kurocat">` 和一行 `new KuroCat({...})`——**没有任何按钮**，所有设置（皮肤切换、透明 / 项圈 / 耳机、拖动 / 360° 旋转 / 声音 / 隐私模式、3D/2D 切换、65%/108 键盘、9 个表情动作、销毁实例）都在 **SDK 内置的右键菜单**里：在小猫上单击右键即可打开，菜单语言自动跟随页面（中 / 英），<kbd>Esc</kbd> 或点击菜单外任意处关闭，支持悬停展开与方向键 + 回车操作。拖动时把猫推向浏览器左右边缘，它会像桌面端一样**贴边躲藏（Edge-Peek）**，悬停探头、拖离取消。要关闭菜单传 `contextMenu: false`，关闭贴边传 `edgePeek: false`，详见 [Web Embed 文档](./docs/embed.md)。

用 Vite 开发服务器直接预览（推荐，复用桌面的 `npm run dev`）：

```bash
npm run build:embed     # 先构建，演示页读取的是 dist-embed/ 下的产物
npm run dev             # Vite 监听 http://localhost:1420
# 浏览器打开 http://localhost:1420/embed-demo/
```

> 开发服务器返回的是未压缩的脚本（约 7 MB），仅用于功能验证。要测**正式体积与缓存行为**，请用任意静态服务器指向仓库根目录，例如 `python3 -m http.server 4173` 后打开 <http://127.0.0.1:4173/embed-demo/>。

验证要点：页面底部日志应依次出现 `mounted — skins available: …` 与 `ready — engine=3d, version=…`；在页面上敲键盘猫爪会敲键、鼠标在猫头上来回滑动会眯眼呼噜、点击鼻子/下巴/尾巴会分别触发 `tap zone: nose / chin / tail`。浏览器控制台应**无任何报错**。

**3. 验证 npm 包内容（无需真的发布）**

```bash
cd dist-embed && npm pack --dry-run
# 期望：name: kurocat-embed · version: 5.1.3 · total files: 4 · package size ≈ 750 kB
```

**4. 模拟第三方站点安装**

```bash
npm init -y && npm install ../dist-embed     # 在任意空目录中，以本地路径安装刚构建的包
```

然后在 HTML 中用 `<script src="node_modules/kurocat-embed/kurocat-embed.js"></script>` 引入并 `new KuroCat({ target: '#kurocat' })`，即可确认包的 `main` / `files` 字段正确。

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
| `npm run build:embed` | 构建网页嵌入 SDK 单文件 `dist-embed/kurocat-embed.js`（详见《测试与代码检查》） |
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

<details>
<summary><b>7. <code>npm run build:embed</code> 报 <code>tsc</code> 错误，但桌面端能正常启动</b></summary>

`build:embed` 的第一步是全量 `tsc`，而 `tauri:dev` 不做类型检查，所以类型错误只会在构建嵌入包时暴露。先单独运行 `npx tsc --noEmit` 定位并修复。常见原因是 `src/embedEntry.ts` 或其引用的引擎文件被改动后出现类型不匹配。

</details>

<details>
<summary><b>8. 嵌入页里 <code>KuroCat is not a constructor</code></b></summary>

说明加载到的不是最新构建的 `kurocat-embed.js`（浏览器缓存了旧版本）。对 `<script src>` 的 URL 追加查询参数（如 `kurocat-embed.js?v=5.1.3`）强制刷新，或清空站点缓存后重试。构建产物的正确形态是 `window.KuroCat` **直接就是类**，可用 `typeof KuroCat === 'function'` 快速自检。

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
