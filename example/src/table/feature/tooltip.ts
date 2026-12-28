import type { TableEventHandlersEventArgumentMap } from '@visactor/vtable/es/ts-types';
import { getTargetCell } from '@visactor/vtable';
import { type IGraphic, type IText } from '@visactor/vtable/es/vrender';
import type { ListTable } from '../ListTable';
import { Placement } from '@/const';
import { OnChainVTableProps } from '../types';
import { generateCacheFn } from '@/utils';
import Styles from './index.module.less';
import React from 'react';
import { VTableTooltip } from '@/component';
import { VTableTooltipOptions, WholeRow } from './types';

// 跨 OnChainVTable 实例共享同一个 tooltip div；customTooltip 任何时刻只会被一个实例持有，
// show 时记下清空函数，closeCustomTooltip 调用它把 React 内容清掉
let activeClearTooltip: ((target: HTMLElement) => void) | null = null;

const getGlobalToolTip = generateCacheFn(() => {
  const customTooltip = document.createElement('div');
  customTooltip.classList.add(Styles.custom_tooltip);
  return { customTooltip };
});

function showCustomTooltip<Row extends WholeRow>({
  tableInstance,
  tooltip,
  content,
  mousemoveInfo: { col, row },
}: {
  tableInstance: ListTable<Row>;
  tooltip: VTableTooltipOptions;
  content: React.ReactNode;
  mousemoveInfo: TableEventHandlersEventArgumentMap['mousemove_cell'];
}) {
  const rect = tableInstance.getVisibleCellRangeRelativeRect({ col, row });
  const { customTooltip } = getGlobalToolTip();
  const element = tableInstance.internalProps.element;
  if (customTooltip.parentElement !== element) {
    activeClearTooltip?.(customTooltip);
    element.appendChild(customTooltip);
  }
  const placement = tooltip.referencePosition?.placement || Placement.bottom;
  customTooltip.style.cssText = `
  width:${rect.width}px;
  height:${rect.height}px;
  top:${rect.top}px;
  left:${rect.left}px;
  `;
  tableInstance.setPortalContent?.(
    customTooltip,
    React.createElement(VTableTooltip, { placement, minWidth: rect.width, options: tooltip }, content),
  );
  activeClearTooltip = target => tableInstance.setPortalContent?.(target, null);
}

export function closeCustomTooltip() {
  const { customTooltip } = getGlobalToolTip();
  if (!customTooltip.isConnected) {
    return;
  }
  activeClearTooltip?.(customTooltip);
  activeClearTooltip = null;
}

function getHoveredText({ target, x, y }: TableEventHandlersEventArgumentMap['mousemove_cell']): IText | undefined {
  const graphic = target as unknown as IGraphic | undefined;
  if (!graphic) return undefined;
  if (graphic.type === 'text') return graphic as IText;

  const cell = getTargetCell(graphic);
  const latest = cell?.getChildByName('text-new', true) as IText | undefined;
  const previous = cell?.getChildByName('text-old', true) as IText | undefined;
  if (latest && previous) {
    if (latest.type === 'text' && latest.globalAABBBounds.contains(x, y)) return latest;
    if (previous.type === 'text' && previous.globalAABBBounds.contains(x, y)) return previous;
    return undefined;
  }
  const child = graphic.firstChild as IGraphic | undefined;
  return child?.type === 'text' ? (child as IText) : undefined;
}

export function generateTooltip<Row extends WholeRow>(
  tableInstance: ListTable<Row>,
  tooltip?: OnChainVTableProps<Row>['tooltip'],
) {
  if (!tooltip) {
    return () => {};
  }
  let current: IText | undefined;
  const close = () => {
    closeCustomTooltip();
    current = undefined;
  };
  const getContent = ({ value, col, row }: { value: any; col: number; row: number }) => {
    if (tooltip.template) {
      return tooltip.template(Object.assign({ targetText: value }, tableInstance.getCellInfo(col, row)));
    }
    if (tooltip.format) {
      return tooltip.format(Object.assign({ targetText: value }, tableInstance.getCellInfo(col, row)));
    }
    return String(value);
  };
  const eventIds = [
    tableInstance.on('mousemove_cell', (args) => {
      const textTarget = getHoveredText(args);
      const { col, row } = args;
      if (row >= 1 && textTarget?.cliped) {
        if (textTarget !== current) {
          current = textTarget;
          const value = textTarget.attribute.text ?? tableInstance.getCellValue(col, row);
          const content = getContent({ value, col, row });
          if (content) {
            showCustomTooltip({ tableInstance, tooltip, mousemoveInfo: args, content });
          } else {
            closeCustomTooltip();
          }
        }
      } else if (current) {
        close();
      }
    }),
    tableInstance.on('mouseleave_cell', close),
    tableInstance.on('click_cell', close),
  ];

  return () => {
    eventIds.forEach(tableInstance.off.bind(tableInstance));
  };
}
