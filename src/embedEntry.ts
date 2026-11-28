/**
 * KuroCat Web Embed SDK — framework-agnostic browser runtime.
 *
 * Bundled by `vite.embed.config.ts` into one IIFE file (`kurocat-embed.js`) exposing
 * `window.KuroCat`. The desktop (Tauri) app is untouched: this entry reuses the exact
 * same 2D/3D engines as the desktop overlay and the kurocat.org playground.
 */
import embedCss from './embed.css?inline';
import {
  DEFAULT_TAIL_KEY_IDS,
  KuroCatEngine,
  type CatHitZone,
  type KeyboardOrientation,
  type PeekEdge,
  type TailKeyMode,
} from './catEngine';
import { catAudio } from './audio';
import { DEFAULT_BUILTIN_CATS, type CatSkinConfig } from './catSkins';
import { keyboardEventToVk } from '../website/src/webKeyMap';
import { BUILTIN_WEB_CATS } from '../website/src/builtinCats';
import type { CollarColorId, KuroCatEngine3D } from './catEngine3d';
import { KuroCatContextMenu, type KuroCatMenuHost, type KuroCatMenuLang, type KuroCatMenuOptions } from './embedMenu';

export type RenderMode = '2d' | '3d';

export interface KuroCatEmbedOptions {
  /** Host element (or CSS selector) the pet is mounted into. Default: `#kurocat` (created if missing). */
  target?: string | HTMLElement;
  /** Visual engine. `'3d'` lazy-loads WebGL and falls back to `'2d'` when unavailable. Default `'3d'`. */
  mode?: RenderMode;
  /** Builtin skin id, e.g. `black`, `ragdoll`, `orange-tabby`, `calico`, `tuxedo`, `siamese`, `dafeiyu`. */
  skin?: string;
  /** Custom skin (same schema as MCP "AI 捏猫"). Takes precedence over `skin`. */
  skinConfig?: CatSkinConfig;
  /** Keyboard layout. Default `'65'`. */
  layout?: '65' | '108';
  /** Keyboard orientation. Default `'cat'`. */
  orientation?: KeyboardOrientation;
  /** Listen to keyboard/pointer events on `window` so the cat reacts to the whole page. Default `true`. */
  listenGlobalInput?: boolean;
  /** Show floating key bubbles. Default `true`. */
  keyBubbles?: boolean;
  /** Play purr / typing sounds (subject to the browser's autoplay policy). Default `true`. */
  sound?: boolean;
  /** Tail key mode. Default `'smart'`. */
  tailMode?: TailKeyMode;
  /** Tail key ids used when `tailMode` is `'custom'`. */
  tailKeys?: string[];
  /** 3D only: collar bell color. Default `'none'`. */
  collar?: CollarColorId;
  /** 3D only: gaming headset. Default `false`. */
  headphones?: boolean;
  /** Render scale (0.2 – 1.5). Default `1`. */
  scale?: number;
  /** Frame-rate cap. `0` = auto. */
  fpsCap?: 0 | 30 | 60;
  /** Privacy mode: the cat covers its eyes and never reveals typed keys. */
  privacyMode?: boolean;
  /** Extra class names appended to the root element (for host-side styling). */
  className?: string;
  /**
   * Let the user pick the cat up by the scruff and drag it anywhere in the browser window.
   * While dragging, the host element is promoted to `position: fixed`. A short tap still pets /
   * boops — only movement (or a 220 ms hold) turns into a drag. Default `false`.
   */
  draggable?: boolean;
  /**
   * Remember the dragged position in `localStorage` so the cat returns there after a reload.
   * Requires `draggable`. Default `false`.
   */
  persistPosition?: boolean;
  /** Storage key used by `persistPosition`. Default `kurocat_embed_position`. */
  storageKey?: string;
  /** Keep the dragged pet inside the browser viewport. Default `true`. */
  dragBounds?: 'viewport' | 'none';
  /**
   * Show only the character — strip the host element's own `background`, `border`, `box-shadow`,
   * `border-radius` and `outline` so nothing but the cat is visible (the engines already render
   * with a transparent canvas). The original values are restored on `destroy()`.
   * Default `false` (the host keeps whatever box it styled).
   */
  transparent?: boolean;
  /**
   * Built-in right-click menu on the pet (skin / appearance / behaviour / engine / emotes /
   * destroy). Labels follow the page language (`zh` / `en`). Pass `false` to suppress the menu
   * and keep the native one off, or an object to hide specific groups. Default `true`.
   * Open programmatically with `openMenu()`; listen with `on.menu`.
   */
  contextMenu?: boolean | KuroCatMenuOptions;
  /**
   * **Edge-Peek** (same gesture as the desktop app): while dragging, push the pet deep past the
   * left / right edge of the browser viewport — or pin the cursor flush against it — and it
   * tucks in and peeks out from that edge; on release it snaps flush against the edge (y is
   * kept). Hovering a peeking pet pops its head out; dragging it off the edge un-peeks it.
   * The four corners (120 px) and the top / bottom edges never trigger it. Requires `draggable`.
   * Default `true`.
   */
  edgePeek?: boolean;
}

export interface KuroCatEmbedEvents {
  /** Fired once the pet is mounted and the first frame has been requested. */
  ready: () => void;
  /** Fired when the user taps a body zone: nose / chin / tail / head / body. */
  tap: (zone: CatHitZone) => void;
  /** Fired when the 3D engine could not start and the pet fell back to 2D. */
  fallback: (reason: string) => void;
  /** Fired each time the cat falls deeply asleep. */
  sleep: () => void;
  /** Fired when a scruff drag starts (the cat has been picked up). */
  dragstart: (pos: KuroCatPosition) => void;
  /** Fired on every drag move with the current viewport-relative position. */
  drag: (pos: KuroCatPosition) => void;
  /** Fired when the cat is dropped. */
  dragend: (pos: KuroCatPosition) => void;
  /** Fired when the built-in right-click menu opens or closes (`open` tells which). */
  menu: (open: boolean) => void;
  /** Fired when Edge-Peek mode changes: `'left'` / `'right'` when parked, `'none'` when released. */
  peek: (edge: PeekEdge) => void;
}

export interface KuroCatPosition {
  /** Viewport-relative `left` in CSS pixels. */
  x: number;
  /** Viewport-relative `top` in CSS pixels. */
  y: number;
  /** Set when the pet is parked in Edge-Peek mode against a viewport edge. */
  edge?: 'left' | 'right';
}

type ListenerMap = { [K in keyof KuroCatEmbedEvents]: Set<KuroCatEmbedEvents[K]> };

const SKIN_BY_ID = new Map<string, CatSkinConfig>();
for (const c of [...DEFAULT_BUILTIN_CATS, ...BUILTIN_WEB_CATS]) {
  if (!SKIN_BY_ID.has(c.id)) SKIN_BY_ID.set(c.id, c);
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

const STYLE_ID = 'kurocat-embed-style';

/** Injects the shell stylesheet once per document (safe across multiple instances). */
function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = embedCss;
  document.head.appendChild(style);
}

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

declare global {
  interface Window {
    KuroCat?: typeof KuroCatEmbed;
  }
  interface HTMLElement {
    __kurocat?: KuroCatEmbed;
  }
}

declare const __KUROCAT_VERSION__: string;

export class KuroCatEmbed {
  public static readonly version: string = __KUROCAT_VERSION__;

  /** All builtin skin ids available for `setSkin()` / `skin` option. */
  public static readonly skins: readonly string[] = [...SKIN_BY_ID.keys()];

