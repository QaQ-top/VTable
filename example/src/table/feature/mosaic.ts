import type { TYPES } from '@visactor/vtable';
import type { IGraphic, IGroup } from '@visactor/vtable/es/vrender';
import {
  appendEditStyleGraphics,
  getEditStyleContentHeight,
  layoutEditStyleGraphics,
  toBoxArray,
  updateEditStyleStrikethrough
} from '@visactor/vtable';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { getProp } from '@visactor/vtable/es/scenegraph/utils/get-prop';
import type { MosaicConfig, MosaicOptions } from '../types';

const DEFAULT_MOSAIC: Readonly<MosaicOptions> = {
  value: '~#~',
  scope: 'cell',
  color: '#d9d9d9',
  width: 28,
  height: 10
};

export function matchesMosaicValue(value: unknown, marker?: MosaicOptions['value']): boolean {
  if (Array.isArray(value)) return value.some(item => matchesMosaicValue(item, marker));
  return typeof value === 'string' && (Array.isArray(marker) ? marker.includes(value) : marker === value);
}

export function resolveMosaic(config?: MosaicConfig): MosaicOptions | undefined {
  if (config === false || config === null) return undefined;
  if (!config || config === true) return { ...DEFAULT_MOSAIC };
  const { value, color, width, height, scope } = config;
  const markers = Array.isArray(value) ? value.filter(v => typeof v === 'string' && v.length > 0) : value;
  return {
    value: (typeof markers === 'string' || Array.isArray(markers)) && markers.length > 0
      ? markers : DEFAULT_MOSAIC.value,
    scope: scope === 'value' ? 'value' : 'cell',
    color: color || DEFAULT_MOSAIC.color,
    width: typeof width === 'number' && Number.isFinite(width) && width > 0 ? width : DEFAULT_MOSAIC.width,
    height: typeof height === 'number' && Number.isFinite(height) && height > 0 ? height : DEFAULT_MOSAIC.height
  };
}

/** Render the configured mask within the available cell space. */
export function renderMosaic(
  { table, col, row, rect, forComputation, editStyleInfo }: TYPES.CustomRenderFunctionArg,
  mosaic: MosaicOptions,
  renderValue?: (value: TYPES.FieldData, lineHeight: number) => IGraphic | undefined
): TYPES.ICustomLayoutObj {
  const style = table._getCellStyle(col, row);
  const [top, right, bottom, left] = toBoxArray<number>(getProp('padding', style, col, row, table) ?? 0);
  if (mosaic.scope === 'value' && editStyleInfo) {
    return renderVersionMosaic({ table, col, row, rect, forComputation, editStyleInfo } as TYPES.CustomRenderFunctionArg, mosaic, renderValue);
  }
  const width = forComputation ? mosaic.width + left + right : rect?.width ?? 0;
  const lineCount = editStyleInfo?.lineCount ?? 1;
  const contentHeight = getEditStyleContentHeight(mosaic.height, lineCount);
  const height = forComputation ? contentHeight + top + bottom : rect?.height ?? 0;
  const blockWidth = Math.min(mosaic.width, Math.max(0, width - left - right));
  const availableHeight = Math.max(0, height - top - bottom);
  const gap = getEditStyleContentHeight(0, lineCount);
  const blockHeight = Math.min(mosaic.height, Math.max(0, availableHeight - gap) / lineCount);
  const align = getProp('textAlign', style, col, row, table);
  const x = align === 'center' ? left + (width - left - right - blockWidth) / 2 :
    align === 'right' || align === 'end' ? width - right - blockWidth : left;
  const group = graphicCreator.group({ width, height, pickable: false });
  const createBlock = () => graphicCreator.rect({
    width: blockWidth,
    height: blockHeight,
    x,
    fill: mosaic.color,
    pickable: false
  });
  if (editStyleInfo) {
    // Both visible versions remain masked, including comparisons with readable values.
    const { first, second } = appendEditStyleGraphics(group, editStyleInfo, createBlock);
    layoutEditStyleGraphics(availableHeight, first, second, blockHeight);
    first.setAttribute('y', (first.attribute.y ?? 0) + top);
    if (second) second.setAttribute('y', (second.attribute.y ?? 0) + top);
    const struck = second ?? (editStyleInfo.isDeletion ? first : undefined);
    if (struck && !forComputation) {
      updateEditStyleStrikethrough(group, struck, editStyleInfo.decorationColor);
    }
  } else {
    const block = createBlock();
    block.name = 'plm-mosaic';
    block.setAttribute('y', top + (availableHeight - blockHeight) / 2);
    group.appendChild(block);
  }
  return { rootContainer: group, renderDefault: false };
}

