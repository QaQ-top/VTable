import type { TableEventHandlersEventArgumentMap } from '@visactor/vtable/es/ts-types';
import { type IGraphic, type IText } from '@visactor/vtable/es/vrender';
import type { ListTable } from '../ListTable';
import { Placement } from '@/const';
import { isNil } from 'lodash';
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
  if (!customTooltip.getAttribute('rendered')) {
    customTooltip.setAttribute('rendered', '1');
    tableInstance.internalProps.element.appendChild(customTooltip);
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

export function generateTooltip<Row extends WholeRow>(
  tableInstance: ListTable<Row>,
  tooltip?: OnChainVTableProps<Row>['tooltip'],
) {
  if (!tooltip) {
    return () => {};
  }
  const data = {
    current: null as IText | null,
    move: new Set<IText>(),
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
      const target = args.target as unknown as IGraphic | IText;
      const textTarget = (isNil(target.cliped) ? target.firstChild : target) as IText | null;
      const { col, row } = args;
      if (row >= 1 && textTarget?.cliped) {
        // 切到新的截断 VText 才更新内容；同 cell 内切到非截断行/非 VText 走 else 关掉
        if (!data.move.has(textTarget) || textTarget !== data.current) {
          data.current = textTarget;
          data.move.add(textTarget);
          const value = textTarget.attribute.text || tableInstance.getCellValue(col, row);
          const content = getContent({ value, col, row });
          if (tooltip.template) {
            content && showCustomTooltip({ tableInstance, tooltip, mousemoveInfo: args, content });
          } else {
            const rect = tableInstance.getVisibleCellRangeRelativeRect({ col, row });
            content &&
              tableInstance.showTooltip(col, row, {
                ...tooltip,
                style: {
                  ...tooltip.style,
                  arrowMark: false,
                },
                content: content as string,
                referencePosition: { rect, placement: tooltip.referencePosition?.placement || Placement.bottom },
              });
          }
        }
      } else if (data.current) {
        closeCustomTooltip();
        data.current = null;
      }
    }),
    tableInstance.on('mouseleave_cell', () => {
      closeCustomTooltip();
      data.move.clear();
    }),
    tableInstance.on('click_cell', () => {
      closeCustomTooltip();
      data.move.clear();
    }),
  ];

  return () => {
    eventIds.forEach(tableInstance.off.bind(tableInstance));
  };
}
