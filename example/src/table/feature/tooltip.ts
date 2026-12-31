import type { TableEventHandlersEventArgumentMap } from '@visactor/vtable/es/ts-types';
import { getTargetCell } from '@visactor/vtable';
import { type IGraphic, type IText } from '@visactor/vtable/es/vrender';
import type { ListTable } from '../ListTable';
import { Placement } from '@/const';
import { OnChainVTableProps } from '../types';
import { generateCacheFn } from '@/utils';
import Styles from './index.module.less';
import React from 'react';
import { Popover } from 'antd';
import { getRenderHint } from '@/component/render-utils';
import type { RenderHint } from '@/component/render-utils';
import { VTableTooltip } from '@/component';
import { VTableTooltipOptions, WholeRow } from './types';

// 跨 OnChainVTable 实例共享同一个 tooltip div；customTooltip 任何时刻只会被一个实例持有，
// show 时记下清空函数，closeCustomTooltip 调用它把 React 内容清掉
let activeTable: ListTable<any> | undefined;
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
  image
}: {
  tableInstance: ListTable<Row>;
  tooltip: VTableTooltipOptions;
  content: React.ReactNode;
  mousemoveInfo: TableEventHandlersEventArgumentMap['mousemove_cell'];
  image?: Extract<RenderHint, { kind: 'image' }>;
}) {
  const rect = tableInstance.getVisibleCellRangeRelativeRect({ col, row });
  if (!rect || rect.width <= 0 || rect.height <= 0) return;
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
    image
      ? React.createElement(
          Popover,
          {
            open: true,
            placement: 'right',
            arrow: false,
            content: React.createElement('img', {
              src: image.src,
              alt: image.alt,
              style: {
                width: image.width, height: image.height, objectFit: image.objectFit ?? 'contain', display: 'block',
                boxSizing: 'border-box', border: image.borderColor ? (image.borderWidth ?? 1) + 'px solid ' + image.borderColor : undefined,
                  borderRadius: image.borderRadius
              }
            })
          },
          React.createElement('div', { style: { width: '100%', height: '100%', visibility: 'hidden' } })
        )
      : React.createElement(VTableTooltip, { placement, minWidth: rect.width, options: tooltip }, content)
  );
  activeTable = tableInstance;
  activeClearTooltip = target => tableInstance.setPortalContent?.(target, null);
}

export function closeCustomTooltip(table?: ListTable<any>) {
  if (!activeTable || (table && activeTable !== table)) return;
  const { customTooltip } = getGlobalToolTip();

  activeClearTooltip?.(customTooltip);
  activeClearTooltip = null;
  activeTable = undefined;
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
  tooltip?: OnChainVTableProps<Row>['tooltip']
) {
  let current: IGraphic | undefined;
  const close = () => {
    closeCustomTooltip(tableInstance);
    current = undefined;
  };
  const getContent = ({ value, col, row }: { value: any; col: number; row: number }) => {
    if (tooltip?.template) {
      return tooltip.template(Object.assign({ targetText: value }, tableInstance.getCellInfo(col, row)));
    }
    if (tooltip?.format) {
      return tooltip.format(Object.assign({ targetText: value }, tableInstance.getCellInfo(col, row)));
    }
    return String(value);
  };
  const eventIds = [
    tableInstance.on('mousemove_cell', args => {
      let target = args.target as unknown as IGraphic | undefined;
      const cell = target && getTargetCell(target);
      let hint = getRenderHint(target);
      while (!hint && target && target !== cell) {
        target = target.parent as IGraphic | undefined;
        hint = getRenderHint(target);
      }
      if (
        hint &&
        args.row >= 1 &&
        !tableInstance.isMosaicProtectedCell(args.col, args.row) &&
        (hint.kind === 'image' || tooltip)
      ) {
        if (target !== current || activeTable !== tableInstance) {
          current = target;
          showCustomTooltip({
            tableInstance,
            tooltip: tooltip ?? {},
            mousemoveInfo: args,
            content: hint.kind === 'text' ? getContent({ value: hint.text, col: args.col, row: args.row }) : null,
            image: hint.kind === 'image' ? hint : undefined
          });
        }
        return;
      }
      if (tableInstance.isMosaicProtectedCell(args.col, args.row)) {
        close();
        return;
      }
      const textTarget = getHoveredText(args);
      const { col, row } = args;
      if (tooltip && row >= 1 && textTarget?.cliped) {
        if (textTarget !== current || activeTable !== tableInstance) {
          current = textTarget;
          const value = textTarget.attribute.text ?? tableInstance.getCellValue(col, row);
          const content = getContent({ value, col, row });
          if (content) {
            showCustomTooltip({ tableInstance, tooltip, mousemoveInfo: args, content });
          } else {
            closeCustomTooltip(tableInstance);
          }
        }
      } else if (current) {
        close();
      }
    }),
    tableInstance.on('mouseleave_cell', close),
    tableInstance.on('click_cell', close),
    tableInstance.on('scroll', close),
    tableInstance.on('resize_column', close),
    tableInstance.on('keydown', close),
    tableInstance.on('change_cell_value', close)
  ];

  return () => {
    close();
    eventIds.forEach(tableInstance.off.bind(tableInstance));
  };
}
