import type { ReactElement } from 'react';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { positiveSize, setCopyImageSource, setRenderHint } from '../render-utils';
import type { RenderCellInfo, RenderValue } from '../render-utils';

export interface ImageProps {
  cellInfo: RenderCellInfo;
  /** 默认直接使用单元格值；允许业务层转换为图片地址。 */
  src?: (value: RenderValue) => string | undefined;
  width?: number;
  height?: number;
  /** 默认跟随表格主题主色；false 可取消图片边框。 */
  borderColor?: string | false;
  /** false/null 关闭，true 或部分对象补全默认 60×60。 */
  preview?: boolean | null | { width?: number; height?: number };
  alt?: string;
  align?: 'left' | 'center' | 'right';
}

export default function Image({ attribute }: { attribute: ImageProps }): ReactElement {
  const { cellInfo, src, preview = true, alt = '图片预览', align } = attribute;
  const borderColor = attribute.borderColor ?? cellInfo.table.theme.selectionStyle?.cellBorderColor ?? '#0563b2';
  const width = positiveSize(attribute.width, 26),
    height = positiveSize(attribute.height, 26);
  const group = createEditStyleGraphic({
    cellInfo,
    graphicSize: height,
    fitContent: true,
    align,
    renderValue: ({ value, interactive, measuring, maxLineWidth }) => {
      const url = src ? src(value) : typeof value === 'string' ? value : undefined;
      if (!url) return graphicCreator.group({ width: 0, height: 0, pickable: false });
      const w = Math.min(width, maxLineWidth),
        h = height;
      if (w <= 0 || measuring) return graphicCreator.group({ width: w, height: h, pickable: false });
      const border = borderColor && w > 2 && h > 2 ? 1 : 0;
      const image = graphicCreator.image({
        image: url,
        x: border,
        y: border,
        width: w - border * 2,
        height: h - border * 2,
        imageMode: 'contain',
        pickable: interactive,
        cursor: interactive && preview ? 'zoom-in' : undefined
      });
      const framed = graphicCreator.group({ width: w, height: h, clip: true, pickable: interactive });
      framed.appendChild(image);
      if (border) {
        framed.appendChild(
          graphicCreator.rect({
            x: 0.5,
            y: 0.5,
            width: w - 1,
            height: h - 1,
            stroke: borderColor || undefined,
            lineWidth: 1,
            fill: false,
            pickable: false
          })
        );
      }
      if (interactive) setCopyImageSource(framed, url);
      if (interactive && preview) {
        const config = typeof preview === 'object' ? preview : {};
        setRenderHint(framed, {
          kind: 'image',
          src: url,
          alt,
          width: positiveSize(config.width, 60),
          height: positiveSize(config.height, 60),
          borderColor: borderColor || undefined
        });
      }
      return framed;
    }
  });
  return group as unknown as ReactElement;
}

export function Thumbnail({ attribute }: { attribute: ImageProps }): ReactElement {
  const preview = attribute.preview;
  return Image({
    attribute: {
      ...attribute,
      align: attribute.align ?? 'center',
      preview:
        preview === false || preview === null
          ? preview
          : { width: 120, height: 120, ...(typeof preview === 'object' ? preview : {}) }
    }
  });
}
