import {
  appendEditStyleGraphics,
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
  renderValue: (args: EditStyleValue) => IGraphic;
}

export function createEditStyleGraphic({ cellInfo, graphicSize, renderValue }: EditStyleOptions): IGroup {
  const { col, row, table, rect, editStyleInfo } = cellInfo;
  const style = table._getCellStyle(col, row);
  const [top, right, bottom, left] = toBoxArray<number>(getProp('padding', style, col, row, table) ?? 0);
  const width = rect?.width ?? 0;
  const height = rect?.height ?? 0;
  const fontSize = graphicSize ?? getProp('fontSize', style, col, row, table) ?? 14;
  const lineHeight = graphicSize ?? calculateLineHeight(getProp('lineHeight', style, col, row, table), fontSize) ?? fontSize;
  const measuring = !!cellInfo.forComputation;
  const group = graphicCreator.group({ width, height });
  const maxLineWidth = Math.max(0, width - left - right);

  const createValue = (value: TYPES.FieldData, interactive: boolean) => {
    const graphic = renderValue({
      value,
      interactive: interactive && !measuring,
      measuring,
      edited: !!editStyleInfo,
      maxLineWidth,
      lineHeight
    });
    graphic.setAttribute('x', left);
    return graphic;
  };

  if (!editStyleInfo) {
    const graphic = createValue(cellInfo.value, true);
    group.appendChild(graphic);
    layoutEditStyleGraphics(height - top - bottom, graphic, undefined, lineHeight);
    graphic.setAttribute('y', (graphic.attribute.y ?? 0) + top);
    return group;
  }

  const { first, second } = appendEditStyleGraphics(group, editStyleInfo, (value, role) =>
    createValue(value, role !== 'previous')
  );
  layoutEditStyleGraphics(height, first, second, lineHeight);
  const struckGraphic = second ?? (editStyleInfo.isDeletion ? first : undefined);
  if (struckGraphic && !measuring) {
    updateEditStyleStrikethrough(group, struckGraphic, editStyleInfo.decorationColor, graphicSize);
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
      return createIconGraphic({ ...icon, type }, { interactive, measuring });
    }
  });
  // VTable decodes JSX children into graphics. The source Icon describes each row, so pass only the populated group.
  return <EditStyleGroup attribute={{ group }} />;
}