  private readonly root: HTMLElement;
  private readonly canvas2d: HTMLCanvasElement;
  private readonly canvas3d: HTMLCanvasElement;
  private readonly engine: KuroCatEngine;
  private engine3d: KuroCatEngine3D | null = null;
  private loading3d: Promise<void> | null = null;
  private webglBlocked = false;
  private active3d = false;
  private destroyed = false;
  private ro: ResizeObserver | null = null;
  private handlers: Array<[EventTarget, string, EventListener, AddEventListenerOptions | undefined]> = [];
  private listeners: ListenerMap = {
    ready: new Set(),
    tap: new Set(),
    fallback: new Set(),
    sleep: new Set(),
    dragstart: new Set(),
    drag: new Set(),
    dragend: new Set(),
    menu: new Set(),
    peek: new Set(),
  };

  private mode: RenderMode;
  private skin: CatSkinConfig;
  private layout: '65' | '108';
  private orient: KeyboardOrientation;
  private tailMode: TailKeyMode;
  private tailKeys: string[];
  private collar: CollarColorId;
  private headphones: boolean;
  private sound: boolean;
  private orbitEnabled = false;
  private orbitDragging = false;
  private orbitX = 0;
  private orbitY = 0;
  private petting = false;

  // ---- scruff drag (tap-vs-drag state machine, mirrors the desktop app) ----
  private draggable: boolean;
  private persistPosition: boolean;
  private storageKey: string;
  private dragBounds: 'viewport' | 'none';
  /** Pending pointer-down that has not yet resolved into a tap or a drag. */
  private dragPending = false;
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragStartClientX = 0;
  private dragStartClientY = 0;
  private dragLastClientX = 0;
  private dragLastClientY = 0;
  private dragLastMoveAt = 0;
  private dragOriginLeft = 0;
  private dragOriginTop = 0;
  private dragHoldTimer: number | null = null;
  /** True once the host has been promoted to `position: fixed` (inline styles we own). */
  private positioned = false;
  private savedPosition: KuroCatPosition | null = null;

  // ---- Edge-Peek (park against the left / right viewport edge, mirrors the desktop app) ----
  private edgePeekEnabled: boolean;
  /** Committed state: the pet is parked against this edge (`'none'` when free). */
  private peekEdge: PeekEdge = 'none';
  /** Live drag feedback: the pet is being pushed into this edge right now. */
  private peekPreviewEdge: PeekEdge = 'none';
  /** Edge the pet was pulled OUT of at the start of this drag — never re-snapped in the same drag. */
  private pulledFromEdge: PeekEdge = 'none';
  /** Edge the cursor has been hovering over since `peekCandidateSince` (200 ms dwell before preview). */
  private peekCandidateEdge: PeekEdge = 'none';
  private peekCandidateSince = 0;

  private static readonly PEEK_CORNER_GUARD_PX = 120;
  private static readonly PEEK_CURSOR_FLUSH_PX = 8;
  private static readonly PEEK_DEEP_PUSH_RATIO = 0.24;
  private static readonly PEEK_MILD_PUSH_RATIO = 0.08;
  private static readonly PEEK_PREVIEW_DWELL_MS = 200;

  // ---- transparent mode (host box stripping) ----
  private transparent = false;
  private transparentSnapshot: Record<string, string> | null = null;

  // ---- built-in right-click menu ----
  private menu: KuroCatContextMenu | null = null;
  private contextMenuEnabled = true;

  /** Host CSS properties that make up the visible "box"; stripped in transparent mode. */
  private static readonly TRANSPARENT_PROPS: ReadonlyArray<readonly [string, string]> = [
    ['background-color', 'transparent'],
    ['background-image', 'none'],
    ['border-top-color', 'transparent'],
    ['border-right-color', 'transparent'],
    ['border-bottom-color', 'transparent'],
    ['border-left-color', 'transparent'],
    ['box-shadow', 'none'],
    ['outline-color', 'transparent'],
  ];

  /**
   * Subscribe to lifecycle / interaction events. Returns an unsubscribe function.
   * Initialised as a class field (not in the constructor) because `useDefineForClassFields`
   * would otherwise define the declared-but-uninitialised field as non-writable `undefined`.
   */
  public readonly on: { [K in keyof KuroCatEmbedEvents]: (fn: KuroCatEmbedEvents[K]) => () => void } = {
    ready: (fn) => this.subscribe('ready', fn),
    tap: (fn) => this.subscribe('tap', fn),
    fallback: (fn) => this.subscribe('fallback', fn),
    sleep: (fn) => this.subscribe('sleep', fn),
    dragstart: (fn) => this.subscribe('dragstart', fn),
    drag: (fn) => this.subscribe('drag', fn),
    dragend: (fn) => this.subscribe('dragend', fn),
    menu: (fn) => this.subscribe('menu', fn),
    peek: (fn) => this.subscribe('peek', fn),
  };

  private static readonly DRAG_THRESHOLD_PX = 4;
  private static readonly TAP_MAX_MS = 220;
  private static readonly DEFAULT_STORAGE_KEY = 'kurocat_embed_position';

  constructor(options: KuroCatEmbedOptions = {}) {
    ensureStyle();
    const target: HTMLElement | null =
      typeof options.target === 'string'
        ? document.querySelector<HTMLElement>(options.target)
        : options.target ?? document.getElementById('kurocat');
    this.root =
      target ??
      (() => {
        const el = document.createElement('div');
        el.id = 'kurocat';
        document.body.appendChild(el);
        return el;
      })();

    this.mode = options.mode === '2d' ? '2d' : '3d';
    this.skin = options.skinConfig ?? SKIN_BY_ID.get(options.skin ?? '') ?? SKIN_BY_ID.get('black')!;
    this.layout = options.layout === '108' ? '108' : '65';
    this.orient = options.orientation === 'viewer' ? 'viewer' : 'cat';
    this.tailMode = options.tailMode ?? 'smart';
    this.tailKeys = options.tailKeys ? [...options.tailKeys] : [...DEFAULT_TAIL_KEY_IDS];
    this.collar = options.collar ?? 'none';
    this.headphones = Boolean(options.headphones);
    this.sound = options.sound !== false;
    this.draggable = Boolean(options.draggable);
    this.persistPosition = this.draggable && Boolean(options.persistPosition);
    this.storageKey = options.storageKey?.trim() || KuroCatEmbed.DEFAULT_STORAGE_KEY;
    this.dragBounds = options.dragBounds === 'none' ? 'none' : 'viewport';
    this.edgePeekEnabled = options.edgePeek !== false;
    this.root.classList.toggle('kurocat-draggable', this.draggable);

    this.applyTransparent(Boolean(options.transparent));

    if (options.className) {
      for (const cls of options.className.split(/\s+/).filter(Boolean)) this.root.classList.add(cls);
    }
    this.root.__kurocat = this;
    this.root.classList.add('kurocat-root');
    this.root.innerHTML = '';
    this.root.setAttribute('role', 'img');
    this.root.setAttribute('aria-label', `KuroCat — ${this.skin.name || this.skin.id}`);

    this.canvas2d = document.createElement('canvas');
    this.canvas2d.className = 'kurocat-canvas kurocat-canvas-2d';
    this.canvas3d = document.createElement('canvas');
    this.canvas3d.className = 'kurocat-canvas kurocat-canvas-3d kurocat-hidden';
    this.root.append(this.canvas2d, this.canvas3d);

    this.engine = new KuroCatEngine(this.canvas2d, { embedded: true });
    this.engine.setCatAppearance(this.skin.id, this.skin);
    this.engine.setKeyboardConfig(this.layout, this.orient);
    this.engine.setTailKeyConfig(this.tailMode, this.tailKeys);
    this.engine.setHeadphones(this.headphones && this.skin.id !== 'dafeiyu');
    this.engine.showKeyBubbles = options.keyBubbles !== false;
    this.engine.setRenderScale(clamp(Number(options.scale) || 1, 0.2, 1.5));
    this.engine.setFpsCap(options.fpsCap ?? 0);
    if (options.privacyMode) this.engine.setPrivacyMode(true);
    catAudio.setEnabled(this.sound);

    this.engine.onDeepSleep = () => this.emit('sleep');

    if (options.listenGlobalInput !== false) this.bindGlobalInput();
    this.bindPointer();
    this.initMenu(options.contextMenu);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.root);

