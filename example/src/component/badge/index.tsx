import type { ReactElement } from 'react';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { getTextAttributes, nonNegativeSize, positiveSize, resolveRenderOption, setGraphicCopyText, setRenderHint } from '../render-utils';
import type { RenderCellInfo, RenderOption, TextAppearance, ContentAlign } from '../render-utils';

export interface BadgeProps {
  cellInfo: RenderCellInfo;
  /** 数值徽标遵循 maxCount/showZero，文字徽标（含中文）直接显示。 */
  count: RenderOption<number | string | null | undefined>;
  maxCount?: number;
  showZero?: boolean;
  color?: RenderOption<string>;
  backgroundColor?: RenderOption<string>;
  fontSize?: number;
  textStyle?: RenderOption<TextAppearance>;
  gap?: number;
  padding?: [vertical: number, horizontal: number];
  borderRadius?: number;
  borderColor?: RenderOption<string>;
  borderWidth?: number;
  align?: ContentAlign;
}

export default function Badge({ attribute }: { attribute: BadgeProps }): ReactElement {
  const { cellInfo, count, maxCount = 99, showZero = false } = attribute;
  const style = getTextAttributes(cellInfo);
  const fontSize = positiveSize(attribute.fontSize, Math.max(8, Math.round((style.fontSize ?? 14) * 0.8)));
  const gap = Math.max(0, Number.isFinite(attribute.gap) ? attribute.gap! : Math.max(2, Math.round(fontSize * 0.18)));

  const group = createEditStyleGraphic({
    cellInfo,
    fitContent: true,
    align: attribute.align,
    renderValue: ({ value, maxLineWidth, lineHeight, interactive, edited }) => {
      const label = String(value ?? '');
      const n = resolveRenderOption(count, value, cellInfo);
      const badgeText =
        typeof n === 'string'
          ? n.trim()
          : typeof n === 'number' && Number.isFinite(n) && (n > 0 || (showZero && n === 0))
            ? n > maxCount
              ? String(maxCount) + '+'
              : String(n)
            : '';
      const show = badgeText !== '';
      const copyText = show ? (label ? label + ' (' + badgeText + ')' : badgeText) : label;
      const textColor =
        edited && interactive && !cellInfo.editStyleInfo?.isDeletion
          ? cellInfo.editStyleInfo?.primaryColor
          : style.fill;
      const fontStyle = edited && interactive && !cellInfo.editStyleInfo?.isDeletion ? 'italic' : style.fontStyle;
      const backgroundColor = resolveRenderOption(attribute.backgroundColor, value, cellInfo);
      const borderColor = resolveRenderOption(attribute.borderColor, value, cellInfo);
      const hasPanel = !!(backgroundColor || borderColor);
      const badgeGraphic = graphicCreator.text({
        ...style,
        text: badgeText,
        fontSize,
        fontStyle: 'normal',
        ...resolveRenderOption(attribute.textStyle, value, cellInfo),
        fill: resolveRenderOption(attribute.color, value, cellInfo) ?? (backgroundColor ? '#fff' : '#0563b2'),
        pickable: false
      });
      const badgeBounds = badgeGraphic.AABBBounds;
      const badgePadding = nonNegativeSize(attribute.padding?.[1], hasPanel ? 4 : 0);
      const verticalPadding = nonNegativeSize(attribute.padding?.[0], hasPanel ? 1 : 0);
      const badgeW = show ? Math.ceil(badgeBounds.width()) + badgePadding * 2 : 0;
      const badgeH = Math.ceil(badgeBounds.height()) + verticalPadding * 2;
      const showBadge = show && badgeW + (label ? gap : 0) <= maxLineWidth;
      const reserve = showBadge ? badgeW + (label ? gap : 0) : 0;
      const availableText = Math.max(0, maxLineWidth - reserve);
      const text = graphicCreator.text({ ...style, text: label, fill: textColor, fontStyle, pickable: true });
      const fullWidth = Math.ceil(text.AABBBounds.width());
      const textH = label ? Math.ceil(text.AABBBounds.height()) : 0;
      const textW = Math.min(fullWidth, availableText);
      // 角标基线位于正文上方；先预留角标的水平与垂直空间，避免覆盖末字。
      const textY = showBadge && label ? Math.max(0, Math.round(textH * 0.35)) : 0;
      const contentH = Math.max(textY + textH, showBadge ? badgeH : 0);
      const height = Math.max(lineHeight, contentH);
      const centerY = (height - contentH) / 2;
      const width = Math.min(maxLineWidth, textW + reserve);
      const result = graphicCreator.group({ width, height, pickable: true, clip: true });
      if (label && textW > 0) {
        text.setAttributes({ maxLineWidth: textW, y: centerY + textY });
        result.appendChild(text);
      }
      if (showBadge) {
        const x = textW + (label ? gap : 0);
        if (hasPanel) {
          const border = borderColor ? Math.min(nonNegativeSize(attribute.borderWidth, 1), badgeH / 2, badgeW / 2) : 0;
          result.appendChild(
            graphicCreator.rect({
              x: x + border / 2,
              y: centerY + border / 2,
              width: badgeW - border,
              height: badgeH - border,
              fill: backgroundColor || false,
              stroke: borderColor,
              lineWidth: border,
              cornerRadius: nonNegativeSize(attribute.borderRadius, badgeH / 2),
              pickable: false
            })
          );
        }
        badgeGraphic.setAttributes({ x: x + badgePadding, y: centerY + verticalPadding });
        result.appendChild(badgeGraphic);
      }
      if (interactive && show) {
        setGraphicCopyText(result, copyText);
      }
      if (interactive && (fullWidth > textW || (show && !showBadge))) {
        setRenderHint(result, { kind: 'text', text: copyText });
      }
      return result;
    }
  });
  return group as unknown as ReactElement;
}
