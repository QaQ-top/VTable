import type * as VTable from '@visactor/vtable';
import type { ListTable } from '../ListTable';
import type { CellAddress, ColumnsDefine } from '@visactor/vtable/es/ts-types';
import { isNil } from 'lodash';
import { WholeRow } from './types';
import { IGraphicAttribute, IGroupAttribute, ITextAttribute } from '@visactor/vtable/es/vrender';
import { SelectProps } from 'antd';
import { SelectEditor } from '../editor';

/** getEditorOptions 按 table+field 维度缓存：同 table 同 field 第二次起直接返回、不再触发 getEditor；WeakMap 在 table GC 时自动释放 */
const editorOptionsCache = new WeakMap<object, Map<string, SelectProps['options']>>();

export class VTableFeatureUtils {
  /** 值非 null 且非 undefined */
  static isValid(value: any) {
    return value !== null && value !== undefined;
  }

  /** 取选中单元格的值矩阵；可按 filter 过滤；不传 selectCells 时取当前选中区 */
  static getSelectedCellValue<Row extends WholeRow>({
    tableInstance,
    selectCells,
    filter
  }: {
    tableInstance: ListTable<Row>;
    filter?: (cellInfo: VTable.TYPES.CellInfo) => boolean;
    selectCells?: VTable.TYPES.CellInfo[][];
  }) {
    selectCells = selectCells || tableInstance.getSelectedCellInfos() || [];
    if (filter) {
      selectCells = selectCells.map(cellInfos => cellInfos.filter(filter)).filter(cellInfos => cellInfos.length);
    }
    return selectCells.map(cellInfos => cellInfos.map(cellInfo => cellInfo.dataValue));
  }

  /** 清空选中区所有单元格：通过写入空串触发校验层处理删除逻辑 */
  static deleteSelectRange<Row extends WholeRow>({
    selectCells,
    tableInstance
  }: {
    tableInstance: ListTable<Row>;
    selectCells?: VTable.TYPES.CellInfo[][];
  }) {
    selectCells = selectCells || tableInstance.getSelectedCellInfos() || [];
    selectCells.forEach(cellInfos =>
      cellInfos.forEach(({ col, row }) => {
        tableInstance.changeCellValidationValue(col, row, '');
      })
    );
    return selectCells;
  }

  /** 判断 (col,row) 是否落在任一选中区内；不传 selectCells 时取当前选中区 */
  static cellIsSelectRange<Row extends WholeRow>({
    tableInstance,
    row,
    col,
    selectCells
  }: {
    selectCells?: VTable.TYPES.CellInfo[][];
    tableInstance: ListTable<Row>;
    col: number;
    row: number;
  }) {
    selectCells = selectCells || tableInstance.getSelectedCellInfos() || [];
    return selectCells.some(cellInfos => cellInfos.some(cellInfo => col === cellInfo.col && row === cellInfo.row));
  }

  /**
   * 从 cellInfo 拿到当前列的 editor.props.options（仅支持对象形式 editor: { props: { options: [...] } }）。
   * 字符串（'Select'）和函数（({ table }) => new Editor(...)）形式拿不到，返回 undefined。
   */
  static getEditorOptions<Row extends WholeRow>({
    table,
    col,
    row
  }: VTable.TYPES.CustomRenderFunctionArg<ListTable<Row>>): SelectProps['options'] {
    const field = (table.getBodyColumnDefine(col, row) as { field?: string } | undefined)?.field;
    let cache = editorOptionsCache.get(table as unknown as object);
    if (!cache) {
      cache = new Map();
      editorOptionsCache.set(table as unknown as object, cache);
    }
    if (field && cache.has(field)) {
      return cache.get(field)!;
    }
    const options = (table.correctOptions.mosaic?.scope === 'value' && table.isMosaicProtectedCell(col, row)
        ? table.getEditorDisplayOptions(col, row)
        : (table.getEditor(col, row) as SelectEditor<Row>)?.options?.props?.options) || [];
    if (field) {
      cache.set(field, options);
    }
    return options;
  }

  /**
   * 取当前 cell editor 当前选中值对应的 label。
   * 读 editor.getValue()，在 options 里查 value 匹配项的 label；未匹配返回 undefined
   */
  static getEditorLabel<Row extends WholeRow>(
    params: VTable.TYPES.CustomRenderFunctionArg<ListTable<Row>> | SelectProps['options'],
    value?: any
  ): string | undefined {
    let list = [];
    if (Array.isArray(params)) {
      list = params;
    } else {
      list = VTableFeatureUtils.getEditorOptions(params);
      value = params.value;
    }
    return list.find(o => o.value === value)?.label?.toString();
  }

