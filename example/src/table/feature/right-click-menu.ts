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
  [RightClickMenuKey.InsertDown]: (params, { tableInstance }) => {
    const recordIndex = tableInstance.getRecordShowIndexByCell(params.col, params.row);
    if (recordIndex < 0) {
      return;
    }
    const data = Object.assign({}, tableInstance.records[recordIndex]);
    const newRecords = tableInstance.getInsertionRecords([data]);
    tableInstance.records.splice(recordIndex + 1, 0, ...(newRecords as any));
    tableInstance.setRecords(tableInstance.records);
  },
  [RightClickMenuKey.InsertDownEmpty]: (params, { tableInstance }) => {
    const recordIndex = tableInstance.getRecordShowIndexByCell(params.col, params.row);
    const newRecords = tableInstance.getInsertionRecords(1);
    if (recordIndex < 0) {
      tableInstance.records.push(...(newRecords as any));
    } else {
      tableInstance.records.splice(recordIndex + 1, 0, ...(newRecords as any));
    }
    tableInstance.setRecords(tableInstance.records);
  },
  [RightClickMenuKey.DeleteRow]: (params, { tableInstance }) => {
    const selectCells = tableInstance.getSelectedCellInfos() || [];
    const selected = selectCells.flat(1);
    const recordIndex = tableInstance.getRecordShowIndexByCell(0, params.row);
    if (recordIndex < 0) {
      return;
    }
    if (selected.length && VTableFeatureUtils.cellIsSelectRange({ tableInstance, ...params, selectCells })) {
      const rows = Array.from(new Set(selected.map(({ row }) => row)))
        .sort((a, b) => b - a)
        .map(row => tableInstance.getRecordShowIndexByCell(0, row))
        .filter(idx => idx >= 0);
      rows.forEach(idx => tableInstance.records.splice(idx, 1));
    } else {
      tableInstance.records.splice(recordIndex, 1);
    }
    tableInstance.selectCells([]);
    tableInstance.setRecords(tableInstance.records);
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
      params = typeof params == 'function' ? params(field, row, col) : params;
      const menus = VTableFeatureUtils.mergeMenu(getDefaultCellMenu(field, row, col), params);
      return (menus.length ? menus : undefined) as VTable.TYPES.MenuListItem[];
    };
  },
  builtEvent,
  generateDropDownMenu
};
