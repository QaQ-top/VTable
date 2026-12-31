import type { ReactElement } from 'react';
import { graphicCreator, Tag as VRenderTag } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { getTextAttributes, nonNegativeSize, positiveSize, resolveRenderOption, setRenderHint } from '../render-utils';
import { toBoxArray } from '@visactor/vtable';
import type { RenderCellInfo, RenderOption, TextAppearance, ContentAlign } from '../render-utils';

export interface TagProps {
  cellInfo: RenderCellInfo;
  color?: RenderOption<string>;
  textColor?: RenderOption<string>;
  borderColor?: RenderOption<string>;
  borderWidth?: number;
  borderRadius?: number;
  fontSize?: number;
  textStyle?: RenderOption<TextAppearance>;
  padding?: number | number[];
  minWidth?: number;
  align?: ContentAlign;
  icon?: RenderOption<string | undefined>;
  iconSize?: number;
  gap?: number;
  /** 通用紧凑及方形标签，统一默认尺寸，无需每列计算边距。 */
  size?: 'default' | 'compact' | 'square';
}
export default function Tag({ attribute }: { attribute: TagProps }): ReactElement {
  const { cellInfo, color = '#999999', textColor = '#fff', borderColor, fontSize, icon, size = 'default' } = attribute;
  const borderRadius = nonNegativeSize(attribute.borderRadius, size === 'square' ? 2 : size === 'compact' ? 0 : 3);
  const padding = toBoxArray<number>(attribute.padding ?? (size === 'default' ? [3, 6] : size === 'compact' ? [3, 3] : [3, 4]))
    .map(n => nonNegativeSize(n, 0));
  const iconSize = positiveSize(attribute.iconSize, 8);
  const gap = nonNegativeSize(attribute.gap, 4);
  const style = getTextAttributes(cellInfo);
  const group = createEditStyleGraphic({
    cellInfo,
    fitContent: true,
    align: attribute.align,
    renderValue: ({ value, maxLineWidth, interactive }) => {
      const text = String(value ?? '');
      if (!text || maxLineWidth <= 0) return graphicCreator.group({ width: 0, height: 0 });
      const textFill = resolveRenderOption(textColor, value, cellInfo) ?? '#fff';
      const stroke = resolveRenderOption(borderColor, value, cellInfo);
      const symbol = resolveRenderOption(icon, value, cellInfo);
      const strokeWidth = stroke ? Math.min(nonNegativeSize(attribute.borderWidth, 1), Math.max(0, maxLineWidth - 1)) : 0;
      const panelWidth = maxLineWidth - strokeWidth;
      const textStyle = {
        fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontStyle: style.fontStyle,
        fontSize: fontSize ?? (size === 'default' ? style.fontSize : 10),
        ...resolveRenderOption(attribute.textStyle, value, cellInfo),
        fill: textFill, textAlign: 'left' as const, textBaseline: 'top' as const
      };
      const tag = new VRenderTag({
        x: strokeWidth / 2,
        y: strokeWidth / 2,
        text,
        padding,
        minWidth: Math.min(panelWidth, nonNegativeSize(attribute.minWidth, size === 'square' ? 16 : 0)),
        ...(size === 'square' ? { containerTextAlign: 'center' } : {}),
        maxWidth: panelWidth,
        space: gap,
        textStyle,
        panel: {
          visible: true,
          fill: resolveRenderOption(color, value, cellInfo) ?? '#999999',
          stroke,
          lineWidth: strokeWidth,
          cornerRadius: borderRadius
        },
        ...(symbol ? { shape: { visible: true, symbolType: symbol, size: iconSize, fill: textFill } } : {}),
        pickable: false,
        childrenPickable: false
      });
      // 原生 Tag 挂载 Stage 时才绘制，先生成面板再测量真实尺寸。
      tag.setAttribute('text', text);
      const { width: bgWidth = 0, height: bgHeight = 0 } = tag.getBgRect().attribute;
      // Reserve the complete centered stroke inside the clipping bounds.
      const width = bgWidth + strokeWidth;
      const height = bgHeight + strokeWidth;
      const valueGraphic = graphicCreator.group({
        width,
        height,
        pickable: interactive,
        childrenPickable: false,
        clip: true
      });
      valueGraphic.appendChild(tag);
      if (interactive && width >= maxLineWidth) {
        const textWidth = graphicCreator
          .text({
            ...style,
            ...textStyle,
            text
          })
          .AABBBounds.width();
        const horizontalPadding = padding[1] + padding[3];
        if (textWidth + horizontalPadding + (symbol ? iconSize + gap : 0) > panelWidth) {
          setRenderHint(valueGraphic, { kind: 'text', text });
        }
      }
      return valueGraphic;
    }
  });
  return group as unknown as ReactElement;
}
