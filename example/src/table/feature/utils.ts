import type * as VTable from '@visactor/vtable';
import type { ListTable } from '../ListTable';
import type { BaseTableAPI } from '@visactor/vtable/es/ts-types/base-table';
import type { CellAddress, ColumnsDefine } from '@visactor/vtable/es/ts-types';
import { computeColWidth } from '@visactor/vtable/es/scenegraph/layout/compute-col-width';
import { computeRowHeight } from '@visactor/vtable/es/scenegraph/layout/compute-row-height';
import { RightClickMenuKey } from '@/const';
import { isEmpty, isNil } from 'lodash';
import { WholeRow } from './types';
import { IGraphicAttribute, IGroupAttribute, ITextAttribute } from '@visactor/vtable/es/vrender';

export class VTableFeatureUtils {
  static isValid(value: any) {
    return value !== null && value !== undefined;
  }

  static getSelectedCellValue<Row extends WholeRow>({
    tableInstance,
    selectCells,
    filter,
  }: {
    tableInstance: ListTable<Row>;
    filter?: (cellInfo: VTable.TYPES.CellInfo) => boolean;
    selectCells?: VTable.TYPES.CellInfo[][];
  }) {
    selectCells = selectCells || tableInstance.getSelectedCellInfos() || [];
    if (filter) {
      selectCells = selectCells.map((cellInfos) => cellInfos.filter(filter)).filter((cellInfos) => cellInfos.length);
    }
    return selectCells.map((cellInfos) =>
      cellInfos.map((cellInfo) => cellInfo.value),
    );
  }

  static deleteSelectRange<Row extends WholeRow>({
    selectCells,
    tableInstance,
  }: {
    tableInstance: ListTable<Row>;
    selectCells?: VTable.TYPES.CellInfo[][];
  }) {
    selectCells = selectCells || tableInstance.getSelectedCellInfos() || [];
    selectCells.forEach((cellInfos) =>
      cellInfos.forEach(({ col, row }) => {
        tableInstance.changeCellValidationValue(col, row, '');
      }),
    );
    return selectCells;
  }

  static cellIsSelectRange<Row extends WholeRow>({
    tableInstance,
    row,
    col,
    selectCells,
  }: {
    selectCells?: VTable.TYPES.CellInfo[][];
    tableInstance: ListTable<Row>;
    col: number;
    row: number;
  }) {
    selectCells = selectCells || tableInstance.getSelectedCellInfos() || [];
    return selectCells.some((cellInfos) => cellInfos.some((cellInfo) => col === cellInfo.col && row === cellInfo.row));
  }

  static mergeMenu(...menusCollection: (VTable.TYPES.MenuListItem[] | undefined)[]) {
    const menuObject: Record<string, (VTable.TYPES.MenuListItem & { show?: false }) | undefined> = {};
    for (const menus of menusCollection) {
      if (menus) {
        for (const item of menus) {
          if (typeof item == 'string') {
            menuObject[item] = item;
          } else {
            const menu = menuObject[item.menuKey || ''];
            menuObject[item.menuKey || ''] = Object.assign(menu || {}, item);
          }
        }
      }
    }
    return Object.values(menuObject).filter((i) => Boolean(i) && i?.show !== false) as VTable.TYPES.MenuListItem[];
  }

  static deleteDefaultMenu(keys?: RightClickMenuKey[]) {
    return (keys || Object.values(RightClickMenuKey)).map((key) => ({
      menuKey: key,
      show: false,
    })) as VTable.TYPES.MenuListItem[];
  }

  static getPadding({
    tableApi,
    row,
    col,
    defaultPadding,
  }: {
    tableApi: BaseTableAPI;
    row: number;
    col: number;
    defaultPadding?: number[];
  }) {
    let pad = tableApi.theme.defaultStyle?.padding;
    if (row == 0) {
      pad = tableApi.theme.headerStyle?.padding;
    } else if (col == 0) {
      pad = tableApi.theme.rowHeaderStyle?.padding;
    } else {
      pad = tableApi.theme.bodyStyle?.padding;
    }

    if (typeof pad == 'function') {
      return defaultPadding;
    } else if (pad instanceof Array) {
      return pad.map((i) => i ?? 0);
    } else {
      return pad;
    }
  }

  static getAmendModifyMarkValue({
    newValue,
    oldValue,
    hasModifyMark,
  }: {
    hasModifyMark?: boolean;
    newValue: any;
    oldValue: any;
  }) {
    if (hasModifyMark && (isNil(newValue) || newValue === '')) {
      return oldValue;
    }
    return newValue;
  }

  static insensitiveChangeValue<Row extends WholeRow>({
    tableInstance,
    col,
    row,
    value,
    renderColl = true,
  }: {
    tableInstance: ListTable<Row>;
    col: number;
    row: number;
    value: any;
    renderColl?: boolean;
  }) {
    const column = tableInstance.internalProps.layoutMap.getBody(col, row);
    const recordIndex = tableInstance.getRecordShowIndexByCell(col, row);
    tableInstance.dataSource.changeFieldValue(
      value,
      recordIndex,
      column.field!,
      col,
      row,
      tableInstance as BaseTableAPI,
    );
    if (renderColl) {
      tableInstance.scenegraph.updateCellContent(col, row);
      this.autoUpdateCellWidthHeight({ tableInstance, col, row });
    }
  }

