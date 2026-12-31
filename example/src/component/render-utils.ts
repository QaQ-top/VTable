import type { TYPES } from '@visactor/vtable';
import { getProp } from '@visactor/vtable/es/scenegraph/utils/get-prop';
import type { IGraphic, ITextGraphicAttribute } from '@visactor/vtable/es/vrender';

export type RenderValue = TYPES.FieldData;
export type RenderCellInfo = TYPES.CustomRenderFunctionArg;
export type RenderOption<T> = T | ((value: RenderValue, cellInfo: RenderCellInfo) => T);
export type TextAppearance = Pick<ITextGraphicAttribute, 'fontFamily' | 'fontSize' | 'fontWeight' | 'fontStyle'>;
export type ContentAlign = 'left' | 'center' | 'right';

export function resolveRenderOption<T>(option: RenderOption<T> | undefined, value: RenderValue, cellInfo: RenderCellInfo): T | undefined {
  return typeof option === 'function' ? (option as (value: RenderValue, cellInfo: RenderCellInfo) => T)(value, cellInfo) : option;
}

export function nonNegativeSize(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function getTextAttributes({ table, col, row }: RenderCellInfo): ITextGraphicAttribute {
  const style = table._getCellStyle(col, row);
  return {
    fontSize: getProp('fontSize', style, col, row, table) ?? 14,
    fontFamily: getProp('fontFamily', style, col, row, table),
    fontWeight: getProp('fontWeight', style, col, row, table),
    fontStyle: getProp('fontStyle', style, col, row, table),
    fill: getProp('color', style, col, row, table),
    textBaseline: 'top',
    textAlign: 'left',
    whiteSpace: 'no-wrap',
    ellipsis: true,
    disableAutoClipedPoptip: true
  };
}

export function positiveSize(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** 非文字图形的悬浮信息，只存在于当前 Canvas 图形，不进入业务记录。 */
export type RenderHint =
  | { kind: 'image'; src: string; width: number; height: number; alt: string; borderColor?: string; borderWidth?: number; borderRadius?: number; objectFit?: 'contain' | 'cover' | 'fill' }
  | { kind: 'text'; text: string };
const hints = new WeakMap<IGraphic, RenderHint>();
// Keep clipboard metadata independent from optional hover previews.
const copyImages = new WeakMap<IGraphic, string>();
export function setCopyImageSource(graphic: IGraphic, src: string) {
  copyImages.set(graphic, src);
}
export function getCopyImageSource(graphic: IGraphic) {
  return copyImages.get(graphic);
}
const copyTexts = new WeakMap<IGraphic, string>();
export function setGraphicCopyText(graphic: IGraphic, text: string) {
  copyTexts.set(graphic, text);
}
export function getGraphicCopyText(graphic: IGraphic) {
  return copyTexts.get(graphic);
}
export function setRenderHint(graphic: IGraphic, hint: RenderHint) {
  hints.set(graphic, hint);
}
export function getRenderHint(graphic?: IGraphic) {
  return graphic && hints.get(graphic);
}
