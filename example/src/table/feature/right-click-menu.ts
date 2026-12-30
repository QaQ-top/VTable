import type * as VTable from '@visactor/vtable';
import type { DropDownMenuEventArgs, MenuListItem } from '@visactor/vtable/es/ts-types';
import type { ListTable } from '../ListTable';
import { RightClickMenuKey } from '@/const';
import { VTableFeatureUtils } from '.';
import { WholeRow } from './types';

const cellMenu: MenuListItem[] = [
  { text: '复制', menuKey: RightClickMenuKey.Copy },
  { text: '剪切', menuKey: RightClickMenuKey.Shear },
  { text: '粘贴', menuKey: RightClickMenuKey.Paste },
  { text: '删除', menuKey: RightClickMenuKey.Delete },
  { text: '向下插入数据', menuKey: RightClickMenuKey.InsertDown },
  { text: '向下插入空行', menuKey: RightClickMenuKey.InsertDownEmpty },
  { text: '删除行', menuKey: RightClickMenuKey.DeleteRow }
];

const getDefaultCellMenu = (field: string, row: number, col: number): VTable.TYPES.MenuListItem[] => {
  if (row === 0) {
    return [];
  }
  return cellMenu;
};

let copyData: VTable.TYPES.CellInfo[][] = [];
let pendingCut: { table: ListTable<any>; cells: { col: number; row: number; record: any; value: any }[] } | undefined;

interface GenerateDropDownMenuParams<Row extends WholeRow> {
  tableInstance: ListTable<Row>;
}

// 分组和筛选后的行号不等于源数组下标。按实际记录找到兄弟数组，跳过分组标题等合成行。
function sourceRows<Row extends WholeRow>(table: ListTable<Row>, row: number, col: number) {
  const record = table.getCellOriginRecord(col, row) as Row;
  if (!record || record.vtableMerge || table.isHeader(col, row)) return;
  const index = table.getRecordIndexByCell(col, row);
  if (index == null) return;
  const source = table.dataSource;
  let siblings = source.dataSourceObj.records as Row[];
  if (!Array.isArray(siblings)) return;
  if (Array.isArray(index) && !source.dataConfig?.groupByRules?.length) {
    let visible = table.records;
    for (const part of index.slice(0, -1)) {
      const parent = visible[part];
      if (!Array.isArray(parent?.children)) return;
      siblings = parent.children;
      visible = parent.filteredChildren ?? siblings;
    }
  }
  return { record, index, siblings };
}

function insertBelow<Row extends WholeRow>(table: ListTable<Row>, { col, row }: DropDownMenuEventArgs, empty: boolean) {
  const target = sourceRows(table, row, col);
  if (!target) return;
  const { record, index, siblings } = target;
  const [next] = table.getInsertionRecords(empty ? 1 : [record], row);
  if (table.dataSource.dataConfig?.filterRules?.length || table.dataSource.dataConfig?.groupByRules?.length) {
    const pos = siblings.indexOf(record);
    if (pos < 0) return;
    siblings.splice(pos + 1, 0, next);
    table.setRecords(table.dataSource.dataSourceObj.records as Row[]);
    return;
  }
  const after = typeof index === 'number' ? index + 1 : [...index.slice(0, -1), index[index.length - 1] + 1];
  table.addRecord(next, after);
}