    if (this.persistPosition) this.restorePosition();

    this.syncRenderEngine();
    this.engine.start();
  }

  // ------------------------------------------------------------------ events

  private subscribe<K extends keyof KuroCatEmbedEvents>(kind: K, fn: KuroCatEmbedEvents[K]): () => void {
    this.listeners[kind].add(fn);
    return () => {
      this.listeners[kind].delete(fn);
    };
  }

  private emit<K extends keyof KuroCatEmbedEvents>(kind: K, ...args: Parameters<KuroCatEmbedEvents[K]>): void {
    this.listeners[kind].forEach((fn) => {
      try {
        (fn as (...a: unknown[]) => void)(...args);
      } catch (err) {
        console.error(`[kurocat] "${kind}" listener threw`, err);
      }
    });
  }

  // ------------------------------------------------------------ render mode

  private wants3D(): boolean {
    return this.mode === '3d' && this.skin.id !== 'dafeiyu' && !this.webglBlocked;
  }

  private syncRenderEngine(): void {
    if (this.destroyed) return;
    if (!this.wants3D()) {
      if (this.active3d && this.engine3d) {
        this.engine3d.stop();
        this.active3d = false;
      }
      this.canvas3d.classList.add('kurocat-hidden');
      this.canvas2d.classList.remove('kurocat-hidden');
      this.engine.resize();
      this.engine.start();
      return;
    }

    if (this.engine3d) {
      this.sync3DState();
      if (!this.active3d) this.activate3D();
      return;
    }

    if (!this.loading3d) {
      this.loading3d = import('./catEngine3d')
        .then(({ KuroCatEngine3D }) => {
          this.loading3d = null;
          if (this.destroyed) return;
          this.engine3d = new KuroCatEngine3D(this.canvas3d, { embedded: true });
          this.engine3d.onDeepSleep = () => this.emit('sleep');
          this.sync3DState();
          this.activate3D();
          this.emit('ready');
        })
        .catch((err: unknown) => {
          this.loading3d = null;
          this.webglBlocked = true;
          this.emit('fallback', err instanceof Error ? err.message : String(err));
          this.syncRenderEngine();
          this.emit('ready');
        });
    }
  }

  private activate3D(): void {
    if (!this.engine3d || this.active3d) return;
    this.engine.stop();
    this.canvas2d.classList.add('kurocat-hidden');
    this.canvas3d.classList.remove('kurocat-hidden');
    this.engine3d.resize();
    this.engine3d.start();
    this.active3d = true;
  }

  private sync3DState(): void {
    if (!this.engine3d) return;
    this.engine3d.showKeyBubbles = this.engine.showKeyBubbles;
    this.engine3d.setRenderStyle('3d');
    this.engine3d.setCatSkin(this.skin);
    this.engine3d.setKeyboardConfig(this.layout, this.orient);
    this.engine3d.setTailKeyConfig(this.tailMode, this.tailKeys);
    this.engine3d.setCollar(this.collar);
    this.engine3d.setHeadphones(this.headphones && this.skin.id !== 'dafeiyu');
    this.engine3d.setPrivacyMode(this.engine.privacyMode);
    // The 3D engine loads async / is re-created on skin switches: carry the current peek pose over.
    this.engine3d.setPeekEdge(this.peekEdge);
    this.engine3d.setPeekPreview(this.peekPreviewEdge);
  }

  // ------------------------------------------------------------------- input

  private addListener(
    target: EventTarget,
    type: string,
    fn: EventListener,
    opts?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, fn, opts);
    this.handlers.push([target, type, fn, opts]);
  }

  private bindGlobalInput(): void {
    this.addListener(window, 'keydown', ((e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const vk = keyboardEventToVk(e);
      if (vk === null) return;
      this.engine.onKeyDown(vk, e.repeat);
      this.engine3d?.onKeyDown(vk, e.repeat);
    }) as EventListener);

    this.addListener(window, 'keyup', ((e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const vk = keyboardEventToVk(e);
      if (vk === null) return;
      this.engine.onKeyUp(vk);
      this.engine3d?.onKeyUp(vk);
    }) as EventListener);

    this.addListener(window, 'pointermove', ((e: PointerEvent) => this.handlePointerMove(e)) as EventListener);

    this.addListener(window, 'pointerdown', ((e: PointerEvent) => {
      if (this.root.contains(e.target as Node)) return;
      if (e.button === 2) this.pressMouse('right');
      else if (e.button === 1) this.pressMouse('middle');
      else this.pressMouse('left');
    }) as EventListener);

    this.addListener(window, 'pointerup', ((e: PointerEvent) => {
      if (this.dragging) {
        this.endDrag(true);
        return;
      }
      if (this.orbitDragging) {
        this.orbitDragging = false;
        this.root.classList.remove('kurocat-orbit-dragging');
        return;
      }
      // A pending pointer-down that never moved and was released quickly is a tap → pet / boop.
      if (this.dragPending) this.commitTap(e);
      this.releaseMouse(e.button);
    }) as EventListener);

    this.addListener(window, 'wheel', (() => {
      this.engine.onMouseWheel();
      this.engine3d?.onMouseWheel();
    }) as EventListener, { passive: true });

    this.addListener(window, 'blur', (() => {
      // Never leave the cat hanging mid-air if the window loses focus during a drag.
      if (this.dragging) this.endDrag(true);
      if (this.dragPending) {
        this.dragPending = false;
        if (this.dragHoldTimer !== null) {
          window.clearTimeout(this.dragHoldTimer);
          this.dragHoldTimer = null;
        }
        this.dragPointerId = null;
      }
      this.engine.onMouseUp('left');
      this.engine.onMouseUp('right');
      this.engine.onMouseUp('middle');
      this.engine3d?.onMouseUp('left');
      this.engine3d?.onMouseUp('right');
      this.engine3d?.onMouseUp('middle');
    }) as EventListener);

    // Touch interactions can be cancelled by the browser (scroll, gesture) without a pointerup.
    this.addListener(window, 'pointercancel', (() => {
      if (this.dragging) this.endDrag(true);
      else if (this.dragPending) {
        this.dragPending = false;
        if (this.dragHoldTimer !== null) {
          window.clearTimeout(this.dragHoldTimer);
          this.dragHoldTimer = null;
        }
        this.dragPointerId = null;
      }
    }) as EventListener);
  }

  private bindPointer(): void {
    this.addListener(this.root, 'pointerdown', ((e: PointerEvent) => {
      if (e.button !== 0) {
        // Right / middle click: keep the existing immediate behaviour.
        e.preventDefault();
        this.pressMouse(e.button === 2 ? 'right' : 'middle');
        return;
      }
      e.preventDefault();
      this.pressMouse('left');

      // Orbit (explicit mode) takes precedence over petting/dragging.
      if (this.active3d && this.orbitEnabled && this.engine3d) {
        this.orbitDragging = true;
        this.orbitX = e.clientX;
        this.orbitY = e.clientY;
        this.root.classList.add('kurocat-orbit-dragging');
        this.root.setPointerCapture?.(e.pointerId);
        return;
      }

      // A pointer down on the cat: defer to tap-vs-drag so a drag never fires a tap.
      this.beginTapOrDrag(e);
    }) as EventListener);

    this.addListener(this.root, 'contextmenu', ((e: MouseEvent) => {
      // The SDK owns the right click on the pet: no native menu, ours instead (unless disabled).
      e.preventDefault();
      if (this.contextMenuEnabled && e.button === 2) this.openMenu(e.clientX, e.clientY);
    }) as EventListener);

    this.addListener(this.root, 'pointerleave', (() => {
      this.setPetting(false);
    }) as EventListener);
  }

  // ------------------------------------------------------- scruff drag

  private beginTapOrDrag(e: PointerEvent): void {
    if (this.dragPending || this.dragging) return;
    this.dragPending = true;
    this.dragPointerId = e.pointerId;
    this.dragStartClientX = e.clientX;
    this.dragStartClientY = e.clientY;
    this.dragLastClientX = e.clientX;
    this.dragLastClientY = e.clientY;
    this.dragLastMoveAt = performance.now();

    if (!this.draggable) return;

    // Same rule as the desktop app: a 220 ms hold without movement also becomes a drag,
    // so a deliberate "pick me up" works even for users who do not move the pointer first.
    this.dragHoldTimer = window.setTimeout(() => {
      this.dragHoldTimer = null;
      if (this.dragPending) this.startDrag();
    }, KuroCatEmbed.TAP_MAX_MS);
  }

  private startDrag(): void {
    if (this.dragging || !this.dragPending) return;
    this.dragPending = false;
    if (this.dragHoldTimer !== null) {
      window.clearTimeout(this.dragHoldTimer);
      this.dragHoldTimer = null;
    }
    this.dragging = true;
    this.setPetting(false);

    // Pulling a peeking pet off its edge un-peeks it; remember the edge so this drag never
    // snaps straight back onto it (same suppression as the desktop app).
    this.pulledFromEdge = this.peekEdge;
    if (this.peekEdge !== 'none') this.setPeekEdge('none');
    this.peekCandidateEdge = 'none';
    this.setPeekPreview('none');

    // Freeze the current on-screen box before promoting to fixed so the pet does not jump.
    const rect = this.root.getBoundingClientRect();
    this.promoteToFixed(rect.left, rect.top, rect.width, rect.height);
    this.dragOriginLeft = rect.left;
    this.dragOriginTop = rect.top;

    this.root.classList.add('kurocat-dragging');
    this.engine.setDragging(true);
    this.engine3d?.setDragging(true);

    // Pointer capture keeps move/up flowing to us even when the cursor leaves the element.
    if (this.dragPointerId !== null) {
      try {
        this.root.setPointerCapture(this.dragPointerId);
      } catch {
        // Pointer may already be released
      }
    }
    this.emit('dragstart', this.currentPosition());
  }

  /**
   * Promotes the host element to `position: fixed` at the given viewport coordinates and
   * remembers every inline style we touch so `destroy()` / `resetPosition()` can undo it.
   * This works regardless of how the host positions the element (static, flex, grid…).
   */
  private promoteToFixed(left: number, top: number, width: number, height: number): void {
    if (!this.positioned) {
      this.root.dataset.kurocatPrevStyle = this.root.getAttribute('style') ?? '';
      this.positioned = true;
    }
    const s = this.root.style;
    s.position = 'fixed';
    s.left = `${Math.round(left)}px`;
    s.top = `${Math.round(top)}px`;
    s.width = `${Math.round(width)}px`;
    s.height = `${Math.round(height)}px`;
    s.margin = '0';
    s.right = 'auto';
    s.bottom = 'auto';
    s.zIndex = s.zIndex && s.zIndex !== 'auto' ? s.zIndex : '2147483000';
  }

  private restoreHostStyle(): void {
    if (!this.positioned) return;
    const prev = this.root.dataset.kurocatPrevStyle ?? '';
    if (prev) this.root.setAttribute('style', prev);
    else this.root.removeAttribute('style');
    delete this.root.dataset.kurocatPrevStyle;
    this.positioned = false;
    // The pre-drag snapshot may predate transparent mode, so re-assert the strip if it is on.
    if (this.transparent) this.writeTransparentOverrides();
  }

  /** Writes the "no visible box" values (does not touch the snapshot). */
  private writeTransparentOverrides(): void {
    const s = this.root.style;
    for (const [prop, value] of KuroCatEmbed.TRANSPARENT_PROPS) s.setProperty(prop, value, 'important');
    s.setProperty('border-radius', '0', 'important');
    s.setProperty('outline-style', 'none', 'important');
  }

  // ---------------------------------------------------- transparent mode

  /**
   * Strips the host's visible box so only the character shows. Only *colour-ish* properties are
   * touched (border colour rather than width, so the layout box is unchanged); every original
   * inline value is remembered so `destroy()` restores the host exactly.
   */
  private applyTransparent(on: boolean): void {
    const next = Boolean(on);
    if (next === this.transparent) return;
    this.transparent = next;
    const s = this.root.style;
    if (next) {
      this.transparentSnapshot = {};
      for (const [prop] of KuroCatEmbed.TRANSPARENT_PROPS) {
        this.transparentSnapshot[prop] = s.getPropertyValue(prop);
      }
      this.transparentSnapshot['border-radius'] = s.getPropertyValue('border-radius');
      this.transparentSnapshot['outline-style'] = s.getPropertyValue('outline-style');
      this.writeTransparentOverrides();
      this.root.classList.add('kurocat-transparent');
    } else {
      const snap = this.transparentSnapshot;
      this.transparentSnapshot = null;
      if (snap) {
        for (const [prop, value] of Object.entries(snap)) {
          if (value) s.setProperty(prop, value);
          else s.removeProperty(prop);
        }
      }
      this.root.classList.remove('kurocat-transparent');
    }
    this.root.setAttribute('data-kurocat-transparent', next ? 'true' : 'false');
  }

  private currentPosition(): KuroCatPosition {
    const rect = this.root.getBoundingClientRect();
    return { x: Math.round(rect.left), y: Math.round(rect.top) };
  }

  /** Clamps a viewport position so the pet stays reachable when `dragBounds: 'viewport'`. */
  private clampToViewport(x: number, y: number, w: number, h: number): KuroCatPosition {
    if (this.dragBounds !== 'viewport') return { x, y };
    const margin = Math.min(48, Math.max(0, w * 0.25));
    const marginY = Math.min(48, Math.max(0, h * 0.25));
    const maxX = Math.max(-w + margin, window.innerWidth - margin);
    const maxY = Math.max(-h + marginY, window.innerHeight - marginY);
    return {
      x: Math.round(clamp(x, -w + margin, maxX)),
      y: Math.round(clamp(y, -h + marginY, maxY)),
    };
  }

  private handleDragMove(e: PointerEvent): void {
    if (!this.dragging) return;
    const now = performance.now();
    const dx = e.clientX - this.dragLastClientX;
    const dy = e.clientY - this.dragLastClientY;
    this.dragLastClientX = e.clientX;
    this.dragLastClientY = e.clientY;

    const rect = this.root.getBoundingClientRect();
    const next = this.clampToViewport(
      this.dragOriginLeft + (e.clientX - this.dragStartClientX),
      this.dragOriginTop + (e.clientY - this.dragStartClientY),
      rect.width,
      rect.height,
    );
    this.root.style.left = `${next.x}px`;
    this.root.style.top = `${next.y}px`;

    // Live Edge-Peek feedback: the pet tucks in and peeks while it is being pushed into an edge.
    this.updatePeekDuringDrag(e.clientX, e.clientY);

    // Feed horizontal velocity (px/ms, scaled into the engines' expected range) so the cat
    // swings from the scruff while carried and thumps down on release.
    const dt = Math.max(1, now - this.dragLastMoveAt);
    this.dragLastMoveAt = now;
    const velX = clamp(dx / dt, -2.8, 2.8);
    this.engine.updateDragVelocity(velX);
    this.engine3d?.updateDragVelocity(velX);

    this.emit('drag', next);
  }

  /** Resolves a pending pointer-down that was released without dragging into a tap / pet. */
  private commitTap(e: PointerEvent): void {
    this.dragPending = false;
    if (this.dragHoldTimer !== null) {
      window.clearTimeout(this.dragHoldTimer);
      this.dragHoldTimer = null;
    }
    this.dragPointerId = null;
    const zone = this.active3d && this.engine3d
      ? this.engine3d.onCatTapAtClientPoint(e.clientX, e.clientY)
      : this.engine.onCatTapAtClientPoint(e.clientX, e.clientY);
    if (zone) this.emit('tap', zone);
  }

  private endDrag(commit: boolean): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.dragPending = false;
    if (this.dragHoldTimer !== null) {
      window.clearTimeout(this.dragHoldTimer);
      this.dragHoldTimer = null;
    }
    if (this.dragPointerId !== null) {
      try {
        this.root.releasePointerCapture(this.dragPointerId);
      } catch {
        // Already released
      }
      this.dragPointerId = null;
    }
    this.root.classList.remove('kurocat-dragging');
    this.engine.setDragging(false);
    this.engine3d?.setDragging(false);
    this.engine.onMouseUp('left');
    this.engine3d?.onMouseUp('left');
    const pos = commit ? this.finalizePeekAfterDrag() : this.currentPosition();
    if (commit) {
      this.savedPosition = pos;
      if (this.persistPosition) this.persist(pos);
    }
    this.emit('dragend', pos);
  }

  private persist(pos: KuroCatPosition): void {
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(pos));
    } catch {
      // Storage may be unavailable (private mode, quota) — position simply won't persist.
    }
  }

  private restorePosition(): void {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(this.storageKey);
    } catch {
      return;
    }
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<KuroCatPosition> | null;
      if (
        !parsed ||
        typeof parsed.x !== 'number' ||
        typeof parsed.y !== 'number' ||
        !Number.isFinite(parsed.x) ||
        !Number.isFinite(parsed.y)
      ) {
        return;
      }
      const rect = this.root.getBoundingClientRect();
      // Discard a saved position that would now be entirely off-screen (e.g. smaller window).
      const restored = this.clampToViewport(parsed.x, parsed.y, rect.width || 200, rect.height || 200);
      this.promoteToFixed(restored.x, restored.y, rect.width || 200, rect.height || 200);
      this.savedPosition = restored;
      // A pet that was parked in Edge-Peek returns flush against its edge, still peeking.
      const edge = parsed.edge === 'left' || parsed.edge === 'right' ? parsed.edge : 'none';
      if (edge !== 'none' && this.edgePeekEnabled) {
        this.snapToPeekEdge(edge);
        this.setPeekEdge(edge);
        restored.edge = edge;
      }
    } catch {
      // Corrupt entry — ignore
    }
  }

  // ---------------------------------------------------------- Edge-Peek
  //
  // Port of the desktop app's Edge-Peek (`detect_corner_safe_peek_edge` + flush snap in
  // `macos_peek_snap_origin`). Intent detection is corner-safe: the four 120 px corners and the
  // top / bottom edges never trigger, so a pet parked in a corner stays put. Entering peek along
  // the middle vertical band needs a deliberate push (≥ 24 % of the pet's width past the edge) or
  // the cursor pinned flush against the edge (≤ 8 px) with a mild push (≥ 8 %). A 200 ms dwell
  // filters out drive-by drags, and the edge a pet was pulled OUT of is suppressed for that drag
  // so it never snaps straight back on.

  /** Viewport work-area in CSS pixels (the browser viewport is the "screen" here). */
  private static detectPeekEdge(
    cursorX: number,
    cursorY: number,
    hostLeft: number,
    hostWidth: number,
  ): PeekEdge {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const leftPush = -hostLeft;
    const rightPush = hostLeft + hostWidth - vw;
    const deep = Math.round(hostWidth * KuroCatEmbed.PEEK_DEEP_PUSH_RATIO);
    const mild = Math.round(hostWidth * KuroCatEmbed.PEEK_MILD_PUSH_RATIO);
    const g = KuroCatEmbed.PEEK_CORNER_GUARD_PX;
    const flush = KuroCatEmbed.PEEK_CURSOR_FLUSH_PX;

    const nearLeft = cursorX < g;
    const nearRight = vw - cursorX < g;
    const nearTop = cursorY < g;
    const nearBottom = vh - cursorY < g;
    if ((nearLeft || nearRight) && (nearTop || nearBottom)) return 'none';

    if ((cursorX <= flush && leftPush >= mild) || leftPush >= deep) return 'left';
    if ((cursorX >= vw - flush && rightPush >= mild) || rightPush >= deep) return 'right';
    return 'none';
  }

  /** Flush snap for a committed peek: x flush to the edge, y kept but kept reachable. */
  private snapToPeekEdge(edge: Exclude<PeekEdge, 'none'>): void {
    const rect = this.root.getBoundingClientRect();
    const w = rect.width || 200;
    const h = rect.height || 200;
    const marginY = Math.min(48, Math.max(0, h * 0.25));
    const x = edge === 'left' ? 0 : Math.max(0, window.innerWidth - w);
    const y = Math.round(clamp(rect.top, -h + marginY, window.innerHeight - marginY));
    this.promoteToFixed(x, y, w, h);
  }

  private setPeekPreview(edge: PeekEdge): void {
    if (edge === this.peekPreviewEdge) return;
    this.peekPreviewEdge = edge;
    this.engine.setPeekPreview(edge);
    this.engine3d?.setPeekPreview(edge);
  }

  private setPeekEdge(edge: PeekEdge): void {
    if (edge === this.peekEdge) return;
    this.peekEdge = edge;
    this.engine.setPeekEdge(edge);
    this.engine3d?.setPeekEdge(edge);
    this.root.classList.toggle('kurocat-peek-left', edge === 'left');
    this.root.classList.toggle('kurocat-peek-right', edge === 'right');
    this.root.setAttribute('data-kurocat-peek', edge);
    this.emit('peek', edge);
  }

  /** Live intent check while dragging (200 ms dwell, pull-out suppression). */
  private updatePeekDuringDrag(cursorX: number, cursorY: number): void {
    if (!this.edgePeekEnabled) return;
    const rect = this.root.getBoundingClientRect();
    const detected = KuroCatEmbed.detectPeekEdge(cursorX, cursorY, rect.left, rect.width);
    // Pull-out suppression holds only while the cursor keeps detecting that same edge.
    if (this.pulledFromEdge !== 'none' && detected !== this.pulledFromEdge) this.pulledFromEdge = 'none';
    const raw: PeekEdge = this.pulledFromEdge !== 'none' && detected === this.pulledFromEdge ? 'none' : detected;

    if (raw === 'none') {
      this.peekCandidateEdge = 'none';
      this.setPeekPreview('none');
      return;
    }
    if (raw !== this.peekCandidateEdge) {
      this.peekCandidateEdge = raw;
      this.peekCandidateSince = performance.now();
    }
    if (this.peekPreviewEdge !== raw && performance.now() - this.peekCandidateSince >= KuroCatEmbed.PEEK_PREVIEW_DWELL_MS) {
      this.setPeekPreview(raw);
    }
  }

  /**
   * Called on drop: commit the previewed edge (flush snap) or release a previous peek.
   * The 200 ms dwell is re-evaluated here because the pointer may have rested on the edge
   * without any further pointermove event (desktop polls every 8 ms; the web gets events only
   * while the pointer moves).
   */
  private finalizePeekAfterDrag(): KuroCatPosition {
    if (this.edgePeekEnabled && this.peekPreviewEdge === 'none' && this.peekCandidateEdge !== 'none' &&
      performance.now() - this.peekCandidateSince >= KuroCatEmbed.PEEK_PREVIEW_DWELL_MS) {
      this.setPeekPreview(this.peekCandidateEdge);
    }
    const committed = this.peekPreviewEdge;
    this.setPeekPreview('none');
    this.peekCandidateEdge = 'none';
    this.pulledFromEdge = 'none';
    if (committed !== 'none') {
      this.snapToPeekEdge(committed);
      this.setPeekEdge(committed);
    } else if (this.peekEdge !== 'none') {
      // Dragged off the edge without entering another one → back to a free-floating pet.
      this.setPeekEdge('none');
    }
    const pos = this.currentPosition();
    if (this.peekEdge !== 'none') pos.edge = this.peekEdge;
    return pos;
  }

  private pressMouse(btn: 'left' | 'right' | 'middle'): void {
    this.engine.onMouseDown(btn);
    this.engine3d?.onMouseDown(btn);
  }

  private releaseMouse(button: number): void {
    const btn = button === 2 ? 'right' : button === 1 ? 'middle' : 'left';
    this.engine.onMouseUp(btn);
    this.engine3d?.onMouseUp(btn);
  }

  private handlePointerMove(e: PointerEvent): void {
    // An active scruff drag owns the pointer: move the host and skip gaze / petting logic.
    if (this.dragging) {
      this.handleDragMove(e);
      return;
    }
    // Pending tap: promote to a drag once the pointer travels past the threshold.
    if (
      this.dragPending &&
      this.draggable &&
      Math.hypot(e.clientX - this.dragStartClientX, e.clientY - this.dragStartClientY) >=
        KuroCatEmbed.DRAG_THRESHOLD_PX
    ) {
      this.startDrag();
      this.handleDragMove(e);
      return;
    }

    const rect = this.root.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;

    if (this.active3d && this.engine3d) {
      if (this.orbitDragging) {
        const dx = e.clientX - this.orbitX;
        const dy = e.clientY - this.orbitY;
        this.orbitX = e.clientX;
        this.orbitY = e.clientY;
        this.engine3d.addOrbitDelta(-dx * 0.45, dy * 0.3);
        return;
      }
      const overHead = this.engine3d.onPointerMove(e.clientX, e.clientY, inside, !this.orbitEnabled);
      this.setPetting(overHead);
      return;
    }

    // Same fit math as the 2D engine's embedded viewport so cursor→logical mapping is exact.
    const { w: lw, h: lh } = this.engine.getLogicalSize();
    const fit = Math.min((rect.width * 0.86) / lw, (rect.height * 0.86) / lh);
    const drawW = lw * fit;
    const drawH = lh * fit;
    const ox = (rect.width - drawW) * 0.5;
    const oy = (rect.height - drawH) * 0.52;
    const relX = (e.clientX - rect.left - ox) / Math.max(1, drawW);
    const relY = (e.clientY - rect.top - oy) / Math.max(1, drawH);
    // Exact silhouette hit test while the cat is peeking from an edge (its head is rotated toward
    // the edge, so the static head box below would miss); the box is kept otherwise.
    const overHead =
      inside &&
      (this.peekEdge !== 'none'
        ? this.engine.hitTestCatZoneAtClientPoint(e.clientX, e.clientY) === 'head'
        : relX >= 0.3 && relX <= 0.72 && relY >= 0.14 && relY <= 0.52);
    this.engine.onWindowCursor(relX, relY, overHead);
    this.engine.onPointerSpeedSample(e.clientX / 1440, e.clientY / 1440);
    if (inside) {
      const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      this.engine.onGlobalMouseMove(nx, ny);
    }
    this.setPetting(overHead);
  }

  private setPetting(v: boolean): void {
    if (this.petting === v) return;
    this.petting = v;
    this.root.classList.toggle('kurocat-petting', v);
  }

  // ------------------------------------------------------ built-in context menu

  private initMenu(option: boolean | KuroCatMenuOptions | undefined): void {
    this.contextMenuEnabled = option !== false;
    const menuOptions: KuroCatMenuOptions = option && typeof option === 'object' ? option : {};
    this.menu = new KuroCatContextMenu(this.menuHost(), menuOptions);
    this.menu.onToggle = (open) => this.emit('menu', open);
  }

  /** Read/write surface the menu is allowed to touch — nothing else from the instance. */
  private menuHost(): KuroCatMenuHost {
    const self = this;
    return {
      get currentSkin(): string {
        return self.skin.id;
      },
      get currentMode(): '2d' | '3d' {
        return self.active3d ? '3d' : '2d';
      },
      get skins(): readonly string[] {
        return KuroCatEmbed.skins;
      },
      isDraggable: () => this.draggable,
      isTransparent: () => this.transparent,
      isOrbitEnabled: () => this.orbitEnabled,
      isSoundEnabled: () => this.sound,
      isPrivacyMode: () => this.engine.privacyMode,
      hasHeadphones: () => this.headphones,
      getCollar: () => this.collar,
      getLayout: () => this.layout,
      setSkin: (skin) => this.setSkin(skin),
      setMode: (mode) => this.setMode(mode),
      setLayout: (layout) => this.setLayout(layout),
      setTransparent: (on) => this.setTransparent(on),
      setCollar: (collar) => this.setCollar(collar),
      setHeadphones: (on) => this.setHeadphones(on),
      setDraggable: (on) => this.setDraggable(on),
      setOrbit: (on) => this.setOrbit(on),
      setSound: (on) => this.setSound(on),
      setPrivacyMode: (on) => this.setPrivacyMode(on),
      resetPosition: () => this.resetPosition(),
      trigger: (action) => {
        const fn = (this as unknown as Record<string, unknown>)[action];
        if (typeof fn === 'function') (fn as () => void).call(this);
      },
      destroy: () => this.destroy(),
    };
  }

  /** Open the built-in right-click menu at a viewport position (defaults to the pet's centre). */
  public openMenu(x?: number, y?: number): void {
    if (this.destroyed || !this.menu || !this.contextMenuEnabled) return;
    let px = x;
    let py = y;
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
      const r = this.root.getBoundingClientRect();
      px = r.left + r.width / 2;
      py = r.top + r.height / 2;
    }
    this.menu.open(px!, py!);
  }

  public closeMenu(): void {
    this.menu?.close();
  }

  /** `true` while the built-in menu is showing. */
  public get menuOpen(): boolean {
    return this.menu?.isOpen ?? false;
  }

  /** Enable / disable the built-in right-click menu at runtime (closes it if open). */
  public setContextMenu(on: boolean | KuroCatMenuOptions): void {
    if (on && typeof on === 'object') {
      // Options changed (e.g. hidden groups / language): rebuild the menu.
      this.menu?.destroy();
      this.initMenu(on);
      return;
    }
    this.contextMenuEnabled = on !== false;
    if (!this.contextMenuEnabled) this.menu?.close();
  }

  // --------------------------------------------------------------- public API

  /** Engine currently rendering (`'2d'` after a WebGL fallback). */
  public get currentMode(): RenderMode {
    return this.active3d ? '3d' : '2d';
  }

  public get currentSkin(): string {
    return this.skin.id;
  }

  /** Root host element. */
  public get element(): HTMLElement {
    return this.root;
  }

  public setMode(mode: RenderMode): void {
    this.mode = mode === '2d' ? '2d' : '3d';
    this.syncRenderEngine();
  }

  public setSkin(skin: string | CatSkinConfig): void {
    const next = typeof skin === 'string' ? SKIN_BY_ID.get(skin) : skin;
    if (!next) return;
    this.skin = next;
    this.root.setAttribute('aria-label', `KuroCat — ${next.name || next.id}`);
    this.engine.setCatAppearance(next.id, next);
    this.engine.setHeadphones(this.headphones && next.id !== 'dafeiyu');
    if (next.id !== 'dafeiyu') this.engine3d?.setCatSkin(next);
    this.syncRenderEngine();
  }

  public setLayout(layout: '65' | '108', orientation?: KeyboardOrientation): void {
    this.layout = layout === '108' ? '108' : '65';
    if (orientation) this.orient = orientation === 'viewer' ? 'viewer' : 'cat';
    this.engine.setKeyboardConfig(this.layout, this.orient);
    this.engine3d?.setKeyboardConfig(this.layout, this.orient);
  }

  public setTail(mode: TailKeyMode, keyIds?: string[]): void {
    this.tailMode = mode;
    if (keyIds) this.tailKeys = [...keyIds];
    this.engine.setTailKeyConfig(this.tailMode, this.tailKeys);
    this.engine3d?.setTailKeyConfig(this.tailMode, this.tailKeys);
  }

  public setCollar(collar: CollarColorId): void {
    this.collar = collar;
    this.engine3d?.setCollar(collar);
  }

  public setHeadphones(on: boolean): void {
    this.headphones = Boolean(on);
    this.engine.setHeadphones(this.headphones && this.skin.id !== 'dafeiyu');
    this.engine3d?.setHeadphones(this.headphones);
  }

  public setKeyBubbles(on: boolean): void {
    this.engine.showKeyBubbles = Boolean(on);
    if (this.engine3d) this.engine3d.showKeyBubbles = this.engine.showKeyBubbles;
  }

  public setSound(on: boolean): void {
    this.sound = Boolean(on);
    catAudio.setEnabled(this.sound);
  }

  public setPrivacyMode(on: boolean): void {
    this.engine.setPrivacyMode(Boolean(on));
    this.engine3d?.setPrivacyMode(Boolean(on));
  }

  public setScale(scale: number): void {
    const v = clamp(Number(scale) || 1, 0.2, 1.5);
    this.engine.setRenderScale(v);
    this.engine3d?.setRenderScale(v);
  }

  public setFpsCap(cap: 0 | 30 | 60): void {
    this.engine.setFpsCap(cap);
    this.engine3d?.setFpsCap(cap);
  }

  /** 3D only: when enabled, dragging on the pet orbits the camera instead of petting. */
  public setOrbit(enabled: boolean): void {
    this.orbitEnabled = Boolean(enabled);
    this.root.classList.toggle('kurocat-orbit-enabled', this.orbitEnabled && this.active3d);
    if (!this.orbitEnabled) this.engine3d?.resetOrbit();
  }

  /** Show only the character (strip the host box) or restore the host's own styling. */
  public setTransparent(on: boolean): void {
    this.applyTransparent(Boolean(on));
  }

  /** Enable / disable scruff dragging at runtime. Disabling also releases a parked Edge-Peek (the pet could not be pulled off the edge otherwise). */
  public setDraggable(enabled: boolean): void {
    this.draggable = Boolean(enabled);
    if (!this.draggable) {
      if (this.dragging) this.endDrag(true);
      if (this.dragPending) {
        this.dragPending = false;
        if (this.dragHoldTimer !== null) {
          window.clearTimeout(this.dragHoldTimer);
          this.dragHoldTimer = null;
        }
        this.dragPointerId = null;
      }
      this.setPeekEdge('none');
    }
    this.root.classList.toggle('kurocat-draggable', this.draggable);
  }

  /** Edge the pet is currently parked against in Edge-Peek mode (`'none'` when free-floating). */
  public get currentPeekEdge(): PeekEdge {
    return this.peekEdge;
  }

  /** Enable / disable Edge-Peek at runtime (a parked pet is released when disabled). */
  public setEdgePeek(on: boolean): void {
    this.edgePeekEnabled = Boolean(on);
    if (!this.edgePeekEnabled) {
      this.setPeekPreview('none');
      this.setPeekEdge('none');
    }
  }

  /** Current viewport-relative position of the host element (CSS pixels); `edge` is set while parked in Edge-Peek. */
  public getPosition(): KuroCatPosition {
    const pos = this.currentPosition();
    if (this.peekEdge !== 'none') pos.edge = this.peekEdge;
    return pos;
  }

  /**
   * Move the pet to a viewport position (same effect as dragging it there).
   * Pass `edge: 'left' | 'right'` to park it flush in Edge-Peek mode against that viewport edge
   * (y is kept); pass `null` to put it back to its original place in the host layout, release
   * any peek and clear the saved position.
   */
  public setPosition(pos: KuroCatPosition | null): void {
    if (pos === null) {
      if (this.dragging) this.endDrag(false);
      this.setPeekPreview('none');
      this.setPeekEdge('none');
      this.restoreHostStyle();
      this.savedPosition = null;
      if (this.persistPosition) {
        try {
          window.localStorage.removeItem(this.storageKey);
        } catch {
          // Ignore storage errors
        }
      }
      this.resize();
      this.emit('dragend', this.currentPosition());
      return;
    }
    const rect = this.root.getBoundingClientRect();
    const next = this.clampToViewport(
      Number.isFinite(pos.x) ? pos.x : rect.left,
      Number.isFinite(pos.y) ? pos.y : rect.top,
      rect.width || 200,
      rect.height || 200,
    );
    this.promoteToFixed(next.x, next.y, rect.width || 200, rect.height || 200);
    const edge = pos.edge === 'left' || pos.edge === 'right' ? pos.edge : 'none';
    if (edge !== 'none' && this.edgePeekEnabled) {
      this.snapToPeekEdge(edge);
      this.setPeekEdge(edge);
      next.x = this.currentPosition().x;
      next.y = this.currentPosition().y;
      next.edge = edge;
    } else {
      this.setPeekEdge('none');
    }
    this.savedPosition = next;
    if (this.persistPosition) this.persist(next);
    this.resize();
    this.emit('dragend', next);
  }

  /** Puts the pet back to its original place in the host layout (alias of `setPosition(null)`). */
  public resetPosition(): void {
    this.setPosition(null);
  }

  /** Manually re-measure the host element (normally automatic via ResizeObserver). */
  public resize(): void {
    if (this.destroyed) return;
    this.engine.resize();
    this.engine3d?.resize();
  }

  /** Pause rendering (keeps the instance alive; call `start()` to resume). */
  public stop(): void {
    this.engine.stop();
    this.engine3d?.stop();
  }

  public start(): void {
    if (this.active3d) this.engine3d?.start();
    else this.engine.start();
  }

  // --- Programmatic input (for hosts that want to drive the cat from their own data) ---

  /** Feed a Windows virtual-key code (same VK space as the desktop backend). */
  public keyDown(vk: number, repeat = false): void {
    this.engine.onKeyDown(vk, repeat);
    this.engine3d?.onKeyDown(vk, repeat);
  }

  public keyUp(vk: number): void {
    this.engine.onKeyUp(vk);
    this.engine3d?.onKeyUp(vk);
  }

  /** Feed a DOM KeyboardEvent (host may forward events from an iframe, editor, etc.). */
  public keyEvent(e: KeyboardEvent): void {
    const vk = keyboardEventToVk(e);
    if (vk === null) return;
    if (e.type === 'keydown') this.keyDown(vk, e.repeat);
    else if (e.type === 'keyup') this.keyUp(vk);
  }

  public mouseDown(button: 'left' | 'right' | 'middle' = 'left'): void {
    this.pressMouse(button);
  }

  public mouseUp(button: 'left' | 'right' | 'middle' = 'left'): void {
    this.engine.onMouseUp(button);
    this.engine3d?.onMouseUp(button);
  }

  public mouseWheel(): void {
    this.engine.onMouseWheel();
    this.engine3d?.onMouseWheel();
  }

  /** Normalized (0..1) cursor position inside the host element — drives gaze & the on-screen mouse. */
  public pointerMove(nx: number, ny: number): void {
    const x = clamp(Number(nx) || 0, 0, 1);
    const y = clamp(Number(ny) || 0, 0, 1);
    const rect = this.root.getBoundingClientRect();
    this.engine.onGlobalMouseMove(x, y);
    if (this.engine3d) this.engine3d.onPointerMove(rect.left + x * rect.width, rect.top + y * rect.height, true, true);
    else {
      const { w: lw, h: lh } = this.engine.getLogicalSize();
      const fit = Math.min((rect.width * 0.86) / lw, (rect.height * 0.86) / lh);
      const ox = (rect.width - lw * fit) * 0.5;
      const oy = (rect.height - lh * fit) * 0.52;
      const relX = (x * rect.width - ox) / Math.max(1, lw * fit);
      const relY = (y * rect.height - oy) / Math.max(1, lh * fit);
      this.engine.onWindowCursor(relX, relY, true);
    }
  }

  /** Privacy-safe "user is typing a password" signal: closes eyes without revealing keys. */
  public privacyTyping(): void {
    this.engine.onPrivacyTyping();
    this.engine3d?.onPrivacyTyping();
  }

  // --- Interaction demos (mirror the desktop / playground triggers) ---

  public curious(durationMs = 3600): void {
    this.engine.triggerCuriousDemo(durationMs);
    this.engine3d?.triggerCuriousDemo(durationMs / 1000);
  }

  public grumpy(): void {
    this.engine.triggerCrossDemo();
    this.engine3d?.triggerCrossDemo();
  }

  public sleep(): void {
    this.engine.triggerSleepDemo();
    this.engine3d?.triggerSleepDemo();
  }

  public wake(): void {
    this.engine.triggerWakeDemo();
    this.engine3d?.triggerWakeDemo();
  }

  public happy(durationMs = 2600): void {
    this.engine.triggerHappyDemo(durationMs);
    this.engine3d?.triggerHappyDemo(durationMs / 1000);
  }

  public tailPat(): void {
    this.engine.triggerTailPatDemo();
    this.engine3d?.triggerTailPatDemo();
  }

  public boop(): void {
    this.engine.triggerBoopDemo();
    this.engine3d?.triggerBoopDemo();
  }

  public chinScratch(durationMs = 2800): void {
    this.engine.triggerChinScratchDemo(durationMs);
    this.engine3d?.triggerChinScratchDemo(durationMs / 1000);
  }

  public tailPoke(): void {
    this.engine.triggerTailPokeDemo();
    this.engine3d?.triggerTailPokeDemo();
  }

  public scruff(durationMs = 2600): void {
    this.engine.triggerScruffDemo(durationMs);
    this.engine3d?.triggerScruffDemo(durationMs / 1000);
  }

  public doze(): void {
    this.engine.triggerDozeDemo();
    this.engine3d?.triggerDozeDemo();
  }

  public yawn(): void {
    this.engine.triggerYawnDemo();
    this.engine3d?.triggerYawnDemo();
  }

  public stretch(): void {
    this.engine.triggerStretchDemo();
    this.engine3d?.triggerStretchDemo();
  }

  public groom(): void {
    this.engine.triggerGroomDemo();
    this.engine3d?.triggerGroomDemo();
  }

  public knead(): void {
    this.engine.triggerKneadDemo();
    this.engine3d?.triggerKneadDemo();
  }

  // ------------------------------------------------------------------ teardown

  /** Remove listeners, stop loops, dispose WebGL and detach from the host element. */
  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.dragHoldTimer !== null) {
      window.clearTimeout(this.dragHoldTimer);
      this.dragHoldTimer = null;
    }
    if (this.dragging) {
      this.root.classList.remove('kurocat-dragging');
      this.engine.setDragging(false);
      this.engine3d?.setDragging(false);
      if (this.dragPointerId !== null) {
        try {
          this.root.releasePointerCapture(this.dragPointerId);
        } catch {
          // Already released
        }
      }
    }
    this.dragging = false;
    this.dragPending = false;
    this.dragPointerId = null;
    this.peekPreviewEdge = 'none';
    this.peekCandidateEdge = 'none';
    this.pulledFromEdge = 'none';
    this.peekEdge = 'none';
    this.menu?.destroy();
    this.menu = null;
    for (const [target, type, fn, opts] of this.handlers) target.removeEventListener(type, fn, opts);
    this.handlers.length = 0;
    this.ro?.disconnect();
    this.ro = null;
    this.engine.stop();
    this.engine.releaseCachedResources();
    this.engine3d?.dispose();
    this.engine3d = null;
    for (const set of Object.values(this.listeners)) set.clear();
    // Undo positioning first (it restores the pre-drag `style` attribute wholesale), THEN put the
    // host's own box back — otherwise the pre-drag snapshot (taken while transparent) would win.
    this.restoreHostStyle();
    this.applyTransparent(false);
    this.root.removeAttribute('data-kurocat-transparent');
    this.root.classList.remove(
      'kurocat-root',
      'kurocat-petting',
      'kurocat-orbit-enabled',
      'kurocat-orbit-dragging',
      'kurocat-draggable',
      'kurocat-dragging',
      'kurocat-transparent',
      'kurocat-peek-left',
      'kurocat-peek-right',
    );
    this.root.removeAttribute('data-kurocat-peek');
    delete this.root.__kurocat;
    this.root.removeAttribute('role');
    this.root.removeAttribute('aria-label');
    this.canvas2d.remove();
    this.canvas3d.remove();
  }
}

// `window.KuroCat` is the class itself (so `new KuroCat({...})` and `KuroCat.skins` both work),
// regardless of how a bundler shapes the IIFE namespace object.
if (typeof window !== 'undefined') {
  window.KuroCat = KuroCatEmbed;
}

export type { CatHitZone, CatSkinConfig, CollarColorId, KeyboardOrientation, KuroCatMenuLang, KuroCatMenuOptions, PeekEdge, TailKeyMode };
