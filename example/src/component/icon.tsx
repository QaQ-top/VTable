import type { ReactElement } from 'react';
import { useEffect, useState } from 'react';
import type { IGraphic, IGroup } from '@visactor/vtable/es/vrender';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { ICON_DEFAULT_COLOR, ICON_DEFAULT_SIZE } from '../const';

// 解析后的图标条目：保留每个 <path> 的 d 和 fill，
// 多色图标（folder 绿 + 对勾绿）逐 path 着色不会互相覆盖。
interface IconPath {
  /** path 'd' */
  d: string;
  /** path 上的 fill；缺失则继承调用方传入的颜色 */
  fill?: string;
}

interface IconEntry {
  paths: IconPath[];
  viewBox: string;
  /** 至少一个 path 自带 fill → 多色，否则视为单色 */
  multiColor: boolean;
}

const ICON_MAP: Record<string, IconEntry> = {};
let readyPromise: Promise<void> | null = null;

// iconfont 加载完成订阅：调用方在订阅里调 stage.renderNextFrame() 等重绘动作。
const iconReadyListeners = new Set<() => void>();
function notifyReady() {
  iconReadyListeners.forEach(cb => cb());
}

/**
 * 订阅 iconfont 加载完成。返回取消订阅函数。
 * 调用时已加载则下一微任务触发一次；未加载则在加载完成时同步触发。
 */
function onIconfontReady(cb: () => void): () => void {
  if (Object.keys(ICON_MAP).length > 0) {
    Promise.resolve().then(cb);
    return () => undefined;
  }
  iconReadyListeners.add(cb);
  return () => {
    iconReadyListeners.delete(cb);
  };
}

// 已订阅的 group → 取消订阅函数。WeakMap 随 group 被 GC 自动清理，
// 避免 cell 销毁后脏订阅堆积。同一 group 二次进入 Icon 渲染时直接复用旧订阅，
// 不会重复 add 进 iconReadyListeners。
const subscribedGroups = new WeakMap<IGroup, () => void>();

function parseIconfontJs(js: string): void {
  const re = /<symbol[^>]*\bid="([^"]+)"[^>]*\bviewBox="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/g;
  const pathRe = /<path\b([^>]*?)\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(js))) {
    const paths: IconPath[] = [];
    let pm: RegExpExecArray | null;
    while ((pm = pathRe.exec(m[3]))) {
      const dM = /\bd="([^"]+)"/.exec(pm[1]);
      if (!dM) continue;
      paths.push({ d: dM[1], fill: /\bfill="([^"]+)"/.exec(pm[1])?.[1] });
    }
    if (paths.length === 0) continue;
    ICON_MAP[m[1].replace(/^icon-/, '')] = {
      paths,
      viewBox: m[2],
      multiColor: new Set(paths.map(p => p.fill)).size > 1
    };
  }
}

function loadIconfont(url: string = '/font/iconfont.js'): Promise<void> {
  if (Object.keys(ICON_MAP).length > 0) return Promise.resolve();
  if (readyPromise) return readyPromise;
  readyPromise = fetch(url)
    .then(r => r.text())
    .then(text => {
      parseIconfontJs(text);
      notifyReady();
    })
    .catch(err => {
      readyPromise = null;
      console.warn('[Icon] load iconfont.js failed', err);
    });
  return readyPromise;
}

