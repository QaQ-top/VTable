import type { ReactElement } from 'react';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { getTextAttributes, setRenderHint } from '../render-utils';
import type { RenderCellInfo } from '../render-utils';

export interface HighlightTextProps {
  cellInfo: RenderCellInfo;
  keywords?: readonly string[];
  color?: string;
  caseSensitive?: boolean;
}

/** 按文本位置分段，匹配文字不改变原值。最长关键词优先，避免正则注入。 */
export function splitHighlight(text: string, keywords: readonly string[], caseSensitive = false) {
  const words = Array.from(new Set(keywords.filter(Boolean))).sort((a, b) => b.length - a.length);
  if (!words.length) return [{ text, highlight: false }];
  const expression = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const regex = new RegExp(expression, caseSensitive ? 'g' : 'gi');
  const result: { text: string; highlight: boolean }[] = [];
  let index = 0,
    match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    if (match.index > index) result.push({ text: text.slice(index, match.index), highlight: false });
    result.push({ text: match[0], highlight: true });
    index = match.index + match[0].length;
  }
  if (index < text.length) result.push({ text: text.slice(index), highlight: false });
  return result;
}
export default function HighlightText({ attribute }: { attribute: HighlightTextProps }): ReactElement {
  const { cellInfo, keywords = [], color = '#F5325C', caseSensitive } = attribute;
  const style = getTextAttributes(cellInfo);
  const group = createEditStyleGraphic({
    cellInfo,
    fitContent: true,
    renderValue: ({ value, interactive, measuring, edited, maxLineWidth, lineHeight }) => {
      const text = String(value ?? '').replace(/\r?\n/g, ' ');
      const latest = edited && interactive && !cellInfo.editStyleInfo?.isDeletion;
      const baseFill = latest ? cellInfo.editStyleInfo?.primaryColor : style.fill;
      const fontStyle = latest ? 'italic' : style.fontStyle;
      const segments = splitHighlight(text, keywords, caseSensitive);
      const makeText = (value: string, fill: typeof baseFill) =>
        graphicCreator.text({ ...style, text: value, fill, fontStyle, pickable: false });
      const graphics = segments.map(part => ({
        part,
        graphic: makeText(part.text, part.highlight ? color : baseFill)
      }));
      const sizes = graphics.map(({ graphic }) => Math.max(0, graphic.AABBBounds.width()));
      const intrinsic = sizes.reduce((sum, n) => sum + n, 0);
      const width = Math.min(maxLineWidth, intrinsic);
      const result = graphicCreator.group({ width, height: lineHeight, clip: true, pickable: true });
      if (measuring || !text || width <= 0) return result;
      let x = 0;
      const overflow = intrinsic > width;
      const dots = makeText('…', baseFill);
      const dotWidth = dots.AABBBounds.width();
      const limit = overflow ? Math.max(0, width - dotWidth) : width;
      for (let i = 0; i < graphics.length; i++) {
        const { part, graphic } = graphics[i];
        const available = limit - x;
        if (available <= 0) break;
        if (sizes[i] <= available) {
          graphic.setAttributes({ x, y: Math.max(0, (lineHeight - graphic.AABBBounds.height()) / 2) });
          result.appendChild(graphic);
          x += sizes[i];
        } else {
          const chars = Array.from(part.text);
          let lo = 0,
            hi = chars.length;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            const measured = makeText(
              chars.slice(0, mid).join(''),
              part.highlight ? color : baseFill
            ).AABBBounds.width();
            if (measured <= available) lo = mid;
            else hi = mid - 1;
          }
          if (lo) {
            const clipped = makeText(chars.slice(0, lo).join(''), part.highlight ? color : baseFill);
            clipped.setAttributes({ x, y: Math.max(0, (lineHeight - clipped.AABBBounds.height()) / 2) });
            result.appendChild(clipped);
            x += clipped.AABBBounds.width();
          }
          break;
        }
      }
      if (overflow && dotWidth <= width) {
        dots.setAttributes({
          x: Math.min(x, width - dotWidth),
          y: Math.max(0, (lineHeight - dots.AABBBounds.height()) / 2)
        });
        result.appendChild(dots);
      }
      if (overflow && interactive) setRenderHint(result, { kind: 'text', text });
      return result;
    }
  });
  return group as unknown as ReactElement;
}