  static autoUpdateCellWidthHeight<Row extends WholeRow>({
    tableInstance,
    col,
    row,
  }: {
    tableInstance: ListTable<Row>;
    col: number;
    row: number;
  }) {
    if (
      tableInstance.widthMode === 'adaptive' ||
      (tableInstance.autoFillWidth && tableInstance.getAllColsWidth() <= tableInstance.tableNoFrameWidth)
    ) {
      if (tableInstance.internalProps._widthResizedColMap.size === 0) {
        tableInstance.scenegraph.recalculateColWidths();
      }
    } else if (!tableInstance.internalProps._widthResizedColMap.has(col)) {
      const oldWidth = tableInstance.getColWidth(col);
      const newWidth = computeColWidth(col, 0, tableInstance.rowCount - 1, tableInstance as BaseTableAPI, false);
      if (newWidth !== oldWidth) {
        tableInstance.scenegraph.updateColWidth(col, newWidth - oldWidth);
      }
    }
    if (
      tableInstance.heightMode === 'adaptive' ||
      (tableInstance.autoFillHeight && tableInstance.getAllRowsHeight() <= tableInstance.tableNoFrameHeight)
    ) {
      if (tableInstance.internalProps._heightResizedRowMap.size === 0) {
        tableInstance.scenegraph.recalculateRowHeights();
      }
    } else if (tableInstance.isAutoRowHeight() && !tableInstance.internalProps._heightResizedRowMap.has(row)) {
      const oldHeight = tableInstance.getRowHeight(row);
      const newHeight = computeRowHeight(row, 0, tableInstance.colCount - 1, tableInstance as BaseTableAPI);
      tableInstance.scenegraph.updateRowHeight(row, newHeight - oldHeight);
    }
  }

  static isEmptyValue(value: any) {
    return isEmpty(value);
  }

  static getRowRecordIdx<Row extends WholeRow>(param: { tableInstance: ListTable<Row>; row: number }) {
    const hasHeader = param.tableInstance.hasHeader;
    return {
      hasHeader,
      recordIdx: param.tableInstance.getRecordShowIndexByCell(0, param.row),
    };
  }

  static getColumnIdx<Row extends WholeRow>(param: { tableInstance: ListTable<Row>; col: number }) {
    const hasNumberColumn = param.tableInstance.hasNumberColumn;
    return {
      hasNumberColumn,
      columnIdx: hasNumberColumn ? param.col - 1 : param.col,
    };
  }

  static getCellAddressByIndex<Row extends WholeRow>(param: {
    tableInstance: ListTable<Row>;
    colIdx: number;
    rowIdx: number;
  }) {
    const hasHeader = param.tableInstance.hasHeader;
    const hasNumberColumn = param.tableInstance.hasNumberColumn;
    return {
      hasHeader,
      hasNumberColumn,
      col: hasNumberColumn ? param.colIdx + 1 : param.colIdx,
      row: hasHeader ? param.rowIdx + 1 : param.colIdx,
    };
  }

  static getFrozenLayout<Row extends WholeRow>(param: { tableInstance: ListTable<Row> }) {
    const { tableInstance } = param;
    const leftFixedColumn: (ColumnsDefine[0] | null)[] = [];
    const fixedWidth = Array(tableInstance.frozenColCount)
      .fill(null)
      .reduce((fixedWidth, _, index) => {
        leftFixedColumn.push(tableInstance.hasNumberColumn && index === 0 ? null : tableInstance.columns[index]);
        return fixedWidth + tableInstance.getColWidth(index);
      }, 0);

    const topFixedRow: (Row | null)[] = [];
    const fixedHeight = Array(Math.max(tableInstance.frozenRowCount, Number(tableInstance.hasHeader)))
      .fill(null)
      .reduce((fixedHeight, _, index) => {
        topFixedRow.push(tableInstance.hasHeader && index === 0 ? null : tableInstance.records[index]);
        return fixedHeight + tableInstance.getRowHeight(index);
      }, 0);

    const rightFixedColumn: ColumnsDefine = [];
    const rightFixedWidth = Array(tableInstance.rightFrozenColCount)
      .fill(null)
      .reduce((fixedWidth, _, index) => {
        const colIdx = tableInstance.columns.length - index;
        const { col } = VTableFeatureUtils.getCellAddressByIndex({ tableInstance, colIdx, rowIdx: 0 });
        rightFixedColumn.push(tableInstance.columns[colIdx]);
        return fixedWidth + tableInstance.getColWidth(col);
      }, 0);

    const bottomFixedRow: Row[] = [];
    const bottomFixedHeight = Array(tableInstance.bottomFrozenRowCount)
      .fill(null)
      .reduce((fixedHeight, _, index) => {
        const rowIdx = tableInstance.records.length - index;
        const { row } = VTableFeatureUtils.getCellAddressByIndex({ tableInstance, colIdx: 0, rowIdx });
        bottomFixedRow.push(tableInstance.records[rowIdx]);
        return fixedHeight + tableInstance.getRowHeight(row);
      }, 0);

    return {
      leftFixedColumn,
      rightFixedColumn,
      topFixedRow,
      bottomFixedRow,
      top: fixedHeight,
      left: fixedWidth,
      right: rightFixedWidth,
      bottom: bottomFixedHeight,
    };
  }

