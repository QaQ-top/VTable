import type { ListTable } from '../../ListTable';
import type { PivotHeaderLayoutMap } from '../../layout/pivot-header-layout';
import { flushCornerCustomMergeContentUpdates } from '../../scenegraph/utils/corner-custom-merge';
import type { IndicatorData } from '../../ts-types/list-table/layout-map/api';
import type { StateManager } from '../state';

// columnResizeType?: 'column' | 'indicator' | 'all' | 'indicatorGroup';
export function updateResizeColumn(xInTable: number, yInTable: number, state: StateManager) {
  xInTable = Math.ceil(xInTable);
  yInTable = Math.ceil(yInTable);
  let detaX = state.columnResize.isRightFrozen ? state.columnResize.x - xInTable : xInTable - state.columnResize.x;
  // table.getColWidth会使用Math.round，因此这里直接跳过小于1px的修改
  if (Math.abs(detaX) < 1) {
    return;
  }

  const { table, columnResize } = state;
  const col = columnResize.col;
  const width = table.getColWidth(col);
  const minWidth = Math.max(table.getMinColWidth(col), table.internalProps.limitMinWidth);
  const maxWidth = table.getMaxColWidth(col);
  let minDelta = Math.ceil(minWidth - width);
  let maxDelta = Math.floor(maxWidth - width);

  // Adaptive resizing transfers width to/from the adjacent column, so both limits constrain the same delta.
  if (table.widthMode === 'adaptive' && col < table.colCount - 1) {
    const rightWidth = table.getColWidth(col + 1);
    const rightMin = Math.max(table.getMinColWidth(col + 1), table.internalProps.limitMinWidth);
    const rightMax = table.getMaxColWidth(col + 1);
    minDelta = Math.max(minDelta, Math.ceil(rightWidth - rightMax));
    maxDelta = Math.min(maxDelta, Math.floor(rightWidth - rightMin));
  }

  // A constrained drag must never move opposite to the pointer (including initially inconsistent widths).
  if (minDelta > maxDelta) {
    return;
  }
  const requestedDelta = detaX;
  detaX = Math.min(maxDelta, Math.max(minDelta, Math.trunc(requestedDelta)));
  if (!detaX || detaX * requestedDelta <= 0) {
    return;
  }

  if (
    state.columnResize.col < state.table.rowHeaderLevelCount ||
    state.columnResize.col >= state.table.colCount - state.table.rightFrozenColCount
  ) {
    updateResizeColForColumn(detaX, state);
  } else if (state.table.internalProps.columnResizeType === 'indicator') {
    updateResizeColForIndicator(detaX, state);
  } else if (state.table.internalProps.columnResizeType === 'indicatorGroup') {
    updateResizeColForIndicatorGroup(detaX, state);
  } else if (state.table.internalProps.columnResizeType === 'all') {
    updateResizeColForAll(detaX, state);
  } else {
    // state.table.internalProps.columnResizeType === 'column'
    updateResizeColForColumn(detaX, state);
  }

  // if (state.table.widthMode === 'adaptive' && state.columnResize.col < state.table.colCount - 1) {
  //   // in adaptive mode, the right column width can not be negative
  //   const rightColWidth = state.table.getColWidth(state.columnResize.col + 1);
  //   if (rightColWidth - detaX < 0) {
  //     detaX = rightColWidth;
  //   }
  //   state.table.scenegraph.updateColWidth(state.columnResize.col, detaX);
  //   state.table.scenegraph.updateColWidth(state.columnResize.col + 1, -detaX);
  // } else {
  //   state.table.scenegraph.updateColWidth(state.columnResize.col, detaX);
  // }
  // Retain the unconsumed pointer displacement at a width limit; reversing only resumes at the actual boundary.
  state.columnResize.x += state.columnResize.isRightFrozen ? -detaX : detaX;

  // update resize column component
  state.table.scenegraph.component.updateResizeCol(state.columnResize.col, yInTable, state.columnResize.isRightFrozen);
  state.table._updateSize();
  //#region 后续可以考虑将下面的逻辑统一到_updateSize中
  state.table.internalProps.legends?.forEach(legend => {
    legend?.resize();
  });
  if (state.table.internalProps.title) {
    state.table.internalProps.title.resize();
  }
  if (state.table.internalProps.emptyTip) {
    state.table.internalProps.emptyTip.resize();
  }
  //#endregion
  if (
    state.columnResize.col < state.table.frozenColCount &&
    !state.table.isPivotTable() &&
    !(state.table as ListTable).transpose
  ) {
    state.table.scenegraph.component.setFrozenColumnShadow(
      state.table.frozenColCount - 1,
      state.columnResize.isRightFrozen
    );
  } else if (state.table.options.frozenColCount) {
    state.table.scenegraph.component.setFrozenColumnShadow(state.table.frozenColCount - 1);
  }
  if (
    state.columnResize.col >= state.table.colCount - state.table.rightFrozenColCount &&
    !state.table.isPivotTable() &&
    !(state.table as ListTable).transpose
  ) {
    state.table.scenegraph.component.setRightFrozenColumnShadow(state.table.colCount - state.table.rightFrozenColCount);
  } else if (state.table.options.rightFrozenColCount) {
    state.table.scenegraph.component.setRightFrozenColumnShadow(state.table.colCount - state.table.rightFrozenColCount);
  }

  // stage rerender
  state.table.scenegraph.updateNextFrame();
}

