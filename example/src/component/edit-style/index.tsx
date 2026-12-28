import {
  appendEditStyleGraphics,
  getEditStyleContentHeight,
  layoutEditStyleGraphics,
  toBoxArray,
  updateEditStyleStrikethrough
} from '@visactor/vtable';
import type { EditStyleValueRole, TYPES } from '@visactor/vtable';
import { calculateLineHeight, graphicCreator } from '@visactor/vtable/es/vrender';
import type { IGraphic, IGroup, IText } from '@visactor/vtable/es/vrender';
import { getProp } from '@visactor/vtable/es/scenegraph/utils/get-prop';
import { REACT_TO_CANOPUS_EVENTS } from '@visactor/vrender-kits/jsx/graphicType';
import type { SelectProps } from 'antd';
import type { Bounds, Matrix } from '@visactor/vutils';
import Cell from '../cell';
import Icon from '../icon';
import { ICON_DEFAULT_SIZE } from '@/const';

type EditStyleTextGraphic = {
  on(event: string, handler: () => void): void;
  attribute: { fill?: string; underline?: number; text?: string | number };
  stage?: { dirtyBounds: Bounds; dirty(bounds: Bounds): void };
  AABBBounds: Bounds;
  globalTransMatrix: Matrix;
};

function keepUnderlineVisible(t: IText): void {
  const tg = t as unknown as EditStyleTextGraphic;
  if (typeof tg.on === 'function') {
    let prevKey = '';
    tg.on('afterAttributeUpdate', () => {
      const attr = tg.attribute;
      const key = attr ? `${attr.fill}|${attr.underline}|${attr.text}` : '';
      if (key === prevKey) return;
      prevKey = key;
      const stage = tg.stage;
      if (!stage || !stage.dirtyBounds) return;
      const lb = tg.AABBBounds;
      const gtm = tg.globalTransMatrix;
      if (!lb || !gtm) return;
      const expand = (attr?.underline || 0) + 2;
      const dirty = lb.clone();
      dirty.setValue(lb.x1, lb.y1, lb.x2, lb.y2 + expand);
      dirty.transformWithMatrix(gtm);
      if (!dirty.empty()) stage.dirty(dirty);
    });
  }
}

function EditStyleGroup({ attribute }: { attribute: { group: IGroup }; children?: any }): any {
  return attribute.group;
}

type EditStyleProps = {
  attribute: { cellInfo?: TYPES.CustomRenderFunctionArg; options?: SelectProps['options'] };
  children?: any;
};

function getCellMetrics(cellInfo?: TYPES.CustomRenderFunctionArg) {
  if (!cellInfo) {
    return { fontSize: 14, fontFamily: undefined, lineHeight: 14, padding: toBoxArray(0) };
  }
  const { col, row, table } = cellInfo;
  const style = table._getCellStyle(col, row);
  const fontSize: number = getProp('fontSize', style, col, row, table) ?? 14;
  return {
    fontSize,
    fontFamily: getProp('fontFamily', style, col, row, table),
    lineHeight: calculateLineHeight(getProp('lineHeight', style, col, row, table), fontSize) ?? fontSize,
    padding: toBoxArray<number>(getProp('padding', style, col, row, table) ?? 0)
  };
}

export function computeExpectedHeight(
  cellInfo: TYPES.CustomRenderFunctionArg,
  userIconProps: { size?: number } = {},
  isIcon = false
): number {
  const cellHeight = cellInfo.rect?.height ?? 0;
  const info = cellInfo.editStyleInfo;
  if (!info) return cellHeight;

  const { lineHeight, padding: [top, , bottom] } = getCellMetrics(cellInfo);
  const height = getEditStyleContentHeight(isIcon ? userIconProps.size ?? ICON_DEFAULT_SIZE : lineHeight, info.lineCount);
  return info.lineCount === 2 ? height + top + bottom : Math.max(cellHeight, height + top + bottom);
}

function muteIcon(group: IGroup): void {
  const mute = (graphic: IGraphic) => {
    graphic.setAttributes({ cursor: 'default', pickable: false });
  };
  mute(group);
  group.forEachChildren(mute);
  // Iconfont paths can arrive after the group has been created.
  const add = group.add.bind(group);
  group.add = (graphic) => {
    mute(graphic as IGraphic);
    return add(graphic);
  };
}

export function EditStyle({ attribute, children }: EditStyleProps): any {
  const { cellInfo, options } = attribute;
  const info = cellInfo?.editStyleInfo;
  const { fontSize, fontFamily, lineHeight, padding: [top, right, bottom, left] } = getCellMetrics(cellInfo);
  const width = cellInfo?.rect?.width ?? 0;
  const height = cellInfo?.rect?.height ?? 0;
  if (!info) {
    if (left <= 0) {
      return <Cell attribute={{ cellInfo }}>{children}</Cell>;
    }
    const group = graphicCreator.group({
      x: left,
      y: top,
      width: Math.max(0, width - left - right),
      height: Math.max(0, height - top - bottom),
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-start'
    });
    return <EditStyleGroup attribute={{ group }}>{children}</EditStyleGroup>;
  }

  const childProps = children?.props ?? {};
  const childAttributes = childProps.attribute ?? {};
  const isIcon = children?.type === Icon;
  const iconSize = isIcon ? childAttributes.size ?? ICON_DEFAULT_SIZE : undefined;
  const measuring = cellInfo?.forComputation;
  const group = graphicCreator.group({ width, height });
  const renderValue = (value: TYPES.FieldData, role: EditStyleValueRole): IGraphic => {
    const option = options?.find(item => item.value === value);
    const displayValue = option ? option.label : value;
    const isPrevious = role === 'previous';
    if (isIcon) {
      const icon = Icon({
        attribute: {
          type: displayValue,
          size: iconSize,
          color: childAttributes.color,
          hoverColor: measuring ? undefined : childAttributes.hoverColor,
          activeColor: measuring ? undefined : childAttributes.activeColor
        }
      }) as unknown as IGroup;
      icon.setAttribute('x', left);
      if (isPrevious && !measuring) muteIcon(icon);
      return icon;
    }

    const text = graphicCreator.text({
      ...childAttributes,
      ...(isPrevious ? { cursor: 'default' } : {}),
      text: String(displayValue ?? ''),
      x: left,
      fontSize,
      fontFamily,
      lineHeight,
      textBaseline: 'top',
      textAlign: 'left',
      maxLineWidth: Math.max(0, width - left - right),
      heightLimit: -1,
      whiteSpace: 'no-wrap',
      lineClamp: undefined
    });
    if (!isPrevious && !measuring) {
      let hasListeners = false;
      for (const key of Object.keys(childProps)) {
        const event = REACT_TO_CANOPUS_EVENTS[key];
        if (event && typeof childProps[key] === 'function') {
          text.on(event, childProps[key]);
          hasListeners = true;
        }
      }
      if (hasListeners) keepUnderlineVisible(text);
    }
    return text;
  };

  const { first, second } = appendEditStyleGraphics(group, info, renderValue);
  layoutEditStyleGraphics(height, first, second, iconSize ?? lineHeight);
  const struckGraphic = second ?? (info.isDeletion ? first : undefined);
  if (struckGraphic && !measuring) {
    updateEditStyleStrikethrough(group, struckGraphic, info.decorationColor, iconSize);
  }
  return <EditStyleGroup attribute={{ group }} />;
}

export default Object.assign(EditStyle, { computeExpectedHeight });
