import { ListTable } from '../ListTable';
import { WholeRow } from './types';

/**
 * @description 单元格修改标记样式管理（已剥离 HistoryEdit，保留接口占位）
 */
export class CellEditStyle<Row extends WholeRow> {
  readonly tableInstance: ListTable<Row>;

  constructor({ tableInstance }: { tableInstance: ListTable<Row> }) {
    this.tableInstance = tableInstance;
  }

  updateCellStyles(_arrangement: unknown[]) {
    // noop: 历史编辑已移除
  }

  clearAllCellStyles() {
    // noop: 历史编辑已移除
  }
}