function updateResizeColForColumn(detaX: number, state: StateManager) {
  const pendingCornerCustomMergeRanges = new Map();
  if (state.table.widthMode === 'adaptive' && state.columnResize.col < state.table.colCount - 1) {
    // in adaptive mode, the right column width can not be negative
    // const rightColWidth = state.table.getColWidth(state.columnResize.col + 1);
    // if (rightColWidth - detaX < 0) {
    //   detaX = rightColWidth;
    // }
    state.table.scenegraph.updateColWidth(
      state.columnResize.col,
      detaX,
      undefined,
      undefined,
      pendingCornerCustomMergeRanges
    );
    state.table.scenegraph.updateColWidth(
      state.columnResize.col + 1,
      -detaX,
      undefined,
      undefined,
      pendingCornerCustomMergeRanges
    );

    state.table.internalProps._widthResizedColMap.add(state.columnResize.col);
    state.table.internalProps._widthResizedColMap.add(state.columnResize.col + 1);
  } else {
    state.table.scenegraph.updateColWidth(
      state.columnResize.col,
      detaX,
      undefined,
      undefined,
      pendingCornerCustomMergeRanges
    );
    state.table.internalProps._widthResizedColMap.add(state.columnResize.col);
  }
  flushCornerCustomMergeContentUpdates(pendingCornerCustomMergeRanges, state.table);
}

function updateResizeColForAll(detaX: number, state: StateManager) {
  // 全列调整
  const layout = state.table.internalProps.layoutMap as PivotHeaderLayoutMap;
  const pendingCornerCustomMergeRanges = new Map();
  for (let col = state.table.frozenColCount; col < state.table.colCount - state.table.rightFrozenColCount; col++) {
    // 是否禁止调整列宽disableColumnResize 对应canResizeColumn的逻辑判断
    if (!(state.table.internalProps.transpose || (state.table.isPivotTable() && !layout.indicatorsAsCol))) {
      const cellDefine = layout.getBody(col, state.table.columnHeaderLevelCount);
      if ((cellDefine as IndicatorData)?.disableColumnResize) {
        continue;
      }
    }
    // state.table.setColWidth(col, afterSize);
    state.table.scenegraph.updateColWidth(col, detaX, undefined, undefined, pendingCornerCustomMergeRanges);
    state.table.internalProps._widthResizedColMap.add(col);
  }
  flushCornerCustomMergeContentUpdates(pendingCornerCustomMergeRanges, state.table);
}

