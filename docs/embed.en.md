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
| `draggable` | `boolean` | `false` | **Scruff drag**: press and drag the cat to move it anywhere in the browser window. A short tap still pets / boops — only movement (or a 220 ms hold) becomes a drag. See [Dragging](#-drag-anywhere). |
| `persistPosition` | `boolean` | `false` | Save the dragged position in `localStorage` so the cat returns there after a reload. Requires `draggable`. |
| `storageKey` | `string` | `kurocat_embed_position` | Storage key used by `persistPosition`; set a distinct one per instance when mounting several on a page. |
| `dragBounds` | `'viewport' \| 'none'` | `'viewport'` | Keep the dragged pet inside the viewport (always at least 48 px reachable). |
| `transparent` | `boolean` | `false` | **Character only**: strip the host's `background / border / box-shadow / border-radius / outline` so nothing but the cat is visible (the canvases are already transparent). Restored on `destroy()`. Default `false` (the host keeps its own box). |
| `contextMenu` | `boolean \| { lang?: 'zh' \| 'en', hide?: string[] }` | `true` | **Built-in right-click menu**: right-click the pet to get a settings menu (skin / appearance / behaviour / engine / emotes / destroy) with zero host code. `false` disables it (the native menu stays suppressed); an object forces a language or hides groups (`hide: ['emotes', 'instance']`). See [Context menu](#-context-menu). |
| `edgePeek` | `boolean` | `true` | **Edge-Peek**: while dragging, push the pet past the browser's left / right edge (or pin the cursor against it) and it tucks in and peeks out from that edge; on release it **snaps flush** against it (y is kept). Hovering pops its head out; dragging it off the edge releases it. The four corners (120 px) and the top / bottom edges never trigger. Requires `draggable`. See [Edge-Peek](#-edge-peek). |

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
| `menuOpen` | Whether the built-in context menu is currently showing. |
| `currentPeekEdge` | Edge the pet is parked against: `'left'` / `'right'`, or `'none'` when free-floating. |

### Events — `cat.on.<event>(fn)` → returns an unsubscribe function

| Event | Callback args | Fired when |
| --- | --- | --- |
| `ready` | — | Mounted and the first frame requested (3D loads async, so this fires once the engine is up). |
| `tap` | `zone: 'nose' \| 'chin' \| 'tail' \| 'head' \| 'body'` | The user taps a body zone of the cat. |
| `fallback` | `reason: string` | WebGL is unavailable and the pet fell back to 2D. |
| `sleep` | — | The cat fell deeply asleep (handy for analytics or pausing external animation). |
| `dragstart` | `pos: { x, y }` | The cat has been picked up and a drag started. |
| `drag` | `pos: { x, y }` | Every drag move (viewport coordinates in CSS pixels). |
| `dragend` | `pos: { x, y, edge? }` | The cat was dropped (also fired by `setPosition()` / `resetPosition()`); carries `edge` when parked. |
| `peek` | `edge: 'left' \| 'right' \| 'none'` | Edge-Peek state changed: `'left'` / `'right'` when parked, `'none'` when pulled off or released. |
| `menu` | `open: boolean` | The built-in context menu opened / closed (right-click, `openMenu()`, picking an item, `Esc`, clicking outside). |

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

`destroy()` is idempotent; you can `new KuroCat(...)` again on the same container afterwards. `destroy()` restores the container's pre-mount inline styles (including any drag-induced `position: fixed`) but does **not** clear the saved position — a remounted pet still returns to where the user dropped it. Call `resetPosition()` first to put it back for good.

### Context menu

```js
cat.openMenu();             // open the built-in menu at the pet's centre
cat.openMenu(120, 80);      // …or at a viewport position
cat.closeMenu();
cat.menuOpen;               // true / false
cat.setContextMenu(false);  // disable at runtime (right-click does nothing; native menu stays suppressed)
cat.setContextMenu(true);   // re-enable
cat.setContextMenu({ lang: 'en', hide: ['emotes', 'instance'] }); // change options: rebuilds the menu
cat.on.menu((open) => console.log('menu', open ? 'opened' : 'closed'));
```

---

## 🖱️ Context menu

The SDK ships the same **right-click settings menu** as the desktop app — the host page needs **zero code**: right-click the pet and it opens (the native menu is suppressed). The menu is `position: fixed` on `<body>` with `z-index: 2147483100`, so it is never clipped by the container and always sits above the dragged (`position: fixed`) pet.

```js
const cat = new KuroCat({ target: '#kurocat' });          // menu on by default
const cat = new KuroCat({ target: '#kurocat', contextMenu: false }); // off
const cat = new KuroCat({ target: '#kurocat', contextMenu: { lang: 'en', hide: ['emotes', 'instance'] } });
```

| Group | Contents |
| --- | --- |
| Skin | The 7 builtin skins, ✓ marks the current one (BigFish switches to 2D automatically). |
| Appearance | Transparent toggle, collar colour (none / red / blue / pink / green), headphones toggle. |
| Behaviour | Drag anywhere, 360° orbit, sound, privacy mode, reset position (greyed out while dragging is off). |
| Engine | Render mode (3D / 2D), keyboard layout (65% / 108). |
| Emotes & actions | Curious / grumpy / sleep / wake / happy / boop nose / chin scratch / tail poke / knead. |
| Destroy instance | Calls `destroy()`; hosts can listen to `on.menu` or simply `new KuroCat(...)` again. |

Interaction details:

- **Language follows the page**: `<html lang>` starting with `zh` → Chinese, anything else → English (override with `contextMenu.lang`).
- Desktop pointers **hover to open** submenus (three levels); touch / keyboard click to open. A submenu with no room on the right flips to its parent's left side so the parent row stays hoverable.
- Each group shows a live state summary on the right (e.g. `3D · 65%`, `transparent · blue`) and every ✓ mirrors the real instance state.
- `Esc` steps back one level / closes; clicking outside, scrolling the page or resizing the window closes it; full `↑ ↓ ← → Enter` keyboard navigation.
- Every class is scoped under the `kurocat-ctx` prefix, so host CSS cannot collide with it.

---

## 🖱️ Drag anywhere

With `draggable` enabled the user can **pick the cat up by the scruff** and drag it anywhere in the browser window, exactly like the desktop app — the cat lifts off, dangles and swings, and squashes on landing (same physics as the desktop overlay).

```js
const cat = new KuroCat({
  target: '#kurocat',
  draggable: true,          // can be dragged
  persistPosition: true,    // remember where it was dropped
});
cat.on.dragstart((p) => console.log('picked up at', p));
cat.on.dragend((p) => console.log('dropped at', p));
```

### Tap vs drag

So that petting / booping keeps working, a pointer-down resolves as follows (same rule as the desktop app):

| Gesture | Result |
| --- | --- |
| Released **without moving** in **< 220 ms** | Tap → pet / boop / tail poke (fires `tap`), **no drag** |
| Moved **≥ 4 px** after pressing | Drag starts immediately (fires `dragstart`) |
| Held in place for **≥ 220 ms** | Drag starts (no movement needed — good for touch "press then drag") |

### How it works & host notes

- On drag start the SDK **promotes the container to `position: fixed`** (recording its current on-screen box and size so it never jumps) and follows the pointer with inline `left / top`; `z-index` is set to `2147483000` so it floats above the page. This works whether the container was static, a flex child or a grid cell.
- `resetPosition()` **fully restores** the container's pre-mount inline styles and puts the cat back in layout; `destroy()` does the same.
- Default `dragBounds: 'viewport'` keeps at least **48 px** of the pet inside the viewport so it can always be grabbed back. Use `'none'` to allow dragging fully off-screen.
- With `draggable` the container gets `touch-action: none`, so **touch dragging never scrolls the page**.
- State classes on the container: `kurocat-draggable` (can drag), `kurocat-dragging` (dragging — adds shadow + `grabbing` cursor).
- When `setOrbit(true)` is also on, **pressing on the cat orbits the camera instead** and never moves the container.

> ⚠️ **A floating pet can cover page content.** This is inherent to "drag anywhere": the cat may sit on top of your buttons or links. Leave room around critical UI, or offer a hide / reset affordance (`resetPosition()` or `stop()`).

### Position API

```js
cat.getPosition();                   // { x, y, edge? } viewport coordinates; `edge` while parked
cat.setPosition({ x: 80, y: 120 });   // same as dragging it there (clamped by dragBounds)
cat.setPosition({ x: 0, y: 300, edge: 'left' });  // park against the left edge (Edge-Peek)
cat.resetPosition();                  // back to the layout position, release any peek, clear the saved one
cat.setDraggable(false);              // disable dragging at runtime (ends an active drag, releases a parked pet)
cat.currentPeekEdge;                  // 'none' | 'left' | 'right'
cat.setEdgePeek(false);               // disable Edge-Peek (a parked pet is released)
cat.on.peek((edge) => console.log('peek', edge));
```

---

## 🧲 Edge-Peek

The desktop app's "push it against the screen edge and it hides there" gesture, applied to the **left / right edges of the browser viewport**. On by default with `draggable` (`edgePeek: false` turns it off).

```js
const cat = new KuroCat({ target: '#kurocat', draggable: true, persistPosition: true });
```

### Triggering (port of the desktop `detect_corner_safe_peek_edge`)

While dragging, the SDK evaluates intent live and — after the cursor has **rested ≥ 200 ms** on an edge — shows a **preview**: the cat tucks its desk away and peeks out. Release then **commits**: the container snaps flush (`left: 0` or `right: 0`), keeping its vertical position.

| Condition | Result |
| --- | --- |
| Pet pushed **≥ 24 %** of its width past the left / right edge | enters that side's peek |
| Cursor pinned **≤ 8 px** from the edge **and** pet pushed **≥ 8 %** | enters that side's peek |
| Cursor within **120 px of any corner**, or near the top / bottom edge | **never triggers** (a pet parked in a corner is not "sucked in") |
| Dragged off the edge and released | releases the peek; re-entering the **same edge within the same drag** does not re-snap |

### While parked

- **Hover to pop out**: moving the pointer over the parked cat's head makes it peek out further (engine `peekHover`); leaving tucks it back.
- **Drag off to release**: grab and drag it off the edge. Dragging *along* the edge does not re-snap (see table).
- **Remembered**: `persistPosition` saves `edge` too, so after a reload the pet returns to the same edge, still peeking. A narrower window re-snaps flush to that side.
- **Auto-release**: `resetPosition()`, `setDraggable(false)` and `setEdgePeek(false)` all release a parked pet.
- The container gets `kurocat-peek-left` / `kurocat-peek-right` classes and a `data-kurocat-peek` attribute, with `cursor: grab`, as styling hooks.

> 💡 A parked container stays fully inside the viewport (flush, not half-hidden), so there is no "invisible rectangular hit area" problem; with `transparent: true` only the peeking cat is visible.

---

## 👻 Character only (transparent mode)

By default the SDK paints **no background** — the 2D engine uses `clearRect`, the 3D engine a transparent WebGL canvas — so the "rectangle" you see comes from **the host element's own CSS** (background, border, shadow) and naturally moves with the drag. With `transparent: true` the SDK strips those visible-box properties for you:

```js
const cat = new KuroCat({ target: '#kurocat', draggable: true, transparent: true });
cat.setTransparent(false);       // restore the host's own styling at runtime
```

Stripped: `background-color / background-image`, the four `border-*-color`s (**not** `border-width`, so the layout box is unchanged), `box-shadow`, `outline-color / outline-style` and `border-radius`. The original inline values are remembered and restored one by one on `destroy()` / `setTransparent(false)` (values that came from a stylesheet simply take effect again).

> While dragging the SDK deliberately does **not** outline the host with a shadow or radius — the pet is not a rectangle, and the scruff "pick-up" animation plus the `grabbing` cursor already communicate the lift.

> ⚠️ **Hit-area trap with transparent + draggable.** Transparent only means "invisible" — the container's **rectangular hit area still exists**. A cat dragged over a button will **silently swallow clicks** with nothing visible to explain why. Be sure to:
> - size the container close to the cat (e.g. 320×300) instead of a full-width block;
> - let the pet rest away from critical UI, or offer a reset / hide affordance (`resetPosition()` / `stop()`);
> - if needed, add a host-side `pointer-events` policy (e.g. `pointer-events: none` after a few idle seconds, restored when the pointer approaches).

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
- State classes are toggled on the container so you can style cursors/highlights: `kurocat-petting` (hovering the head), `kurocat-orbit-enabled`, `kurocat-orbit-dragging`, `kurocat-draggable` (can drag), `kurocat-dragging` (dragging).
- With `draggable`, dragging writes inline styles on the container (`position: fixed; left; top; width; height; z-index …`). The SDK owns those; `resetPosition()` / `destroy()` restore the original `style` attribute.
- With `transparent`, the SDK also overrides the container's background / border colours / shadow / radius / outline with inline `!important` (see [Character only](#-character-only-transparent-mode)); `destroy()` restores them one by one.

---

## ⚠️ Known boundaries

- **One instance per container**; multiple containers with one instance each are supported.
- **WebGL fallback**: `mode: '3d'` degrades to 2D when WebGL is missing; the `dafeiyu` skin is always 2D.
- **Autoplay policy**: with `sound: true`, audio only becomes audible after the first user gesture (Chrome / Safari).
- **Mobile**: touch maps to left-click (petting / tapping works); keys must be forwarded by the host via `keyEvent()`. With `draggable`, touch dragging works directly (container is `touch-action: none`, so it never scrolls the page).
- **Dragging covers content**: with `draggable` the pet floats and may sit on top of host buttons / links. Leave room around critical UI or provide a reset affordance. **With `transparent` this is more insidious** — the invisible rectangular hit area swallows clicks silently, so keep the container close to the cat's size.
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