  static getFixCellLayout<Row extends WholeRow>({
    type,
    tableInstance,
    col,
    row,
    rect,
    borderWidth,
  }: {
    tableInstance: ListTable<Row>;
    rect: { top: number; left: number; width: number; height: number };
    type: 'cover' | 'inside';
    borderWidth?: number;
  } & CellAddress) {
    const borderLineWidth = borderWidth || tableInstance.getCellStyle(col, row).borderLineWidth;
    const format = (value: number, borderWidth: number) =>
      borderWidth ? value + borderWidth / 2 - borderWidth : value;

    if (borderLineWidth instanceof Array) {
      const [top, right, bottom, left]: number[] = borderLineWidth.map((i) => (isNil(i) ? 0 : (i as number)));
      if (type == 'cover') {
        return {
          top: Math.ceil(format(rect.top, top)),
          left: Math.ceil(format(rect.left, left)),
          width: rect.width + right,
          height: rect.height + bottom,
        };
      } else {
        return {
          top: Math.ceil(rect.top + top / 2),
          left: Math.ceil(rect.left + left / 2),
          width: rect.width - right,
          height: rect.height - bottom,
        };
      }
    } else {
      if (type == 'cover') {
        return {
          top: Math.ceil(format(rect.top, borderLineWidth)),
          left: Math.ceil(format(rect.left, borderLineWidth)),
          width: rect.width + borderLineWidth,
          height: rect.height + borderLineWidth,
        };
      } else {
        return {
          top: Math.ceil(rect.top + borderLineWidth / 2),
          left: Math.ceil(rect.left + borderLineWidth / 2),
          width: rect.width - borderLineWidth,
          height: rect.height - borderLineWidth,
        };
      }
    }
  }

  static getMergeType<Row extends WholeRow>(record: Row) {
    const isEmpty = record.__type == 'empty';
    const isButton = record.__type == 'button';
    const isTitle = record.__type == 'title';

    return {
      isEmpty,
      isButton,
      isTitle,
    };
  }

  static isGroupMergeCell<Row extends WholeRow>(
    param: { tableInstance: ListTable<Row> } & CellAddress,
    callback?: (param: { record?: Row; isGroupMergeCell: boolean }) => void,
  ) {
    if (param.tableInstance.isGroup) {
      const record: Row = param.tableInstance.getRecordByRowCol(param.col, param.row);
      const isGroupMergeCell = !!record.__type;
      callback?.({ record, isGroupMergeCell });
      return isGroupMergeCell;
    } else {
      callback?.({ isGroupMergeCell: false });
      return false;
    }
  }

  static getSuspectedFnValue<T, P>(suspected: T | ((p: P) => T), p: P): T {
    if (typeof suspected == 'function') {
      return (suspected as Function)(p);
    } else {
      return suspected;
    }
  }

  static getCellInfoStyles(cellInfo: VTable.TYPES.CustomRenderFunctionArg) {
    const table = cellInfo.table as ListTable<any>;
    return table.correctOptions.cellStyles;
  }

  static getCellTextStyles(
    cellInfo: VTable.TYPES.CustomRenderFunctionArg,
  ): Partial<ITextAttribute & IGraphicAttribute> {
    const cellStyles = VTableFeatureUtils.getCellInfoStyles(cellInfo);
    const padding = VTableFeatureUtils.getSuspectedFnValue(cellStyles?.padding, cellInfo);
    return {
      ...(cellStyles as Record<string, any>),
      maxLineWidth: (cellInfo.rect?.width || 0) - (padding?.[1] || 5) * 2,
      fontSize: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.fontSize, cellInfo),
      fontFamily: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.fontFamily, cellInfo),
      fontWeight: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.fontWeight, cellInfo),
      fontVariant: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.fontVariant, cellInfo),
      fontStyle: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.fontStyle, cellInfo),
      underline: Number(cellStyles?.underline),
      underlineDash: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.underlineDash, cellInfo),
      lineThrough: Number(cellStyles?.lineThrough),
      //@ts-ignore
      boundsPadding: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.padding, cellInfo),
    };
  }

  static getCellGroupStyles(
    cellInfo: VTable.TYPES.CustomRenderFunctionArg,
  ): Partial<IGroupAttribute & IGraphicAttribute> {
    const cellStyles = VTableFeatureUtils.getCellInfoStyles(cellInfo);
    const padding = VTableFeatureUtils.getSuspectedFnValue(cellStyles?.padding, cellInfo);
    return {
      ...(cellStyles as Record<string, any>),
      //@ts-ignore
      maxLineWidth: (cellInfo.rect?.width || 0) - (padding?.[1] || 5) * 2,
      //@ts-ignore
      boundsPadding: padding,
    } as Partial<IGroupAttribute & IGraphicAttribute>;
  }
}