  /** 多份菜单按 menuKey 合并：后传入的覆盖先传入的；show:false 显式隐藏默认项 */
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
    return Object.values(menuObject).filter(i => Boolean(i) && i?.show !== false) as VTable.TYPES.MenuListItem[];
  }

  /** colIdx/rowIdx 转 vtable col/row：hasHeader 加 1 行，hasNumberColumn 加 1 列 */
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
      row: hasHeader ? param.rowIdx + 1 : param.colIdx
    };
  }

  /** 汇总冻结布局：左/右冻结列、上/下冻结行 + 各自总宽高，给 editor/tooltip 定位用 */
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
      bottom: bottomFixedHeight
    };
  }

  /** cover: 边框外侧 rect（用于盖住 cell 边框的 overlay）；inside: 边框内侧 rect（用于 cell 内部内容定位） */
  static getFixCellLayout<Row extends WholeRow>({
    type,
    tableInstance,
    col,
    row,
    rect,
    borderWidth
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
      const [top, right, bottom, left]: number[] = borderLineWidth.map(i => (isNil(i) ? 0 : (i as number)));
      if (type == 'cover') {
        return {
          top: Math.ceil(format(rect.top, top)),
          left: Math.ceil(format(rect.left, left)),
          width: rect.width + right,
          height: rect.height + bottom
        };
      } else {
        return {
          top: Math.ceil(rect.top + top / 2),
          left: Math.ceil(rect.left + left / 2),
          width: rect.width - right,
          height: rect.height - bottom
        };
      }
    } else {
      if (type == 'cover') {
        return {
          top: Math.ceil(format(rect.top, borderLineWidth)),
          left: Math.ceil(format(rect.left, borderLineWidth)),
          width: rect.width + borderLineWidth,
          height: rect.height + borderLineWidth
        };
      } else {
        return {
          top: Math.ceil(rect.top + borderLineWidth / 2),
          left: Math.ceil(rect.left + borderLineWidth / 2),
          width: rect.width - borderLineWidth,
          height: rect.height - borderLineWidth
        };
      }
    }
  }

  /** vtable 部分配置（如 style.padding）允许是值或函数；统一按"是函数就调，否则直接用"处理 */
  static getSuspectedFnValue<T, P>(suspected: T | ((p: P) => T), p: P): T {
    if (typeof suspected == 'function') {
      return (suspected as Function)(p);
    } else {
      return suspected;
    }
  }

  /** 把值归一为有限数字；undefined/非数/null/非数字都退化为 0 */
  static coerceNumber(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  /** 取 cellInfo 对应表格的全局 cellStyles 配置（correctOptions 已被 vtable 合并过的最终配置） */
  static getCellInfoStyles(cellInfo: VTable.TYPES.CustomRenderFunctionArg) {
    const table = cellInfo.table as ListTable<any>;
    return table.correctOptions.cellStyles;
  }

  /** 自定义 render 文本用：合并 cellStyles + 计算 maxLineWidth，函数式字段求值；underline/lineThrough 走 coerceNumber */
  static getCellTextStyles(
    cellInfo: VTable.TYPES.CustomRenderFunctionArg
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
      underline: VTableFeatureUtils.coerceNumber(
        VTableFeatureUtils.getSuspectedFnValue(cellStyles?.underline, cellInfo)
      ),
      underlineDash: VTableFeatureUtils.getSuspectedFnValue(cellStyles?.underlineDash, cellInfo),
      lineThrough: VTableFeatureUtils.coerceNumber(
        VTableFeatureUtils.getSuspectedFnValue(cellStyles?.lineThrough, cellInfo)
      )
    };
  }

  /** 自定义 render 容器 group 用：合并 cellStyles + maxLineWidth + boundsPadding，boundsPadding 用 padding 数组 */
  static getCellGroupStyles(
    cellInfo: VTable.TYPES.CustomRenderFunctionArg
  ): Partial<IGroupAttribute & IGraphicAttribute> {
    const cellStyles = VTableFeatureUtils.getCellInfoStyles(cellInfo);
    const padding = VTableFeatureUtils.getSuspectedFnValue(cellStyles?.padding, cellInfo);
    return {
      ...(cellStyles as Record<string, any>),
      //@ts-ignore
      maxLineWidth: (cellInfo.rect?.width || 0) - (padding?.[1] || 5) * 2,
      //@ts-ignore
      boundsPadding: padding
    } as Partial<IGroupAttribute & IGraphicAttribute>;
  }
}
