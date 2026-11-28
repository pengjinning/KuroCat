/**
 * KuroCat Web Embed — built-in right-click settings menu.
 *
 * The SDK owns the `contextmenu` event on the host element (it already suppresses the native
 * menu there), so this module turns that event into a small native-feeling popup with the pet's
 * runtime settings: skin, appearance, behaviour, engine, emotes and instance lifecycle.
 *
 * Everything is self-contained: the DOM is appended to `<body>` (so it is never clipped by the
 * host), the styles live in `embed.css` under `.kurocat-ctx`, and nothing leaks into the host
 * page. Labels follow the page language (`<html lang>` → `navigator.language`): Chinese for
 * `zh*`, English otherwise.
 */
import type { CollarColorId } from './catEngine3d';

export type KuroCatMenuLang = 'zh' | 'en';

export interface KuroCatMenuOptions {
  /** Force a language instead of detecting it from the page. */
  lang?: KuroCatMenuLang;
  /**
   * Hide top-level groups by id: `'skin' | 'appearance' | 'behaviour' | 'engine' | 'emotes' | 'instance'`.
   * Lets a host trim the menu to what it supports without reimplementing it.
   */
  hide?: Array<'skin' | 'appearance' | 'behaviour' | 'engine' | 'emotes' | 'instance'>;
}

/** Read-only view of the instance the menu needs. Implemented by `KuroCatEmbed`. */
export interface KuroCatMenuHost {
  readonly currentSkin: string;
  readonly currentMode: '2d' | '3d';
  readonly skins: readonly string[];
  isDraggable(): boolean;
  isTransparent(): boolean;
  isOrbitEnabled(): boolean;
  isSoundEnabled(): boolean;
  isPrivacyMode(): boolean;
  hasHeadphones(): boolean;
  getCollar(): CollarColorId;
  getLayout(): '65' | '108';
  setSkin(skin: string): void;
  setMode(mode: '2d' | '3d'): void;
  setLayout(layout: '65' | '108'): void;
  setTransparent(on: boolean): void;
  setCollar(collar: CollarColorId): void;
  setHeadphones(on: boolean): void;
  setDraggable(on: boolean): void;
  setOrbit(on: boolean): void;
  setSound(on: boolean): void;
  setPrivacyMode(on: boolean): void;
  resetPosition(): void;
  /** Emote / action trigger by method name; unknown names are ignored. */
  trigger(action: string): void;
  destroy(): void;
}

type L = Record<string, string>;

const ZH: L = {
  skin: '皮肤',
  appearance: '外观',
  behaviour: '行为',
  engine: '引擎',
  emotes: '表情与动作',
  instance: '实例',
  transparent: '透明模式（只显示猫，不带背景框）',
  collar: '项圈',
  headphones: '耳机',
  drag: '任意拖动',
  orbit: '拖动时 360° 旋转视角（3D）',
  sound: '音效',
  privacy: '隐私模式（闭眼，不显示按键）',
  resetPosition: '位置归位',
  mode: '渲染模式',
  layout: '键盘布局',
  destroy: '销毁实例',
  recreate: '重新创建实例',
  on: '开',
  off: '关',
  yes: '✓',
  default: '默认',
  'skin:black': '小黑猫',
  'skin:ragdoll': '布偶猫',
  'skin:orange-tabby': '橘猫',
  'skin:calico': '三花猫',
  'skin:tuxedo': '奶牛猫',
  'skin:siamese': '暹罗猫',
  'skin:dafeiyu': '大肥鱼（仅 2D）',
  'collar:none': '无',
  'collar:red': '红',
  'collar:blue': '蓝',
  'collar:pink': '粉',
  'collar:green': '绿',
  'mode:3d': '3D（WebGL）',
  'mode:2d': '2D（Canvas）',
  'layout:65': '65%',
  'layout:108': '108',
  'act:curious': '😮 好奇',
  'act:grumpy': '😠 生气',
  'act:sleep': '💤 睡觉',
  'act:wake': '⏰ 叫醒',
  'act:happy': '😊 开心',
  'act:boop': '👉 戳鼻子',
  'act:chin': '🤚 挠下巴',
  'act:tailpoke': '🐾 戳尾巴',
  'act:knead': '🍞 踩奶',
};

