# KuroCat Web Embed — 把小黑猫嵌入任意网页

> 一行 `<script>`，把 **KuroCat 3D / 2D 打字小黑猫** 嵌入你自己的网站、博客、文档站或 Web 应用。
> 猫会响应**整页的键盘与鼠标**，可以摸头呼噜、点鼻子打喷嚏、切换 7 款皮肤，并且**桌面端功能完全不受影响**。

[English](./embed.en.md) · [在线试玩](https://kurocat.org/) · [问题反馈](https://github.com/qianyiai/KuroCat/issues)

---

## 🚀 快速开始（CDN，无需构建）

```html
<!-- 1. 放一个容器，尺寸由你决定 -->
<div id="kurocat" style="width:100%;height:360px"></div>

<!-- 2. 引入单文件脚本（已内联 CSS 与 3D 引擎，无任何外部依赖） -->
<script src="https://kurocat.org/embed/kurocat-embed.js"></script>

<!-- 3. 挂载 -->
<script>
  const cat = new KuroCat({ target: '#kurocat' });
  cat.on.ready(() => console.log('KuroCat ready, engine =', cat.currentMode));
</script>
```

就这么简单。脚本会自动把样式注入一次，并在容器内创建 2D / 3D 两块画布。

---

## 📦 通过 npm 使用

```bash
npm install kurocat-embed
```

包内只有一个文件，适合用 `<script>`、 bundler 或 `<link>` 任一方式引入：

```ts
// 作为全局脚本（推荐，与 CDN 完全一致）
// <script src="node_modules/kurocat-embed/kurocat-embed.js"></script>
declare const KuroCat: typeof import('kurocat-embed').KuroCatEmbed;
const cat = new KuroCat({ target: '#kurocat' });
```

> 包的 `main` / `browser` 字段都指向 `kurocat-embed.js`。它是 **IIFE** 格式，加载后挂载 `window.KuroCat`，因此适合直接用 `<script>` 标签引入；用 bundler 时也请通过 `<script>` 或 `import 'kurocat-embed'` 的**副作用导入**方式加载，而不是 `import { KuroCat } from …`。

---

## ⚙️ 配置项 `new KuroCat(options)`

| 选项 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `target` | `string \| HTMLElement` | `#kurocat` | 容器（CSS 选择器或元素）。不存在时自动在 `body` 末尾创建。 |
| `mode` | `'3d' \| '2d'` | `'3d'` | 渲染引擎。`'3d'` 会按需加载 WebGL，**不可用时自动回退 2D** 并触发 `on.fallback`。 |
| `skin` | `string` | `'black'` | 内置皮肤 id，见 [`KuroCat.skins`](#-皮肤)。 |
| `skinConfig` | `CatSkinConfig` | — | 自定义皮肤（与桌面端 MCP「AI 捏猫」同一套 schema），优先级高于 `skin`。 |
| `layout` | `'65' \| '108'` | `'65'` | 键盘配列。 |
| `orientation` | `'cat' \| 'viewer'` | `'cat'` | 键盘朝向：面向猫咪 / 面向观众。 |
| `listenGlobalInput` | `boolean` | `true` | 监听 `window` 上的键鼠事件，让猫响应**整个页面**。设为 `false` 则只响应容器内的指针，键盘需用 `keyEvent()` 手动转发。 |
| `keyBubbles` | `boolean` | `true` | 按键气泡。 |
| `sound` | `boolean` | `true` | 呼噜声 / 打字音效（受浏览器自动播放策略约束，首次用户交互后才会出声）。 |
| `tailMode` | `'smart' \| 'custom' \| 'edge' \| 'off'` | `'smart'` | 尾巴拍键模式。 |
| `tailKeys` | `string[]` | `['enter','space','bs','esc']` | `tailMode: 'custom'` 时尾巴负责的键 id。 |
| `collar` | `'none' \| 'red' \| 'blue' \| 'pink' \| 'green'` | `'none'` | **3D 专用**：项圈铃铛颜色。 |
| `headphones` | `boolean` | `false` | **3D 专用**：电竞耳机。 |
| `scale` | `number` | `1` | 渲染缩放，范围 `0.2 – 1.5`。 |
| `fpsCap` | `0 \| 30 \| 60` | `0` | 帧率上限，`0` = 自适应（闲置时自动降频省电）。 |
| `privacyMode` | `boolean` | `false` | 隐私模式：闭眼、不显示任何按键。 |
| `className` | `string` | — | 追加到容器上的额外 class，方便宿主自定义样式。 |

> **键盘安全边界**：当事件目标是 `<input>` / `<textarea>` / `<select>` / `contentEditable`，或按下了 `Ctrl` / `⌘` / `Alt` 组合键时，SDK **不会**消费按键——用户的输入框永远不会被猫干扰。

---

## 🎨 皮肤

```js
KuroCat.skins; // ['black', 'ragdoll', 'dafeiyu', 'orange-tabby', 'calico', 'tuxedo', 'siamese']
```

| id | 名称 | 说明 |
| --- | --- | --- |
| `black` | 小黑猫 | 经典默认 |
| `ragdoll` | 布偶猫 | |
| `orange-tabby` | 大橘猫 | |
| `calico` | 三花猫 | |
| `tuxedo` | 奶牛猫 | |
| `siamese` | 暹罗猫 | |
| `dafeiyu` | 🐳 大肥鱼（鲸鱼娘） | **仅 2D**。选中时自动切到 2D 引擎。 |

也可以传 `skinConfig` 使用自定义皮肤（与 MCP「AI 捏猫」输出一致）。

---

## 🧰 实例 API

### 只读属性

| 属性 | 说明 |
| --- | --- |
| `currentMode` | 当前实际渲染引擎：`'3d'` 或 `'2d'`（WebGL 回退后为 `'2d'`）。 |
| `currentSkin` | 当前皮肤 id。 |
| `element` | 容器 DOM 元素。 |
| `KuroCat.version` | 构建版本号。 |
| `KuroCat.skins` | 可用皮肤 id 列表。 |

### 事件 `cat.on.<event>(fn)` → 返回取消订阅函数

| 事件 | 回调参数 | 触发时机 |
| --- | --- | --- |
| `ready` | — | 挂载完成并请求首帧后（3D 为异步加载，此事件在引擎就绪时触发）。 |
| `tap` | `zone: 'nose' \| 'chin' \| 'tail' \| 'head' \| 'body'` | 用户点击猫咪身体区域。 |
| `fallback` | `reason: string` | WebGL 不可用，已回退到 2D。 |
| `sleep` | — | 猫进入深度睡眠（可用于埋点或暂停外部动画）。 |

```js
const off = cat.on.tap((zone) => console.log('tapped', zone));
off(); // 取消订阅
```

### 外观与渲染

```js
cat.setMode('3d' | '2d');
cat.setSkin('ragdoll');                       // 或传 CatSkinConfig
cat.setLayout('108', 'viewer');
cat.setTail('custom', ['enter', 'space']);
cat.setCollar('red');                         // 3D
cat.setHeadphones(true);                      // 3D
cat.setKeyBubbles(false);
cat.setScale(1.2);
cat.setFpsCap(30);
cat.setPrivacyMode(true);
cat.setOrbit(true);                           // 3D：拖动旋转视角（关闭后恢复摸头）
```

### 声音

```js
cat.setSound(false); // 关闭呼噜 / 打字音效
```

### 程序化输入（`listenGlobalInput: false` 时尤其有用）

```js
cat.keyDown(0x41);   // Windows VK 码，与桌面端后端一致
cat.keyUp(0x41);
cat.keyEvent(domKeyboardEvent);          // 直接转发一个 KeyboardEvent
cat.mouseDown('left' | 'right' | 'middle');
cat.mouseUp('left');
cat.mouseWheel();
cat.pointerMove(0.5, 0.3);               // 容器内归一化坐标，驱动眼神与屏幕鼠标
cat.privacyTyping();                     // 隐私模式下的「正在输密码」信号
```

### 互动动作（与桌面端 / 官网试玩一致）

```js
cat.curious();        cat.grumpy();      cat.sleep();       cat.wake();
cat.happy();          cat.tailPat();     cat.boop();        cat.chinScratch();
cat.tailPoke();       cat.scruff();      cat.doze();        cat.yawn();
cat.stretch();        cat.groom();       cat.knead();
```

### 生命周期

```js
cat.resize();   // 手动重新测量容器（通常由 ResizeObserver 自动完成）
cat.stop();     // 暂停渲染，保留实例
cat.start();    // 恢复渲染
cat.destroy();  // 移除监听器、停止循环、释放 WebGL、清理容器
```

`destroy()` 可安全重复调用；销毁后可用 `new KuroCat(...)` 在同一容器重新挂载。

---

## 🧩 与框架配合

### React

```tsx
import { useEffect, useRef } from 'react';

export function KuroCatWidget() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cat = new window.KuroCat({ target: ref.current!, mode: '3d' });
    return () => cat.destroy();     // 卸载时必须销毁，避免 WebGL 上下文泄漏
  }, []);
  return <div ref={ref} style={{ width: '100%', height: 360 }} />;
}
```

### Vue 3

```vue
<template>
  <div ref="host" style="width:100%;height:360px" />
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue';
const host = ref(null);
let cat;
onMounted(() => { cat = new window.KuroCat({ target: host.value }); });
onBeforeUnmount(() => cat?.destroy());
</script>
```

---

## 🎯 样式与隔离

- SDK 的所有样式都在 `.kurocat-root` 作用域下，**不会**影响宿主页面；宿主样式也不会渗入猫咪。
- 容器需要有自己的**宽高**（SDK 不设置尺寸，默认 `width/height: 100%` 继承容器）。
- 容器会获得 `role="img"` 与 `aria-label="KuroCat — <皮肤名>"`，并在挂载时被清空原有内容。
- 可用 `className` 选项追加 class，或直接对 `#kurocat` 写样式（背景、圆角、边框等）。
- 容器上会按状态切换这些 class，方便你做光标 / 高亮：`kurocat-petting`（悬停猫头）、`kurocat-orbit-enabled`、`kurocat-orbit-dragging`。

---

## ⚠️ 已知边界

- **单实例容器**：同一容器同时只应挂载一个实例；多个容器各自挂载是支持的。
- **WebGL 回退**：`mode: '3d'` 在无 WebGL 的环境会自动切到 2D；`dafeiyu` 皮肤始终为 2D。
- **自动播放策略**：`sound: true` 时，音频需用户首次交互后才会真正出声（Chrome / Safari 限制）。
- **移动端**：触摸会映射为鼠标左键，可正常摸头 / 点击；键盘事件需宿主通过 `keyEvent()` 转发。
- **桌面端功能不变**：本 SDK 与 Tauri 桌面端共用同一套引擎源码，但完全独立打包，不引入任何 `@tauri-apps/*` 依赖。

---

## 🔨 从源码构建

```bash
npm install
npm run build:embed
# → dist-embed/kurocat-embed.js   单文件（CSS + three.js 已内联）
# → dist-embed/package.json       可直接 npm publish 的包清单
```

本地预览：`python3 -m http.server 4173` 后打开 <http://127.0.0.1:4173/embed-demo/>。

---

## 📄 License

MIT © KuroCat Contributors. 与主仓库相同，见 [LICENSE](../LICENSE)。
