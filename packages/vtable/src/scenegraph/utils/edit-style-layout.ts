import type { IGraphic, IGroup, IText } from '@src/vrender';
import { createLine } from '@src/vrender';
import type { FieldData } from '../../ts-types';
import type { CellLatestInfo } from './edit-style';

export const LATEST_TEXT_LINE_GAP = 4;
export const DEFAULT_DECORATION_COLOR = '#ff4d4f';

export type EditStyleValueRole = 'latest' | 'previous' | 'deleted';

/** Create the graphics for the visible edit states. The caller supplies the value renderer. */
export function appendEditStyleGraphics<T extends IGraphic>(
  group: IGroup,
  info: CellLatestInfo,
  renderValue: (value: FieldData, role: EditStyleValueRole) => T
): { first: T; second?: T } {
  const first = info.isDeletion ? renderValue(info.compareValue, 'deleted') : renderValue(info.latestValue, 'latest');
  first.name = info.lineCount === 2 ? 'text-new' : 'text';
  if (!info.isDeletion && first.type === 'text') {
    (first as unknown as IText).setAttributes({
      ...(info.primaryColor === undefined ? {} : { fill: info.primaryColor }),
      fontStyle: 'italic'
    });
  }
  group.appendChild(first);
  if (info.lineCount === 1) {
    return { first };
  }

  const second = renderValue(info.compareValue, 'previous');
  second.name = 'text-old';
  group.appendChild(second);
  return { first, second };
}

export function getEditStyleContentHeight(lineHeight: number, lineCount: 1 | 2): number {
  return lineCount === 2 ? lineHeight * 2 + LATEST_TEXT_LINE_GAP : lineHeight;
}

export function layoutEditStyleGraphics(
  height: number,
  first: IGraphic,
  second?: IGraphic,
  fallbackHeight = 14
): void {
  const firstHeight = getGraphicHeight(first) || fallbackHeight;
  const secondHeight = second ? getGraphicHeight(second) || firstHeight : 0;
  const gap = second ? LATEST_TEXT_LINE_GAP : 0;
  const firstY = Math.max(0, (height - firstHeight - secondHeight - gap) / 2);
  first.setAttribute('y', firstY);
  second?.setAttribute('y', firstY + firstHeight + gap);
}

function getGraphicHeight(graphic: IGraphic): number {
  if (graphic.type === 'group') {
    return (graphic as IGroup).attribute.height ?? graphic.AABBBounds.height();
  }
  return graphic.AABBBounds.height();
}

/** Draw in the graphic's parent coordinates, using the bounds of the visible text or icon. */
export function updateEditStyleStrikethrough(
  group: IGroup,
  graphic: IGraphic,
  color = DEFAULT_DECORATION_COLOR,
  fixedSize?: number
): void {
  const bounds = graphic.AABBBounds;
  const { x = 0, y = 0 } = graphic.attribute;
  const startX = fixedSize === undefined ? bounds.x1 : x;
  const centerY = fixedSize === undefined ? (bounds.y1 + bounds.y2) / 2 : y + fixedSize / 2;
  const width = fixedSize ?? bounds.width();
  const line = group.getChildByName('strikethrough');
  if (!(width > 0) || !Number.isFinite(width) || !Number.isFinite(startX) || !Number.isFinite(centerY)) {
    line?.setAttribute('visible', false);
    return;
  }

  const attributes = {
    x: startX,
    y: centerY,
    points: [
      { x: 0, y: 0 },
      { x: width, y: 0 }
    ],
    stroke: color,
    lineWidth: 1,
    pickable: false,
    visible: true
  };
  if (line) {
    line.setAttributes(attributes);
  } else {
    const graphicLine = createLine(attributes);
    graphicLine.name = 'strikethrough';
    group.appendChild(graphicLine);
  }
}
