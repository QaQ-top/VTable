import type { ReactElement } from 'react';
import { graphicCreator, Tag as VRenderTag } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { getTextAttributes, setRenderHint } from '../render-utils';
import type { RenderCellInfo, RenderValue } from '../render-utils';

export interface TagProps {
  cellInfo: RenderCellInfo;
  color?: string | ((value: RenderValue) => string);
  textColor?: string;
  borderColor?: string;
  borderRadius?: number;
  fontSize?: number;
  icon?: string;
  /** 通用紧凑及方形标签，统一默认尺寸，无需每列计算边距。 */
  size?: 'default' | 'compact' | 'square';
}
export default function Tag({ attribute }: { attribute: TagProps }): ReactElement {
  const { cellInfo, color = '#999999', textColor = '#fff', borderColor, fontSize, icon, size = 'default' } = attribute;
  const borderRadius = attribute.borderRadius ?? (size === 'square' ? 2 : size === 'compact' ? 0 : 3);
  const style = getTextAttributes(cellInfo);
  const group = createEditStyleGraphic({
    cellInfo,
    fitContent: true,
    renderValue: ({ value, maxLineWidth, interactive }) => {
      const text = String(value ?? '');
      if (!text || maxLineWidth <= 0) return graphicCreator.group({ width: 0, height: 0 });
      const tag = new VRenderTag({
        text,
        padding: size === 'default' ? [3, 6] : size === 'compact' ? [3, 3] : [3, 4],
        ...(size === 'square' ? { minWidth: 16, containerTextAlign: 'center' } : {}),
        maxWidth: maxLineWidth,
        space: 4,
        textStyle: {
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          fontStyle: style.fontStyle,
          fontSize: fontSize ?? (size === 'default' ? style.fontSize : 10),
          fill: textColor,
          textAlign: 'left',
          textBaseline: 'top'
        },
        panel: {
          visible: true,
          fill: typeof color === 'function' ? color(value) : color,
          stroke: borderColor,
          lineWidth: borderColor ? 1 : 0,
          cornerRadius: borderRadius
        },
        ...(icon ? { shape: { visible: true, symbolType: icon, size: 8, fill: textColor } } : {}),
        pickable: false,
        childrenPickable: false
      });
      // 原生 Tag 挂载 Stage 时才绘制，先生成面板再测量真实尺寸。
      tag.setAttribute('text', text);
      const { width = 0, height = 0 } = tag.getBgRect().attribute;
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
            text,
            fontSize: fontSize ?? (size === 'default' ? style.fontSize : 10)
          })
          .AABBBounds.width();
        const horizontalPadding = size === 'default' ? 12 : size === 'compact' ? 6 : 8;
        if (textWidth + horizontalPadding + (icon ? 12 : 0) > maxLineWidth) {
          setRenderHint(valueGraphic, { kind: 'text', text });
        }
      }
      return valueGraphic;
    }
  });
  return group as unknown as ReactElement;
}