const EN: L = {
  skin: 'Skin',
  appearance: 'Appearance',
  behaviour: 'Behaviour',
  engine: 'Engine',
  emotes: 'Emotes & actions',
  instance: 'Instance',
  transparent: 'Transparent (cat only, no box)',
  collar: 'Collar',
  headphones: 'Headphones',
  drag: 'Drag anywhere',
  orbit: '360° orbit on drag (3D)',
  sound: 'Sound',
  privacy: 'Privacy mode (eyes closed)',
  resetPosition: 'Reset position',
  mode: 'Render mode',
  layout: 'Keyboard layout',
  destroy: 'Destroy instance',
  recreate: 'Recreate instance',
  on: 'on',
  off: 'off',
  yes: '✓',
  default: 'default',
  'skin:black': 'Black cat',
  'skin:ragdoll': 'Ragdoll',
  'skin:orange-tabby': 'Orange tabby',
  'skin:calico': 'Calico',
  'skin:tuxedo': 'Tuxedo',
  'skin:siamese': 'Siamese',
  'skin:dafeiyu': 'BigFish (2D only)',
  'collar:none': 'None',
  'collar:red': 'Red',
  'collar:blue': 'Blue',
  'collar:pink': 'Pink',
  'collar:green': 'Green',
  'mode:3d': '3D (WebGL)',
  'mode:2d': '2D (Canvas)',
  'layout:65': '65%',
  'layout:108': '108',
  'act:curious': '😮 Curious',
  'act:grumpy': '😠 Grumpy',
  'act:sleep': '💤 Sleep',
  'act:wake': '⏰ Wake',
  'act:happy': '😊 Happy',
  'act:boop': '👉 Boop nose',
  'act:chin': '🤚 Chin scratch',
  'act:tailpoke': '🐾 Tail poke',
  'act:knead': '🍞 Knead',
};

const SKIN_ORDER = ['black', 'ragdoll', 'orange-tabby', 'calico', 'tuxedo', 'siamese', 'dafeiyu'];
const COLLARS: CollarColorId[] = ['none', 'red', 'blue', 'pink', 'green'];
const ACTIONS = ['curious', 'grumpy', 'sleep', 'wake', 'happy', 'boop', 'chin', 'tailpoke', 'knead'];

type MenuItem =
  | { sep: true }
  | {
      key: string;
      label: string;
      state?: string;
      check?: boolean;
      disabled?: boolean;
      run?: () => void;
      children?: () => MenuItem[];
    };

interface Level {
  items: MenuItem[];
  el: HTMLElement;
  parentBtn: HTMLButtonElement | null;
  parentItem: MenuItem | null;
}

/** Detects the menu language from the document, falling back to the browser language. */
export function detectMenuLang(force?: KuroCatMenuLang): KuroCatMenuLang {
  if (force) return force;
  const html = typeof document !== 'undefined' ? document.documentElement?.lang ?? '' : '';
  if (/^zh/i.test(html)) return 'zh';
  if (html && /[a-z]{2}/i.test(html)) return 'en';
  return /^zh/i.test(typeof navigator !== 'undefined' ? navigator.language : '') ? 'zh' : 'en';
}

export class KuroCatContextMenu {
  private readonly host: KuroCatMenuHost;
  private readonly lang: KuroCatMenuLang;
  private readonly hidden: Set<string>;
  private readonly t: (key: string) => string;
  private levels: Level[] = [];
  private bound = false;
  /** Reports open/close transitions so the host can mirror them as an SDK event. */
  public onToggle: ((open: boolean) => void) | null = null;

