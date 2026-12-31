import {
  appendEditStyleGraphics,
  getEditStyleContentHeight,
  layoutEditStyleGraphics,
  toBoxArray,
  updateEditStyleStrikethrough
} from '@visactor/vtable';
import type { TYPES } from '@visactor/vtable';
import { calculateLineHeight, graphicCreator } from '@visactor/vtable/es/vrender';
import type { IGraphic, IGroup } from '@visactor/vtable/es/vrender';
import { getProp } from '@visactor/vtable/es/scenegraph/utils/get-prop';
import type { ReactElement } from 'react';
import { ICON_DEFAULT_SIZE } from '@/const';
import { createIconGraphic } from '../icon';
import type Icon from '../icon';
import type { IconProps } from '../icon';

interface EditStyleValue {
  value: TYPES.FieldData;
  interactive: boolean;
  measuring: boolean;
  edited: boolean;
  maxLineWidth: number;
  lineHeight: number;
}

interface EditStyleOptions {
  cellInfo: TYPES.CustomRenderFunctionArg;
  graphicSize?: number;
  fitContent?: boolean;
  align?: 'left' | 'center' | 'right';
  renderValue: (args: EditStyleValue) => IGraphic;
}

export function createEditStyleGraphic({
  cellInfo,
  graphicSize,
  fitContent,
  align,
  renderValue
}: EditStyleOptions): IGroup {
  const { col, row, table, rect, editStyleInfo } = cellInfo;
  const style = table._getCellStyle(col, row);
  const [top, right, bottom, left] = toBoxArray<number>(getProp('padding', style, col, row, table) ?? 0);
  const width = rect?.width ?? 0;
  const height = rect?.height ?? 0;
  const fontSize = graphicSize ?? getProp('fontSize', style, col, row, table) ?? 14;
  const lineHeight =
    graphicSize ?? calculateLineHeight(getProp('lineHeight', style, col, row, table), fontSize) ?? fontSize;
  const measuring = !!cellInfo.forComputation;
  const group = graphicCreator.group({ width, height });
  const maxLineWidth = measuring && fitContent ? Number.MAX_SAFE_INTEGER : Math.max(0, width - left - right);

  const createValue = (value: TYPES.FieldData, interactive: boolean) => {
    const graphic = renderValue({
      value,
      interactive: interactive && !measuring,
      measuring,
      edited: !!editStyleInfo,
      maxLineWidth,
      lineHeight
    });
    const size = Math.max(
      0,
      graphic.AABBBounds.width(),
      graphic.type === 'group' ? ((graphic as IGroup).attribute.width ?? 0) : 0
    );
    const alignment = align ?? getProp('textAlign', style, col, row, table);
    graphic.setAttribute(
      'x',
      fitContent && !measuring
        ? alignment === 'center'
          ? left + Math.max(0, maxLineWidth - size) / 2
          : alignment === 'right' || alignment === 'end'
            ? left + Math.max(0, maxLineWidth - size)
            : left
        : left
    );
    return graphic;
  };

  const layout = (first: IGraphic, second?: IGraphic) => {
    const getHeight = (graphic: IGraphic) =>
      Math.max(
        lineHeight,
        graphic.type === 'group' ? ((graphic as IGroup).attribute.height ?? 0) : 0,
        graphic.AABBBounds.height()
      );
    const contentHeight = getHeight(first) + (second ? getHeight(second) + getEditStyleContentHeight(0, 2) : 0);
    if (measuring) {
      group.setAttribute('height', contentHeight + top + bottom);
      if (fitContent)
        group.setAttribute('width', left + right + Math.max(first.AABBBounds.width(), second?.AABBBounds.width() ?? 0));
    }
    layoutEditStyleGraphics(measuring ? contentHeight : Math.max(0, height - top - bottom), first, second, lineHeight);
    first.setAttribute('y', (first.attribute.y ?? 0) + top);
    if (second) second.setAttribute('y', (second.attribute.y ?? 0) + top);
  };

  if (!editStyleInfo) {
    const graphic = createValue(cellInfo.value, true);
    group.appendChild(graphic);
    layout(graphic);
    return group;
  }

  const { first, second } = appendEditStyleGraphics(group, editStyleInfo, (value, role) =>
    createValue(value, role === 'latest')
  );
  layout(first, second);
  const struckGraphic = second ?? (editStyleInfo.isDeletion ? first : undefined);
  if (struckGraphic && !measuring) {
    updateEditStyleStrikethrough(
      group,
      struckGraphic,
      editStyleInfo.decorationColor,
      fitContent ? undefined : graphicSize
    );
  }
  return group;
}

function EditStyleGroup({ attribute }: { attribute: { group: IGroup } }): ReactElement {
  return attribute.group as unknown as ReactElement;
}

export default function EditStyle({
  attribute: { cellInfo, options },
  children
}: {
  attribute: { cellInfo: TYPES.CustomRenderFunctionArg; options?: readonly { value?: unknown; label?: unknown }[] };
  children: ReactElement<{ attribute: IconProps }, typeof Icon>;
}): ReactElement {
  const icon = children.props.attribute;
  const group = createEditStyleGraphic({
    cellInfo,
    graphicSize: icon.size ?? ICON_DEFAULT_SIZE,
    renderValue: ({ value, interactive, measuring, edited }) => {
      const type =
        !edited && icon.type !== undefined
          ? icon.type
          : String(options?.find(option => option.value === value)?.label ?? value ?? '');
      const { iconfont } = cellInfo.table.options as { iconfont?: string | boolean };
      return createIconGraphic({ iconfont, ...icon, type }, { interactive, measuring });
    }
  });
  // VTable decodes JSX children into graphics. The source Icon describes each row, so pass only the populated group.
  return <EditStyleGroup attribute={{ group }} />;
}