// 监听 iconfont 加载完成（已加载时立即 true）
export function useIconfontReady(url?: string | boolean): boolean {
  const [ready, setReady] = useState(Object.keys(ICON_MAP).length > 0);
  useEffect(() => {
    let cancelled = false;
    if (url) {
      loadIconfont(typeof url === 'string' ? url : undefined).then(() => {
        if (!cancelled) setReady(true);
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);
  return ready;
}

// 生成图标的 SVG dataURL（多色保留 path fill，单色用 opts.color 覆盖）
export function iconToDataUrl(type: string, opts: { size?: number; color?: string } = {}): string | undefined {
  const entry = ICON_MAP[type];
  if (!entry) return undefined;
  const size = opts.size ?? 16;
  const inner = entry.paths
    .map(p => {
      const fill = opts.color ?? p.fill;
      return fill ? `<path d="${p.d}" fill="${fill}"/>` : `<path d="${p.d}"/>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${entry.viewBox}" width="${size}" height="${size}">${inner}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const VIEWBOX_SIZE = 1024;

export interface IconProps {
  type?: string;
  size?: number;
  /** 默认色（覆盖 iconfont 自带 fill） */
  color?: string;
  /** 鼠标悬浮时整体覆盖色（多色图标不生效） */
  hoverColor?: string;
  /** 鼠标按下时整体覆盖色（多色图标不生效） */
  activeColor?: string;
  /** 点击回调 */
  onClick?: (e: unknown) => void;
  /** 鼠标悬浮回调（hoverColor 已自动处理时可省） */
  onHover?: (hovered: boolean) => void;
}

export default function Icon({ attribute: opts }: { attribute: IconProps }): ReactElement | null {
  const type = opts.type;
  const entry = type ? ICON_MAP[type] : undefined;
  const size = opts.size ?? ICON_DEFAULT_SIZE;
  const userColor = opts.color;
  const hoverColor = opts.hoverColor;
  const activeColor = opts.activeColor;
  const scale = size / VIEWBOX_SIZE;
  const cursor = opts.onClick || opts.onHover || hoverColor || activeColor ? 'pointer' : undefined;
  const group = graphicCreator.group?.({
    width: size,
    height: size,
    cursor
  }) as IGroup | undefined;

  const fillGroup = (entry: IconEntry) => {
    if (!group?.add) return;
    for (const p of entry.paths) {
      // 多色保留每个 path 自己的 fill，单色统一用 userColor 覆盖
      const fill = entry.multiColor
        ? p.fill ?? ICON_DEFAULT_COLOR
        : userColor ?? p.fill ?? ICON_DEFAULT_COLOR;
      const child = graphicCreator.path?.({
        path: p.d,
        scaleX: scale,
        scaleY: scale,
        fill,
        cursor
      });
      if (child) group.add(child);
    }
  };

  // 延迟到回调里取 children：group.add 完子 path 后引用才稳定
  const getChildren = () => (group?.children || []) as IGraphic[];
  // 回调时刻查 entry：闭包里的 entry 是首次渲染时的快照，iconfont 异步加载时不准
  const getEntry = () => (type ? ICON_MAP[type] : undefined);
  // 单色图标的默认色：未 hover、未 active 时各 path 共用的基准色
  const idleColor = () => userColor ?? getEntry()?.paths[0]?.fill ?? ICON_DEFAULT_COLOR;

  // 多色图标不响应交互染色，单色图标全部 path 同步改色
  const applyColor = (color: string) => {
    if (getEntry()?.multiColor) return;
    const children = getChildren();
    children.forEach(c => c.setAttribute('fill', color));
    group.stage?.renderNextFrame();
  };

  let hovered = false;

  group.addEventListener?.('mouseenter', () => {
    hovered = true;
    if (hoverColor) applyColor(hoverColor);
    opts.onHover?.(true);
  });
  group.addEventListener?.('mouseleave', () => {
    hovered = false;
    if (hoverColor) applyColor(idleColor());
    opts.onHover?.(false);
  });
  group.addEventListener?.('mousedown', () => {
    if (activeColor) applyColor(activeColor);
  });
  group.addEventListener?.('mouseup', () => {
    // 释放后回到 hover 或 idle
    if (activeColor) applyColor(hovered && hoverColor ? hoverColor : idleColor());
  });

  group.addEventListener?.('click', e => opts.onClick?.(e));

  if (!entry) {
    if (group && !subscribedGroups.has(group)) {
      const unsubscribe = onIconfontReady(() => {
        const loaded = type ? ICON_MAP[type] : undefined;
        if (loaded) {
          fillGroup(loaded);
          group.stage?.renderNextFrame();
        }
        // 一次性事件：触发后立即退订
        unsubscribe();
      });
      subscribedGroups.set(group, unsubscribe);
    }
  } else {
    fillGroup(entry);
  }

  return (group as unknown as ReactElement) ?? null;
}
