import type * as VTable from '@visactor/vtable';
import type { ListTable } from '../ListTable';
import { VTableFeatureUtils } from '.';
import { WholeRow } from './types';
/**
 * 生成填充事件
 */
export function generateFillHandle<Row extends WholeRow>(tableInstance: ListTable<Row>) {
  const fillManage = {
    fillData: [] as string[][],
    fillEndSelectedRange: {} as VTable.TYPES.CellRange,
    fill({ direction }: Parameters<VTable.TYPES.TableEventListener<'drag_fill_handle_end'>>[0]) {
      const minCol = Math.min(this.fillEndSelectedRange.start.col, this.fillEndSelectedRange.end.col);
      const minRow = Math.min(this.fillEndSelectedRange.start.row, this.fillEndSelectedRange.end.row);
      if (direction === 'bottom') {
        const startRow = this.fillEndSelectedRange.start.row + this.fillData.length;
        const endRow = this.fillEndSelectedRange.end.row;
        tableInstance.changeCellValidationValues(minCol, startRow, this.getFillRowData(endRow - startRow + 1));
      } else if (direction === 'right') {
        const startCol = this.fillEndSelectedRange.start.col + this.fillData[0].length;
        const endCol = this.fillEndSelectedRange.end.col;
        tableInstance.changeCellValidationValues(startCol, minRow, this.getFillColData(endCol - startCol + 1));
      } else if (direction === 'top') {
        const startRow = this.fillEndSelectedRange.start.row - this.fillData.length;
        const endRow = this.fillEndSelectedRange.end.row;
        tableInstance.changeCellValidationValues(minCol, endRow, this.getFillRowData(startRow - endRow + 1, 'reverse'));
      } else if (direction === 'left') {
        const startCol = this.fillEndSelectedRange.start.col - this.fillData[0].length;
        const endCol = this.fillEndSelectedRange.end.col;
        tableInstance.changeCellValidationValues(endCol, minRow, this.getFillColData(startCol - endCol + 1, 'reverse'));
      }
    },

    getFillRowData(len: number, reverse?: 'reverse') {
      const data = [...this.fillData];
      if (reverse) {
        data.reverse();
      }
      const fillData = Array(len)
        .fill(null)
        .map((_, idx) => {
          return data[idx] ?? data[idx % this.fillData.length];
        });
      return reverse ? fillData.reverse() : fillData;
    },
    getFillColData(len: number, reverse?: 'reverse') {
      return this.fillData.map((data) => {
        const rows = [...data];
        if (reverse) {
          rows.reverse();
        }
        const cols = Array(len)
          .fill(null)
          .map((_, idx) => {
            return rows[idx] ?? rows[idx % rows.length];
          });
        return reverse ? cols.reverse() : cols;
      });
    },
  };

  const eventIds = [
    tableInstance.on('mousedown_fill_handle', (arg) => {
      fillManage.fillData = VTableFeatureUtils.getSelectedCellValue({ tableInstance });
    }),
    tableInstance.on('drag_fill_handle_end', (arg) => {
      fillManage.fillEndSelectedRange = tableInstance.getSelectedCellRanges()[0];
      fillManage.fill(arg);
    }),
    tableInstance.on('dblclick_fill_handle', (arg) => {}),
  ];

  return () => {
    eventIds.forEach(tableInstance.off.bind(tableInstance));
  };
}