function updateResizeColForIndicator(detaX: number, state: StateManager) {
  const layout = state.table.internalProps.layoutMap as PivotHeaderLayoutMap;
  let resizeIndicatorKey;
  let resizeDimensionKey;
  let resizeDimensionValue;
  if (layout.indicatorsAsCol) {
    resizeIndicatorKey = layout.getIndicatorKey(state.columnResize.col, state.table.columnHeaderLevelCount);
  } else {
    const headerPaths = layout.getCellHeaderPaths(state.columnResize.col, state.table.columnHeaderLevelCount - 1);
    const headerPath = headerPaths.colHeaderPaths[headerPaths.colHeaderPaths.length - 1];
    resizeDimensionKey = headerPath.dimensionKey;
    resizeDimensionValue = headerPath.value;
  }
  const pendingCornerCustomMergeRanges = new Map();
  for (let col = state.table.rowHeaderLevelCount; col < state.table.colCount - state.table.rightFrozenColCount; col++) {
    const indicatorKey = layout.getIndicatorKey(col, state.table.columnHeaderLevelCount);
    if (layout.indicatorsAsCol && indicatorKey === resizeIndicatorKey) {
      state.table.scenegraph.updateColWidth(col, detaX, undefined, undefined, pendingCornerCustomMergeRanges);
      state.table.internalProps._widthResizedColMap.add(col);
    } else if (!layout.indicatorsAsCol) {
      const headerPaths = layout.getCellHeaderPaths(col, state.table.columnHeaderLevelCount - 1);
      const headerPath = headerPaths?.colHeaderPaths[headerPaths.colHeaderPaths.length - 1];
      if (headerPath && resizeDimensionKey === headerPath.dimensionKey && resizeDimensionValue === headerPath.value) {
        state.table.scenegraph.updateColWidth(col, detaX, undefined, undefined, pendingCornerCustomMergeRanges);
        state.table.internalProps._widthResizedColMap.add(col);
      }
    }
  }
  flushCornerCustomMergeContentUpdates(pendingCornerCustomMergeRanges, state.table);
}

function updateResizeColForIndicatorGroup(detaX: number, state: StateManager) {
  // not support for PivotChart temply
  const layout = state.table.internalProps.layoutMap as PivotHeaderLayoutMap;
  //通过getCellHeaderPaths接口获取列表头最后一层指标维度的path
  const headerPaths = layout.getCellHeaderPaths(state.columnResize.col, state.table.columnHeaderLevelCount);
  const node = layout.getHeadNodeByRowOrColDimensions(
    headerPaths.colHeaderPaths.slice(0, headerPaths.colHeaderPaths.length - 1)
  ) as any;
  // 计算宽度受影响列的起止
  const startCol = node.startInTotal + state.table.frozenColCount;
  const endCol = node.startInTotal + state.table.frozenColCount + node.size - 1;
  // 计算当前受影响列的总宽度 后面会利用这个计算比例
  const totalColWidth = state.table.getColsWidth(startCol, endCol);
  const moveX = detaX; // 纠正moveX 用于指标列均分该值
  const pendingCornerCustomMergeRanges = new Map();
  for (let col = startCol; col <= endCol; col++) {
    // 是否禁止调整列宽disableColumnResize 对应canResizeColumn的逻辑判断
    if (!(state.table.internalProps.transpose || (state.table.isPivotTable() && !layout.indicatorsAsCol))) {
      const cellDefine = layout.getBody(col, state.table.columnHeaderLevelCount);
      if ((cellDefine as IndicatorData)?.disableColumnResize) {
        continue;
      }
    }
    const prevWidth = state.table.getColWidth(col);

    // deltaWidth <0.5 & >=-0.5 在updateRowWidth函数中会被Math.round处理为0，导致高度更新失效
    let deltaWidth = (prevWidth / totalColWidth) * moveX;
    if (deltaWidth > 0 && deltaWidth < 0.5) {
      deltaWidth = 0.5;
    } else if (deltaWidth < 0 && deltaWidth >= -0.5) {
      deltaWidth = -0.5;
    }
    state.table.scenegraph.updateColWidth(col, deltaWidth, undefined, undefined, pendingCornerCustomMergeRanges);
    state.table.internalProps._widthResizedColMap.add(col);
  }
  flushCornerCustomMergeContentUpdates(pendingCornerCustomMergeRanges, state.table);
}
