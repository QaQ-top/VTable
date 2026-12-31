import type { ReactElement } from 'react';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { getTextAttributes, resolveRenderOption, setRenderHint } from '../render-utils';
import type { RenderCellInfo, RenderOption, TextAppearance, ContentAlign } from '../render-utils';

export interface HighlightTextProps {
  cellInfo: RenderCellInfo;
  keywords?: RenderOption<readonly string[]>;
  color?: RenderOption<string>;
  highlightStyle?: RenderOption<TextAppearance>;
  align?: ContentAlign;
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
    align: attribute.align,
    renderValue: ({ value, interactive, measuring, edited, maxLineWidth, lineHeight }) => {
      const text = String(value ?? '').replace(/\r?\n/g, ' ');
      const latest = edited && interactive && !cellInfo.editStyleInfo?.isDeletion;
      const baseFill = latest ? cellInfo.editStyleInfo?.primaryColor : style.fill;
      const fontStyle = latest ? 'italic' : style.fontStyle;
      const segments = splitHighlight(text, resolveRenderOption(keywords, value, cellInfo) ?? [], caseSensitive);
      const highlightColor = resolveRenderOption(color, value, cellInfo) ?? '#F5325C';
      const highlightStyle = resolveRenderOption(attribute.highlightStyle, value, cellInfo);
      const makeText = (text: string, highlighted = false) =>
        graphicCreator.text({ ...style, text, fontStyle, ...(highlighted ? highlightStyle : undefined),
          fill: highlighted ? highlightColor : baseFill, pickable: false });
      const graphics = segments.map(part => ({
        part,
        graphic: makeText(part.text, part.highlight)
      }));
      const sizes = graphics.map(({ graphic }) => Math.max(0, graphic.AABBBounds.width()));
      const intrinsic = sizes.reduce((sum, n) => sum + n, 0);
      const width = Math.min(maxLineWidth, intrinsic);
      const height = Math.max(lineHeight, ...graphics.map(({ graphic }) => graphic.AABBBounds.height()));
      const result = graphicCreator.group({ width, height, clip: true, pickable: true });
      if (measuring || !text || width <= 0) return result;
      let x = 0;
      const overflow = intrinsic > width;
      const dots = makeText('…');
      const dotWidth = dots.AABBBounds.width();
      const limit = overflow ? Math.max(0, width - dotWidth) : width;
      for (let i = 0; i < graphics.length; i++) {
        const { part, graphic } = graphics[i];
        const available = limit - x;
        if (available <= 0) break;
        if (sizes[i] <= available) {
          graphic.setAttributes({ x, y: Math.max(0, (height - graphic.AABBBounds.height()) / 2) });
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
              part.highlight
            ).AABBBounds.width();
            if (measured <= available) lo = mid;
            else hi = mid - 1;
          }
          if (lo) {
            const clipped = makeText(chars.slice(0, lo).join(''), part.highlight);
            clipped.setAttributes({ x, y: Math.max(0, (height - clipped.AABBBounds.height()) / 2) });
            result.appendChild(clipped);
            x += clipped.AABBBounds.width();
          }
          break;
        }
      }
      if (overflow && dotWidth <= width) {
        dots.setAttributes({
          x: Math.min(x, width - dotWidth),
          y: Math.max(0, (height - dots.AABBBounds.height()) / 2)
        });
        result.appendChild(dots);
      }
      if (overflow && interactive) setRenderHint(result, { kind: 'text', text });
      return result;
    }
  });
  return group as unknown as ReactElement;
}