  constructor(host: KuroCatMenuHost, options: KuroCatMenuOptions = {}) {
    this.host = host;
    this.lang = detectMenuLang(options.lang);
    this.hidden = new Set(options.hide ?? []);
    const dict = this.lang === 'zh' ? ZH : EN;
    this.t = (key: string) => dict[key] ?? key;
  }

  public get isOpen(): boolean {
    return this.levels.length > 0;
  }

  public open(x: number, y: number): void {
    this.close();
    this.pushLevel(this.rootItems(), null, null);
    this.place(this.levels[0].el, x, y);
    this.bind();
    this.focusFirst(this.levels[0]);
    this.onToggle?.(true);
  }

  public close(): void {
    if (!this.levels.length) return;
    while (this.levels.length) this.pop();
    this.onToggle?.(false);
  }

  public destroy(): void {
    this.close();
    this.onToggle = null;
  }

  // ------------------------------------------------------------------ model

  private join(parts: Array<string | false | undefined>): string {
    const s = parts.filter(Boolean).join(' · ');
    return s || this.t('default');
  }

  private rootItems(): MenuItem[] {
    const h = this.host;
    const items: MenuItem[] = [];
    if (!this.hidden.has('skin')) {
      items.push({
        key: 'skin',
        label: this.t('skin'),
        state: this.t(`skin:${h.currentSkin}`),
        children: () =>
          h.skins
            .filter((id) => SKIN_ORDER.includes(id))
            .sort((a, b) => SKIN_ORDER.indexOf(a) - SKIN_ORDER.indexOf(b))
            .map((id) => ({
              key: `skin:${id}`,
              label: this.t(`skin:${id}`),
              check: h.currentSkin === id,
              run: () => h.setSkin(id),
            })),
      });
    }
    if (!this.hidden.has('appearance')) {
      items.push({
        key: 'appearance',
        label: this.t('appearance'),
        state: this.join([h.isTransparent() && 'transparent', h.getCollar() !== 'none' && this.t(`collar:${h.getCollar()}`), h.hasHeadphones() && 'headphones']),
        children: () => [
          { key: 'transparent', label: this.t('transparent'), check: h.isTransparent(), run: () => h.setTransparent(!h.isTransparent()) },
          {
            key: 'collar',
            label: this.t('collar'),
            state: this.t(`collar:${h.getCollar()}`),
            children: () => COLLARS.map((c) => ({ key: `collar:${c}`, label: this.t(`collar:${c}`), check: h.getCollar() === c, run: () => h.setCollar(c) })),
          },
          { key: 'headphones', label: this.t('headphones'), check: h.hasHeadphones(), run: () => h.setHeadphones(!h.hasHeadphones()) },
        ],
      });
    }
    if (!this.hidden.has('behaviour')) {
      items.push({
        key: 'behaviour',
        label: this.t('behaviour'),
        state: this.join([h.isDraggable() && 'drag', h.isOrbitEnabled() && 'orbit', h.isSoundEnabled() && 'sound', h.isPrivacyMode() && 'privacy']),
        children: () => [
          { key: 'drag', label: this.t('drag'), check: h.isDraggable(), run: () => h.setDraggable(!h.isDraggable()) },
          { key: 'orbit', label: this.t('orbit'), check: h.isOrbitEnabled(), run: () => h.setOrbit(!h.isOrbitEnabled()) },
          { key: 'sound', label: this.t('sound'), check: h.isSoundEnabled(), run: () => h.setSound(!h.isSoundEnabled()) },
          { key: 'privacy', label: this.t('privacy'), check: h.isPrivacyMode(), run: () => h.setPrivacyMode(!h.isPrivacyMode()) },
          { key: 'resetPosition', label: this.t('resetPosition'), disabled: !h.isDraggable(), run: () => h.resetPosition() },
        ],
      });
    }
    if (!this.hidden.has('engine')) {
      items.push({
        key: 'engine',
        label: this.t('engine'),
        state: `${h.currentMode.toUpperCase()} · ${this.t(`layout:${h.getLayout()}`)}`,
        children: () => [
          {
            key: 'mode',
            label: this.t('mode'),
            state: this.t(`mode:${h.currentMode}`),
            children: () => [
              { key: 'mode:3d', label: this.t('mode:3d'), check: h.currentMode === '3d', run: () => h.setMode('3d') },
              { key: 'mode:2d', label: this.t('mode:2d'), check: h.currentMode === '2d', run: () => h.setMode('2d') },
            ],
          },
          {
            key: 'layout',
            label: this.t('layout'),
            state: this.t(`layout:${h.getLayout()}`),
            children: () => [
              { key: 'layout:65', label: this.t('layout:65'), check: h.getLayout() === '65', run: () => h.setLayout('65') },
              { key: 'layout:108', label: this.t('layout:108'), check: h.getLayout() === '108', run: () => h.setLayout('108') },
            ],
          },
        ],
      });
    }
    if (!this.hidden.has('emotes')) {
      items.push({
        key: 'emotes',
        label: this.t('emotes'),
        children: () =>
          ACTIONS.map((a) => ({
            key: `act:${a}`,
            label: this.t(`act:${a}`),
            run: () => h.trigger(a),
          })),
      });
    }
    if (!this.hidden.has('instance')) {
      items.push({ sep: true });
      items.push({ key: 'destroy', label: this.t('destroy'), run: () => h.destroy() });
    }
    return items;
  }

