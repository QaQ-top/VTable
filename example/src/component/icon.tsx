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

const ICON_MAP: Record<string, IconEntry> = Object.create(null);
let readyPromise: Promise<void> | null = null;
let fontReady = false;
const iconReadyListeners = new Set<() => void>();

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
  if (fontReady) return Promise.resolve();
  if (readyPromise) return readyPromise;
  readyPromise = fetch(url)
    .then(response => {
      if (!response.ok) throw new Error(`Iconfont request failed: ${response.status}`);
      return response.text();
    })
    .then(text => {
      parseIconfontJs(text);
      fontReady = Object.keys(ICON_MAP).length > 0;
      if (!fontReady) throw new Error('No icons found in iconfont');
      const listeners = [...iconReadyListeners];
      iconReadyListeners.clear();
      listeners.forEach(render => render());
    })
    .catch(err => {
      readyPromise = null;
      console.warn('[Icon] load iconfont.js failed', err);
    });
  return readyPromise;
}

// 监听 iconfont 加载完成（已加载时立即 true）
export function useIconfontReady(url?: string | boolean): boolean {
  const [ready, setReady] = useState(fontReady);
  useEffect(() => {
    let cancelled = false;
    if (url) {
      loadIconfont(typeof url === 'string' ? url : undefined).then(() => {
        if (!cancelled) setReady(fontReady);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [url]);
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

export function createIconGraphic(
  { type, size = ICON_DEFAULT_SIZE, color, hoverColor, activeColor, onClick, onHover }: IconProps,
  { interactive = true, measuring = false }: { interactive?: boolean; measuring?: boolean } = {}
): IGroup {
  const cursor = interactive && (onClick || onHover || hoverColor || activeColor) ? 'pointer' : undefined;
  const pickable = interactive && !measuring;
  const group = graphicCreator.group({ width: size, height: size, cursor, pickable, childrenPickable: pickable });
  if (!type || measuring) return group;

  let drawn = false;
  const drawIcon = () => {
    const entry = ICON_MAP[type];
    if (drawn || !entry) return;
    drawn = true;

    const scale = size / VIEWBOX_SIZE;
    const idleColor = color ?? entry.paths[0].fill ?? ICON_DEFAULT_COLOR;
    for (const path of entry.paths) {
      group.appendChild(graphicCreator.path({
        path: path.d,
        scaleX: scale,
        scaleY: scale,
        fill: entry.multiColor ? path.fill ?? ICON_DEFAULT_COLOR : idleColor,
        cursor,
        pickable
      }));
    }

    if (interactive) {
      if (onClick) group.addEventListener('click', onClick);
      const canRecolor = !entry.multiColor && (hoverColor || activeColor);
      if (canRecolor || onHover) {
        let hovered = false;
        const setColor = (fill: string) => {
          group.forEachChildren(child => (child as IGraphic).setAttribute('fill', fill));
          group.stage?.renderNextFrame();
        };
        group.addEventListener('mouseenter', () => {
          hovered = true;
          if (canRecolor && hoverColor) setColor(hoverColor);
          onHover?.(true);
        });
        group.addEventListener('mouseleave', () => {
          hovered = false;
          if (canRecolor) setColor(idleColor);
          onHover?.(false);
        });
        if (canRecolor && activeColor) {
          group.addEventListener('mousedown', () => setColor(activeColor));
          group.addEventListener('mouseup', () => setColor((hovered && hoverColor) || idleColor));
        }
      }
    }
    group.stage?.renderNextFrame();
  };

  drawIcon();
  if (!drawn && !fontReady) {
    group.onSetStage((_, stage) => {
      iconReadyListeners.delete(drawIcon);
      if (!stage || drawn) return;
      if (fontReady) drawIcon();
      else iconReadyListeners.add(drawIcon);
    });
  }
  return group;
}

export default function Icon({ attribute }: { attribute: IconProps }): ReactElement {
  return createIconGraphic(attribute) as unknown as ReactElement;
}