const builtEvent: {
  [k in RightClickMenuKey]?: <Row extends WholeRow>(
    event: DropDownMenuEventArgs,
    { tableInstance }: GenerateDropDownMenuParams<Row>
  ) => void;
} = {
  [RightClickMenuKey.Copy]: (params, { tableInstance }) => {
    pendingCut = undefined;
    copyData = tableInstance.getSelectedCellInfos() || [];
  },
  [RightClickMenuKey.Paste]: async (params, { tableInstance }) => {
    const values = VTableFeatureUtils.getSelectedCellValue({
      tableInstance,
      selectCells: copyData,
      filter: cellInfo => cellInfo.cellLocation !== 'columnHeader'
    });
    if (!values.length) return;
    const cut = pendingCut;
    if (!cut) {
      await tableInstance.changeCellValidationValues(params.col, params.row, values);
      return;
    }
    const dataSource = tableInstance.dataSource;
    const source = dataSource.source;
    const results = await tableInstance.changeCellValues(
      params.col, params.row, values, true, true, false,
      () => pendingCut !== cut || tableInstance.dataSource !== dataSource || dataSource.source !== source
    );
    if (pendingCut !== cut || !values.every((row, i) => row.every((_, j) => results?.[i]?.[j] === true))) {
      return;
    }
    pendingCut = undefined;
    for (const cell of cut.cells) {
      const { col, row, record, value } = cell;
      const overlaps = cut.table === tableInstance && row >= params.row &&
        row < params.row + values.length && col >= params.col && col < params.col + values[row - params.row].length;
      if (!overlaps && !cut.table.isReleased && cut.table.getCellOriginRecord(col, row) === record &&
        Object.is(cut.table.getCellOriginValue(col, row), value)) {
        await cut.table.changeCellValidationValue(col, row, '');
      }
    }
  },
  [RightClickMenuKey.Shear]: (params, { tableInstance }) => {
    copyData = tableInstance.getSelectedCellInfos() || [];
    pendingCut = {
      table: tableInstance,
      cells: copyData.flat().filter(cell => cell.cellLocation === 'body').map(({ col, row, dataValue }) => ({
        col, row, record: tableInstance.getCellOriginRecord(col, row), value: dataValue
      }))
    };
  },
  [RightClickMenuKey.Delete]: (params, { tableInstance }) => {
    const selectCells = tableInstance.getSelectedCellInfos() || [];
    if (VTableFeatureUtils.cellIsSelectRange({ tableInstance, ...params, selectCells })) {
      VTableFeatureUtils.deleteSelectRange({ tableInstance, selectCells });
    } else {
      tableInstance.changeCellValidationValue(params.col, params.row, '');
    }
  },
  [RightClickMenuKey.InsertDown]: (params, { tableInstance }) => insertBelow(tableInstance, params, false),
  [RightClickMenuKey.InsertDownEmpty]: (params, { tableInstance }) => insertBelow(tableInstance, params, true),
  [RightClickMenuKey.DeleteRow]: (params, { tableInstance }) => {
    const selectCells = tableInstance.getSelectedCellInfos() || [];
    const rows = VTableFeatureUtils.cellIsSelectRange({ tableInstance, ...params, selectCells })
      ? new Set(selectCells.flat().map(cell => cell.row))
      : new Set([params.row]);
    const targets = Array.from(rows, row => sourceRows(tableInstance, row, params.col)).filter(Boolean);
    if (!targets.length) return;
    tableInstance.selectCells([]);
    const { dataSource } = tableInstance;
    if (dataSource.dataConfig?.filterRules?.length || dataSource.dataConfig?.groupByRules?.length || tableInstance.sortState) {
      // 同一对象可能在源数组出现多次，只移除选中的次数。一次压缩数组，避免逐行移动尾部。
      const groups = new Map<WholeRow[], Map<WholeRow, number>>();
      for (const { siblings, record } of targets) {
        if (!groups.has(siblings)) groups.set(siblings, new Map());
        const selected = groups.get(siblings)!;
        selected.set(record, (selected.get(record) ?? 0) + 1);
      }
      for (const [siblings, selected] of groups) {
        let write = 0;
        for (const record of siblings) {
          const count = selected.get(record) ?? 0;
          if (count) selected.set(record, count - 1);
          else siblings[write++] = record;
        }
        siblings.length = write;
      }
      tableInstance.setRecords(dataSource.dataSourceObj.records as typeof tableInstance.records);
    } else {
      tableInstance.deleteRecords(targets.map(target => target.index) as number[] | number[][]);
    }
  }
};

function generateDropDownMenu<Row extends WholeRow>({ tableInstance }: { tableInstance: ListTable<Row> }) {
  const eventIds = [
    tableInstance.on('dropdown_menu_click', params => {
      const { cellLocation, menuKey, field } = params;
      switch (cellLocation) {
        case 'body':
          builtEvent[menuKey as RightClickMenuKey]?.(params, { tableInstance });
          break;
        case 'rowHeader':
          break;
        case 'columnHeader':
          tableInstance.setDropDownMenuHighlight([{ menuKey, field: field as any }]);
          break;
        case 'cornerHeader':
          break;
      }
    })
  ];

  return () => {
    eventIds.forEach(tableInstance.off.bind(tableInstance));
  };
}

export const rightClickMenu = {
  getCellMenu: (
    params?: VTable.TYPES.MenuListItem[] | ((field: string, row: number, col: number) => VTable.TYPES.MenuListItem[])
  ) => {
    return (field: string, row: number, col: number) => {
      const custom = typeof params === 'function' ? params(field, row, col) : params;
      const menus = VTableFeatureUtils.mergeMenu(getDefaultCellMenu(field, row, col), custom);
      return (menus.length ? menus : undefined) as VTable.TYPES.MenuListItem[];
    };
  },
  builtEvent,
  generateDropDownMenu
};