  // -------------------------------------------------------------------- dom

  private pushLevel(items: MenuItem[], parentBtn: HTMLButtonElement | null, parentItem: MenuItem | null): Level {
    const el = document.createElement('div');
    el.className = 'kurocat-ctx';
    el.setAttribute('role', 'menu');
    for (const item of items) {
      if ('sep' in item) {
        const s = document.createElement('div');
        s.className = 'kurocat-ctx-sep';
        s.setAttribute('role', 'separator');
        el.appendChild(s);
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kurocat-ctx-item';
      btn.setAttribute('role', 'menuitem');
      btn.tabIndex = -1;
      if (item.disabled) btn.setAttribute('disabled', '');
      const check = document.createElement('span');
      check.className = `kurocat-ctx-check${item.check ? '' : ' kurocat-ctx-off'}`;
      check.textContent = this.t('yes');
      btn.appendChild(check);
      const label = document.createElement('span');
      label.className = 'kurocat-ctx-grow';
      label.textContent = item.label;
      btn.appendChild(label);
      if (item.state) {
        const s = document.createElement('span');
        s.className = 'kurocat-ctx-state';
        s.textContent = item.state;
        btn.appendChild(s);
      }
      if (item.children) {
        const caret = document.createElement('span');
        caret.className = 'kurocat-ctx-caret';
        caret.textContent = '›';
        btn.appendChild(caret);
      }
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (item.disabled) return;
        if (item.children) {
          // Toggle: clicking the row whose child is already open closes it (touch / keyboard).
          const top = this.levels[this.levels.length - 1];
          if (top && top.parentBtn === btn) this.pop();
          else this.openChild(btn, item);
          return;
        }
        item.run?.();
        this.close();
      });
      btn.addEventListener('pointerenter', () => {
        // Hover-to-open (desktop pointer). Drop any level hanging off a different row of
        // this level, then open this row's child if it has one and is not already open.
        if (window.matchMedia('(pointer: coarse)').matches) return;
        const depth = this.levels.findIndex((l) => l.el.contains(btn));
        if (depth < 0) return;
        while (this.levels.length > depth + 1) this.pop();
        const top = this.levels[this.levels.length - 1];
        if (item.children && !item.disabled && top.parentBtn !== btn) this.openChild(btn, item);
      });
      el.appendChild(btn);
    }
    document.body.appendChild(el);
    const level = { items, el, parentBtn, parentItem };
    this.levels.push(level);
    if (parentBtn) parentBtn.classList.add('kurocat-ctx-open');
    return level;
  }

  private openChild(btn: HTMLButtonElement, item: Exclude<MenuItem, { sep: true }>): void {
    const r = btn.getBoundingClientRect();
    this.pushLevel(item.children!(), btn, item);
    // 2px gutter so the child never covers the parent row the cursor is on.
    this.place(this.levels[this.levels.length - 1].el, r.right + 2, r.top - 6, r);
  }

  private pop(): void {
    const top = this.levels.pop();
    if (!top) return;
    top.el.remove();
    top.parentBtn?.classList.remove('kurocat-ctx-open');
    if (!this.levels.length) this.unbind();
  }

  private place(el: HTMLElement, x: number, y: number, anchor?: DOMRect): void {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = x;
    let top = y;
    if (left + w > vw - 8) left = Math.max(8, vw - w - 8);
    if (top + h > vh - 8) top = Math.max(8, vh - h - 8);
    // Submenu cannot sit beside its parent (no room on the right): prefer the parent's left
    // side, and only as a last resort overlap the parent with a small offset so sibling rows
    // stay hoverable.
    if (anchor && left < anchor.right && left + w > anchor.left) {
      const leftSide = anchor.left - w - 2;
      left = leftSide >= 8 ? leftSide : Math.max(8, anchor.left + 14);
    }
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  private focusFirst(level: Level, preferred?: string): void {
    const btns = [...level.el.querySelectorAll<HTMLButtonElement>(':scope > .kurocat-ctx-item:not([disabled])')];
    const btn = (preferred && btns.find((b) => b.querySelector('.kurocat-ctx-grow')?.textContent === preferred)) || btns[0];
    btn?.focus({ preventScroll: true });
  }

  // -------------------------------------------------------------- dismiss

  private bind(): void {
    if (this.bound) return;
    this.bound = true;
    document.addEventListener('pointerdown', this.onOutsidePointer, true);
    document.addEventListener('keydown', this.onKey, true);
    document.addEventListener('contextmenu', this.onContextMenu, true);
    window.addEventListener('resize', this.closeRef);
    // Window (page) scroll only — NOT capture phase, otherwise scrolling inside the menu itself
    // or any host scroller would close it. `scroll` on `window` does not bubble, so this is
    // effectively "the page scrolled".
    window.addEventListener('scroll', this.closeRef, { passive: true });
  }

  private unbind(): void {
    if (!this.bound) return;
    this.bound = false;
    document.removeEventListener('pointerdown', this.onOutsidePointer, true);
    document.removeEventListener('keydown', this.onKey, true);
    document.removeEventListener('contextmenu', this.onContextMenu, true);
    window.removeEventListener('resize', this.closeRef);
    window.removeEventListener('scroll', this.closeRef);
  }

  private readonly closeRef = (): void => this.close();

  private readonly onOutsidePointer = (e: Event): void => {
    const target = e.target as Element | null;
    if (!target?.closest?.('.kurocat-ctx')) this.close();
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    // Right-click inside the menu closes it and swallows the native menu.
    if ((e.target as Element | null)?.closest?.('.kurocat-ctx')) {
      e.preventDefault();
      this.close();
    }
  };

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (this.levels.length > 1) this.pop();
      else this.close();
      return;
    }
    const lvl = this.levels[this.levels.length - 1];
    if (!lvl) return;
    const items = [...lvl.el.querySelectorAll<HTMLButtonElement>(':scope > .kurocat-ctx-item:not([disabled])')];
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      items[(idx + dir + items.length) % items.length].focus();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      (items[idx] ?? items[0]).click();
    } else if (e.key === 'ArrowLeft' && this.levels.length > 1) {
      e.preventDefault();
      e.stopPropagation();
      this.pop();
      const parentItem = lvl.parentItem;
      this.focusFirst(this.levels[this.levels.length - 1], parentItem && 'label' in parentItem ? parentItem.label : undefined);
    } else if (e.key === 'Tab') {
      e.preventDefault();
    }
  };
}
