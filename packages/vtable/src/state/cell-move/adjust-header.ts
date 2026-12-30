import type { ListTable } from '../../ListTable';
import type { PivotHeaderLayoutMap } from '../../layout/pivot-header-layout';
import type { CellAddress } from '../../ts-types';
import type { BaseTableAPI } from '../../ts-types/base-table';

export function adjustMoveHeaderTarget(source: CellAddress, target: CellAddress, table: BaseTableAPI) {
  const sourceCellRange = table.getCellRange(source.col, source.row);

  if (
    table.isColumnHeader(source.col, source.row) ||
    ((table as ListTable).stateManager.columnMove.movingColumnOrRow === 'column' && source.row === 0)
  ) {
    // 处理是目标位置处是合并单元格的情况
    const targetCellRange = table.getCellRange(target.col, sourceCellRange.start.row);
    // 如果是拖拽处是body target.row处理成表头最后一层
    if (target.row >= table.columnHeaderLevelCount) {
      target.row = Math.max(table.columnHeaderLevelCount - 1, 0);
    }
    //如果拖拽目标的列在原位置的右侧 位置是合并单元格的最右侧
    if (target.col >= source.col) {
      target.col = targetCellRange.end.col;
    } else {
      target.col = targetCellRange.start.col;
    } //左侧 位置是合并单元格的最左侧
  } else if (
    table.isRowHeader(source.col, source.row)
    // ||
    // ((table as ListTable).transpose && table.internalProps.layoutMap.isSeriesNumberInBody(source.col, source.row))
  ) {
    const layoutMap = table.internalProps.layoutMap as PivotHeaderLayoutMap;
    const targetCellRange = table.getCellRange(sourceCellRange.start.col, target.row);
    if (target.col >= table.rowHeaderLevelCount + layoutMap.leftRowSeriesNumberColumnCount) {
      target.col = table.rowHeaderLevelCount + layoutMap.leftRowSeriesNumberColumnCount - 1;
    }
    // tree模式[透视表行表头]
    if (layoutMap.rowHierarchyType === 'tree') {
      const sourceRowHeaderPaths = layoutMap.getCellHeaderPathsWithTreeNode(source.col, source.row)
        .rowHeaderPaths as any;
      const targetRowHeaderPaths = layoutMap.getCellHeaderPathsWithTreeNode(target.col, target.row)
        .rowHeaderPaths as any;
      if (sourceRowHeaderPaths.length <= targetRowHeaderPaths.length) {
        const targetPathNode = targetRowHeaderPaths[sourceRowHeaderPaths.length - 1]; //找到共同层级节点
        // 根据这个目标节点找到结束的row index
        if (targetPathNode) {
          if (target.row >= source.row) {
            //如果拖拽目标的列在原位置的上面 位置是层级的最上端
            target.row = targetPathNode.startInTotal + targetPathNode.size - 1 + table.columnHeaderLevelCount;
          } else {
            target.row = targetPathNode.startInTotal + table.columnHeaderLevelCount;
          }
        } //如果拖拽目标的列在原位置的下面 位置是层级的最下端
      }
    } else if (target.row >= source.row) {
      //table模式 如果拖拽目标的列在原位置的下面 位置是层级的最下端
      target.row = targetCellRange.end.row;
    } else {
      //table模式  如果拖拽目标的列在原位置的上面 位置是层级的最上端
      target.row = targetCellRange.start.row;
    }
  }
  return target;
}

type IndexMove = { sourceIndex: number; targetIndex: number; sourceSize: number };

/** targetIndex is the moved block's final starting index, not the pre-move target. */
function getMovedIndex(col: number, { sourceIndex, targetIndex, sourceSize }: IndexMove): number {
  if (col >= sourceIndex && col < sourceIndex + sourceSize) {
    return targetIndex + col - sourceIndex;
  }
  if (sourceIndex < targetIndex && col >= sourceIndex + sourceSize && col < targetIndex + sourceSize) {
    return col - sourceSize;
  }
  if (sourceIndex > targetIndex && col >= targetIndex && col < sourceIndex) {
    return col + sourceSize;
  }
  return col;
}

export function adjustWidthResizedColMap(moveContext: IndexMove, table: BaseTableAPI) {
  const resized = table.internalProps._widthResizedColMap;
  if (resized.size > 0) {
    const indices = Array.from(resized.keys()) as number[];
    resized.clear();
    indices.forEach(col => resized.add(getMovedIndex(col, moveContext)));
  }
}

export function adjustColWidthsLimit(moveContext: IndexMove, table: ListTable) {
  // Preserve both definition-based and runtime min/max constraints, including manually resized columns.
  const limits: ListTable['colWidthsLimit'] = {};
  Object.entries(table.colWidthsLimit).forEach(([col, limit]) => {
    limits[getMovedIndex(Number(col), moveContext)] = limit;
  });
  table.colWidthsLimit = limits;
}

// 手动行高和调整标记必须使用同一份行号映射，避免插入相邻行时覆盖原有高度。
function remapResizedRows(table: BaseTableAPI, mapRow: (row: number) => number | undefined) {
  const { _heightResizedRowMap: resized, _editStyleManualHeights: heights } = table.internalProps;
  if (!resized.size) return;
  const entries = Array.from(resized, row => [row, heights?.get(row)] as const);
  resized.clear();
  heights?.clear();
  for (const [row, height] of entries) {
    const next = mapRow(row);
    if (next === undefined) continue;
    resized.add(next);
    if (height !== undefined) heights.set(next, height);
  }
}

export function adjustHeightResizedRowMap(moveContext: IndexMove, table: BaseTableAPI) {
  remapResizedRows(table, row => getMovedIndex(row, moveContext));
}

export function adjustHeightResizedRowMapWithAddRecordIndex(table: ListTable, recordIndex: number, records: any[]) {
  const headerCount = table.transpose ? table.rowHeaderLevelCount : table.columnHeaderLevelCount;
  const start = recordIndex + headerCount;
  remapResizedRows(table, row => (row >= start ? row + records.length : row));
}

export function adjustHeightResizedRowMapWithDeleteRecordIndex(table: ListTable, recordIndexs: number[]) {
  const headerCount = table.transpose ? table.rowHeaderLevelCount : table.columnHeaderLevelCount;
  recordIndexs.sort((a, b) => b - a);
  for (const index of recordIndexs) {
    const removed = index + headerCount;
    remapResizedRows(table, row => (row === removed ? undefined : row > removed ? row - 1 : row));
  }
}