// Version mode only receives independently authorized values from the business layer.
function renderVersionMosaic(
  { table, col, row, rect, forComputation, editStyleInfo }: TYPES.CustomRenderFunctionArg,
  mosaic: MosaicOptions,
  renderValue?: (value: TYPES.FieldData, lineHeight: number) => IGraphic | undefined
): TYPES.ICustomLayoutObj {
  const style = table._getCellStyle(col, row);
  const [top, right, bottom, left] = toBoxArray<number>(getProp('padding', style, col, row, table) ?? 0);
  const fontSize = getProp('fontSize', style, col, row, table) ?? 14;
  const lineHeight = Math.max(mosaic.height, fontSize);
  const availableWidth = Math.max(0, (rect?.width ?? 0) - left - right);
  const currentValue = table.getCellOriginValue(col, row);
  const group = graphicCreator.group({ pickable: false, childrenPickable: !forComputation });
  const createValue = (value: TYPES.FieldData, role: 'latest' | 'previous' | 'deleted'): IGraphic => {
    const interactive = role === 'latest' && !forComputation && Object.is(value, currentValue) &&
      !matchesMosaicValue(currentValue, mosaic.value);
    let graphic: IGraphic;
    if (matchesMosaicValue(value, mosaic.value)) {
      graphic = graphicCreator.rect({ width: forComputation ? mosaic.width : Math.min(mosaic.width, availableWidth),
        height: mosaic.height, fill: mosaic.color, pickable: false });
    } else {
      graphic = renderValue?.(value, lineHeight) ?? graphicCreator.text({
        text: String(value ?? ''), fill: getProp('color', style, col, row, table) ?? '#333',
        fontSize, textBaseline: 'top', textAlign: 'left', maxLineWidth: availableWidth,
        disableAutoClipedPoptip: true, pickable: false
      });
    }
    graphic.setAttribute('x', left);
    if (!interactive) graphic.setAttributes({ pickable: false, childrenPickable: false });
    return graphic;
  };
  const { first, second } = appendEditStyleGraphics(group, editStyleInfo!, createValue);
  const size = (graphic: IGraphic) => {
    const bounds = graphic.AABBBounds;
    return {
      width: Math.max(0, bounds.width(), graphic.type === 'group' ? (graphic as IGroup).attribute.width ?? 0 : 0),
      height: Math.max(lineHeight, bounds.height(), graphic.type === 'group' ? (graphic as IGroup).attribute.height ?? 0 : 0)
    };
  };
  const firstSize = size(first);
  const secondSize = second ? size(second) : { width: 0, height: 0 };
  const requiredHeight = firstSize.height + secondSize.height + (second ? getEditStyleContentHeight(0, 2) : 0);
  const width = forComputation ? left + right + Math.max(firstSize.width, secondSize.width) : rect?.width ?? 0;
  const height = forComputation ? top + bottom + requiredHeight : rect?.height ?? 0;
  group.setAttributes({ width, height });
  const align = getProp('textAlign', style, col, row, table);
  const position = (graphic: IGraphic, graphicWidth: number) => {
    graphic.setAttribute('x', align === 'center' ? left + Math.max(0, width - left - right - graphicWidth) / 2 :
      align === 'right' || align === 'end' ? Math.max(left, width - right - graphicWidth) : left);
  };
  position(first, firstSize.width);
  if (second) position(second, secondSize.width);
  layoutEditStyleGraphics(Math.max(0, height - top - bottom), first, second, lineHeight);
  first.setAttribute('y', (first.attribute.y ?? 0) + top);
  if (second) second.setAttribute('y', (second.attribute.y ?? 0) + top);
  const struck = second ?? (editStyleInfo!.isDeletion ? first : undefined);
  if (struck && !forComputation) updateEditStyleStrikethrough(group, struck, editStyleInfo!.decorationColor);
  return { rootContainer: group, renderDefault: false };
}
