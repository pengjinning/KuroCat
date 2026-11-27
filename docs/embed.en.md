# KuroCat Web Embed — put the black cat on any web page

> One `<script>` tag embeds the **KuroCat 3D / 2D typing companion** into your site, blog, docs or web app.
> The cat reacts to **keyboard and mouse across the whole page**, purrs when petted, sneezes when booped,
> ships with 7 skins — and the **desktop app is completely unaffected**.

[中文](./embed.md) · [Live playground](https://kurocat.org/) · [Report an issue](https://github.com/qianyiai/KuroCat/issues)

---

## 🚀 Quick start (CDN, no build step)

```html
<!-- 1. A container — you own its size -->
<div id="kurocat" style="width:100%;height:360px"></div>

<!-- 2. One self-contained script (CSS + 3D engine inlined, zero external deps) -->
<script src="https://kurocat.org/embed/kurocat-embed.js"></script>

<!-- 3. Mount -->
<script>
  const cat = new KuroCat({ target: '#kurocat' });
  cat.on.ready(() => console.log('KuroCat ready, engine =', cat.currentMode));
</script>
```

That's it. The script injects its stylesheet once and creates a 2D and a 3D canvas inside the container.

---

## 📦 Via npm

```bash
npm install kurocat-embed
```

The package contains a single file and works with a `<script>` tag, a bundler, or `<link>`:

```ts
// As a global script (recommended — identical to the CDN path)
// <script src="node_modules/kurocat-embed/kurocat-embed.js"></script>
declare const KuroCat: typeof import('kurocat-embed').KuroCatEmbed;
const cat = new KuroCat({ target: '#kurocat' });
```

> Both `main` and `browser` point at `kurocat-embed.js`. It is an **IIFE** that defines `window.KuroCat`,
> so load it with a `<script>` tag or as a **side-effect import** (`import 'kurocat-embed'`), not via
> `import { KuroCat } from …`.

---

## ⚙️ Options — `new KuroCat(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `target` | `string \| HTMLElement` | `#kurocat` | Container (CSS selector or element). Created at the end of `<body>` if missing. |
| `mode` | `'3d' \| '2d'` | `'3d'` | Render engine. `'3d'` lazy-loads WebGL and **falls back to 2D** if unavailable, firing `on.fallback`. |
| `skin` | `string` | `'black'` | Builtin skin id, see [`KuroCat.skins`](#-skins). |
| `skinConfig` | `CatSkinConfig` | — | Custom skin (same schema as the desktop MCP "AI cat studio"). Takes precedence over `skin`. |
| `layout` | `'65' \| '108'` | `'65'` | Keyboard layout. |
| `orientation` | `'cat' \| 'viewer'` | `'cat'` | Keyboard facing: towards the cat / towards the viewer. |
| `listenGlobalInput` | `boolean` | `true` | Listen for key/pointer events on `window` so the cat reacts to the **whole page**. With `false`, only pointer events inside the container are tracked and keys must be forwarded via `keyEvent()`. |
| `keyBubbles` | `boolean` | `true` | Floating key bubbles. |
| `sound` | `boolean` | `true` | Purr / typing sounds (subject to the browser autoplay policy — audible after the first user gesture). |
| `tailMode` | `'smart' \| 'custom' \| 'edge' \| 'off'` | `'smart'` | Tail key-patting mode. |
| `tailKeys` | `string[]` | `['enter','space','bs','esc']` | Key ids the tail handles when `tailMode: 'custom'`. |
| `collar` | `'none' \| 'red' \| 'blue' \| 'pink' \| 'green'` | `'none'` | **3D only**: collar bell color. |
| `headphones` | `boolean` | `false` | **3D only**: gaming headset. |
| `scale` | `number` | `1` | Render scale, range `0.2 – 1.5`. |
| `fpsCap` | `0 \| 30 \| 60` | `0` | Frame-rate cap; `0` = adaptive (automatically throttles when idle). |
| `privacyMode` | `boolean` | `false` | Privacy mode: eyes closed, no keys ever shown. |
| `className` | `string` | — | Extra classes appended to the container for host-side styling. |

> **Keyboard safety boundary**: when the event target is an `<input>` / `<textarea>` / `<select>` /
> `contentEditable`, or a `Ctrl` / `⌘` / `Alt` chord is held, the SDK **never** consumes the key —
> the user's form fields are left untouched.

---

## 🎨 Skins

```js
KuroCat.skins; // ['black', 'ragdoll', 'dafeiyu', 'orange-tabby', 'calico', 'tuxedo', 'siamese']
```

| id | Name | Notes |
| --- | --- | --- |
| `black` | Black cat | Classic default |
| `ragdoll` | Ragdoll | |
| `orange-tabby` | Orange tabby | |
| `calico` | Calico | |
| `tuxedo` | Tuxedo | |
| `siamese` | Siamese | |
| `dafeiyu` | 🐳 BigFish (whale-girl) | **2D only.** Selecting it switches to the 2D engine automatically. |

You can also pass `skinConfig` to use a custom skin (identical to an MCP "AI cat studio" result).

---

## 🧰 Instance API

### Read-only properties

| Property | Description |
| --- | --- |
| `currentMode` | Engine actually rendering: `'3d'` or `'2d'` (`'2d'` after a WebGL fallback). |
| `currentSkin` | Current skin id. |
| `element` | The container DOM element. |
| `KuroCat.version` | Build version. |
| `KuroCat.skins` | Available skin ids. |

### Events — `cat.on.<event>(fn)` → returns an unsubscribe function

| Event | Callback args | Fired when |
| --- | --- | --- |
| `ready` | — | Mounted and the first frame requested (3D loads async, so this fires once the engine is up). |
| `tap` | `zone: 'nose' \| 'chin' \| 'tail' \| 'head' \| 'body'` | The user taps a body zone of the cat. |
| `fallback` | `reason: string` | WebGL is unavailable and the pet fell back to 2D. |
| `sleep` | — | The cat fell deeply asleep (handy for analytics or pausing external animation). |

```js
const off = cat.on.tap((zone) => console.log('tapped', zone));
off(); // unsubscribe
```

### Appearance & rendering

```js
cat.setMode('3d' | '2d');
cat.setSkin('ragdoll');                       // or pass a CatSkinConfig
cat.setLayout('108', 'viewer');
cat.setTail('custom', ['enter', 'space']);
cat.setCollar('red');                         // 3D
cat.setHeadphones(true);                      // 3D
cat.setKeyBubbles(false);
cat.setScale(1.2);
cat.setFpsCap(30);
cat.setPrivacyMode(true);
cat.setOrbit(true);                           // 3D: drag to orbit (turn off to pet again)
```

### Sound

```js
cat.setSound(false); // mute purr / typing sounds
```

### Programmatic input (especially useful with `listenGlobalInput: false`)

```js
cat.keyDown(0x41);   // Windows VK code — same space as the desktop backend
cat.keyUp(0x41);
cat.keyEvent(domKeyboardEvent);          // forward a real KeyboardEvent
cat.mouseDown('left' | 'right' | 'middle');
cat.mouseUp('left');
cat.mouseWheel();
cat.pointerMove(0.5, 0.3);               // normalized coords inside the container; drives gaze + on-screen mouse
cat.privacyTyping();                     // "user is typing a password" signal for privacy mode
```

### Interaction triggers (same as the desktop app / playground)

```js
cat.curious();        cat.grumpy();      cat.sleep();       cat.wake();
cat.happy();          cat.tailPat();     cat.boop();        cat.chinScratch();
cat.tailPoke();       cat.scruff();      cat.doze();        cat.yawn();
cat.stretch();        cat.groom();       cat.knead();
```

### Lifecycle

```js
cat.resize();   // re-measure the container (normally automatic via ResizeObserver)
cat.stop();     // pause rendering, keep the instance
cat.start();    // resume rendering
cat.destroy();  // remove listeners, stop loops, free WebGL, clean the container
```

`destroy()` is idempotent; you can `new KuroCat(...)` again on the same container afterwards.

---

## 🧩 Framework recipes

### React

```tsx
import { useEffect, useRef } from 'react';

export function KuroCatWidget() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cat = new window.KuroCat({ target: ref.current!, mode: '3d' });
    return () => cat.destroy();     // always destroy on unmount — no leaked WebGL contexts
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

## 🎯 Styling & isolation

- Every SDK rule lives under `.kurocat-root`; nothing leaks into the host page, and host CSS never leaks into the pet.
- The container must have its **own width/height** (the SDK fills it at `100%`).
- The container gets `role="img"` and `aria-label="KuroCat — <skin>"`, and its previous children are cleared on mount.
- Use the `className` option, or style `#kurocat` directly (background, radius, border…).
- State classes are toggled on the container so you can style cursors/highlights: `kurocat-petting` (hovering the head), `kurocat-orbit-enabled`, `kurocat-orbit-dragging`.

---

## ⚠️ Known boundaries

- **One instance per container**; multiple containers with one instance each are supported.
- **WebGL fallback**: `mode: '3d'` degrades to 2D when WebGL is missing; the `dafeiyu` skin is always 2D.
- **Autoplay policy**: with `sound: true`, audio only becomes audible after the first user gesture (Chrome / Safari).
- **Mobile**: touch maps to left-click (petting / tapping works); keys must be forwarded by the host via `keyEvent()`.
- **Desktop untouched**: the SDK shares the engine source with the Tauri desktop app but is bundled separately and pulls in **no** `@tauri-apps/*` dependency.

---

## 🔨 Build from source

```bash
npm install
npm run build:embed
# → dist-embed/kurocat-embed.js   single file (CSS + three.js inlined)
# → dist-embed/package.json       a ready-to-publish npm manifest
```

Local preview: `python3 -m http.server 4173`, then open <http://127.0.0.1:4173/embed-demo/>.

---

## 📄 License

MIT © KuroCat Contributors. Same as the main repository — see [LICENSE](../LICENSE).
