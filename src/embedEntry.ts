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
  type TailKeyMode,
} from './catEngine';
import { catAudio } from './audio';
import { DEFAULT_BUILTIN_CATS, type CatSkinConfig } from './catSkins';
import { keyboardEventToVk } from '../website/src/webKeyMap';
import { BUILTIN_WEB_CATS } from '../website/src/builtinCats';
import type { CollarColorId, KuroCatEngine3D } from './catEngine3d';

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
  private listeners: ListenerMap = { ready: new Set(), tap: new Set(), fallback: new Set(), sleep: new Set() };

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
  };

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

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.root);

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
      if (this.orbitDragging) {
        this.orbitDragging = false;
        this.root.classList.remove('kurocat-orbit-dragging');
        return;
      }
      this.releaseMouse(e.button);
    }) as EventListener);

    this.addListener(window, 'wheel', (() => {
      this.engine.onMouseWheel();
      this.engine3d?.onMouseWheel();
    }) as EventListener, { passive: true });

    this.addListener(window, 'blur', (() => {
      this.engine.onMouseUp('left');
      this.engine.onMouseUp('right');
      this.engine.onMouseUp('middle');
      this.engine3d?.onMouseUp('left');
      this.engine3d?.onMouseUp('right');
      this.engine3d?.onMouseUp('middle');
    }) as EventListener);
  }

  private bindPointer(): void {
    this.addListener(this.root, 'pointerdown', ((e: PointerEvent) => {
      e.preventDefault();
      const btn = e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left';
      this.pressMouse(btn);

      if (this.active3d && this.orbitEnabled && this.engine3d) {
        this.orbitDragging = true;
        this.orbitX = e.clientX;
        this.orbitY = e.clientY;
        this.root.classList.add('kurocat-orbit-dragging');
        this.root.setPointerCapture?.(e.pointerId);
        return;
      }

      const zone = this.active3d && this.engine3d
        ? this.engine3d.onCatTapAtClientPoint(e.clientX, e.clientY)
        : this.engine.onCatTapAtClientPoint(e.clientX, e.clientY);
      if (zone) this.emit('tap', zone);
    }) as EventListener);

    this.addListener(this.root, 'contextmenu', ((e: Event) => e.preventDefault()) as EventListener);

    this.addListener(this.root, 'pointerleave', (() => {
      this.setPetting(false);
    }) as EventListener);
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
    const overHead = inside && relX >= 0.3 && relX <= 0.72 && relY >= 0.14 && relY <= 0.52;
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
    for (const [target, type, fn, opts] of this.handlers) target.removeEventListener(type, fn, opts);
    this.handlers.length = 0;
    this.ro?.disconnect();
    this.ro = null;
    this.engine.stop();
    this.engine.releaseCachedResources();
    this.engine3d?.dispose();
    this.engine3d = null;
    for (const set of Object.values(this.listeners)) set.clear();
    this.root.classList.remove(
      'kurocat-root',
      'kurocat-petting',
      'kurocat-orbit-enabled',
      'kurocat-orbit-dragging',
    );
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

export type { CatHitZone, CatSkinConfig, CollarColorId, KeyboardOrientation, TailKeyMode };
