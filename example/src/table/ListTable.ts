import { ListTable as BasicsListTable } from '@visactor/vtable';
import {
  CellRange,
  ListTableConstructorOptions,
  TableEventHandlersEventArgumentMap,
  TableEventHandlersReturnMap,
} from '@visactor/vtable/es/ts-types';
import { CustomEvent, CustomEventName, OnChainVTableProps } from './type';
import { VTableFeatureUtils } from './feature';
import type { CustomEditor, Editor } from './editor';
import { WholeRow } from './feature/types';
import { ConfigProviderProps } from 'antd';

type Options<Row extends WholeRow> = ListTableConstructorOptions &
  Pick<OnChainVTableProps<Row>, 'rowKey' | 'namespace' | 'extra' | 'configProviderProps' | 'cellStyles'>;

export class ListTable<Row extends WholeRow> extends BasicsListTable {
  readonly rowKey: string;
  readonly namespace: string;
  readonly configProviderProps?: ConfigProviderProps;

  get correctOptions() {
    return this.options as Options<Row>;
  }

  override get records(): Row[] {
    return super.records;
  }

  get hasHeader() {
    return !!this.header.length;
  }

  get hasNumberColumn() {
    return !!this.options.rowSeriesNumber;
  }

  get isGroup() {
    return !!this.correctOptions.extra?.group;
  }

  constructor(container: HTMLElement, options: Options<Row>) {
    super(container, options);
    this.rowKey = typeof options.rowKey == 'function' ? options.rowKey() : options.rowKey;
    this.namespace = typeof options.namespace == 'function' ? options.namespace() : options.namespace!;
    this.configProviderProps = options.configProviderProps;
    paste(this);
  }

  updateDimension(dimension: string) {
    const group = this.correctOptions.extra?.group;
    if (group) {
      this.records.forEach((record) => {
        const { isEmpty, isButton } = VTableFeatureUtils.getMergeType(record);
        if (isEmpty || isButton) {
          (record as any)[dimension] = record[group.dimension];
        }
      });
      group.dimension = dimension;
      super.setRecords(this.records);
    }
  }

  getInsertionRecords(param: number | Row[]) {
    if (param instanceof Array) {
      return param.map((i) => ({ ...i, [this.rowKey]: `${Date.now()}-${Math.random()}` }));
    }
    const keyValues = this.columns.map((column, colIdx) => {
      const { col } = VTableFeatureUtils.getCellAddressByIndex({ tableInstance: this, colIdx, rowIdx: 0 });
      const editor = this.getEditor(col, 0);
      const defValue = editor?.options?.attr?.defValue;
      return {
        [String(column.field)]: defValue === '' ? null : defValue || null,
      };
    });
    return Array(param)
      .fill(null)
      .map(() => Object.assign({ [this.rowKey]: `${Date.now()}-${Math.random()}` }, ...keyValues));
  }

  override setRecords(records: Row[]) {
    super.setRecords(records);
  }

  override fireListeners<TYPE extends keyof TableEventHandlersEventArgumentMap>(
    type: TYPE,
    event: TableEventHandlersEventArgumentMap[TYPE],
  ): TableEventHandlersReturnMap[TYPE][] {
    this.handleTargetBindEvent(type, event);
    return super.fireListeners(type, event);
  }

  handleTargetBindEvent<TYPE extends CustomEventName>(type: TYPE, event: TableEventHandlersEventArgumentMap[TYPE]) {
    const objectEvent = event as Record<string, any> | null;
    let incident = objectEvent?.target;
    while (incident) {
      const customEvent: CustomEvent<CustomEventName, Row> | undefined = incident?.attribute?.event;
      const isBubbling = customEvent?.[type]?.call(this, event);
      if (isBubbling !== false) {
        if (incident.parent !== incident) {
          incident = incident.parent;
        } else {
          incident = null;
        }
      } else {
        incident = null;
      }
    }
  }

  async validationValues(
    startCol: number,
    startRow: number,
    values: (string | number)[][],
  ): Promise<[number, number, (string | number)[][]]> {
    const editorMap = new Map<string, Editor<any, Row>>();

    for (let rowIdx = 0; rowIdx < values.length; rowIdx++) {
      const row = startRow + rowIdx;
      const rowValues = values[rowIdx];
      for (let colIdx = 0; colIdx < rowValues.length; colIdx++) {
        const colValue = rowValues[colIdx];
        const col = startCol + colIdx;
        const key = `${col}${row}`;
        const editor = editorMap.get(key) || editorMap.set(key, this.getEditor(col, row) as any).get(key);
        const isSuccessful = await editor?.customValidation?.({ row, col, value: colValue });
        if (!isSuccessful) {
          values[rowIdx][colIdx] = this.getCellValue(col, row);
        }
      }
    }
    return [startCol, startRow, values];
  }

  async changeCellValidationValue(
    col: number,
    row: number,
    value: string | number | null,
    workOnEditableCell = false,
  ): Promise<void> {
    const editor = this.getEditor(col, row) as Editor<any, Row>;
    const isSuccessful = await editor?.customValidation?.({ row, col, value });
    if (!isSuccessful) {
      value = this.getCellValue(col, row);
    }
    return super.changeCellValue(col, row, value, workOnEditableCell);
  }

  async changeCellValidationValues(
    startCol: number,
    startRow: number,
    values: (string | number)[][],
    workOnEditableCell = false,
  ): Promise<void> {
    const params = await this.validationValues(startCol, startRow, values);
    super.changeCellValues(...params, workOnEditableCell);
  }

  override getEditor<T extends React.FC>(col: number, row: number): CustomEditor<T, Row> {
    return super.getEditor(col, row) as any;
  }

  override getCopyValue(): string | null {
    if (this.stateManager.select?.ranges?.length > 0) {
      const ranges = this.stateManager.select.ranges;
      let minCol = Math.min(ranges[0].start.col, ranges[0].end.col);
      let maxCol = Math.max(ranges[0].start.col, ranges[0].end.col);
      let minRow = Math.min(ranges[0].start.row, ranges[0].end.row);
      let maxRow = Math.max(ranges[0].start.row, ranges[0].end.row);
      ranges.forEach((a: CellRange) => {
        minCol = Math.min(minCol, a.start.col, a.end.col);
        maxCol = Math.max(maxCol, a.start.col, a.end.col);
        minRow = Math.min(minRow, a.start.row, a.end.row);
        maxRow = Math.max(maxRow, a.start.row, a.end.row);
      });
      const isExistDataInRow = (r: number) => {
        let isExist = false;
        ranges.forEach((range: CellRange) => {
          const minRow = Math.min(range.start.row, range.end.row);
          const maxRow = Math.max(range.start.row, range.end.row);
          if (minRow <= r && maxRow >= r) {
            isExist = true;
          }
        });
        return isExist;
      };
      const isExistDataInCol = (c: number) => {
        let isExist = false;
        ranges.forEach((range: CellRange) => {
          const minCol = Math.min(range.start.col, range.end.col);
          const maxCol = Math.max(range.start.col, range.end.col);
          if (minCol <= c && maxCol >= c) {
            isExist = true;
          }
        });
        return isExist;
      };

      const getRangeExistDataInCell = (c: number, r: number) => {
        let isExistRange;
        ranges.forEach((range: CellRange) => {
          const minRow = Math.min(range.start.row, range.end.row);
          const maxRow = Math.max(range.start.row, range.end.row);
          const minCol = Math.min(range.start.col, range.end.col);
          const maxCol = Math.max(range.start.col, range.end.col);
          if (minCol <= c && maxCol >= c && minRow <= r && maxRow >= r) {
            isExistRange = range;
          }
        });
        return isExistRange;
      };
      const getCopyCellValue = (col: number, row: number, range?: CellRange): string | Promise<string> | void => {
        const cellRange = this.getCellRange(col, row);
        let copyStartCol = cellRange.start.col;
        let copyStartRow = cellRange.start.row;
        if (range) {
          const rangeMinCol = Math.min(range.start.col, range.end.col);
          const rangeMinRow = Math.min(range.start.row, range.end.row);
          copyStartCol = Math.max(rangeMinCol, cellRange.start.col);
          copyStartRow = Math.max(rangeMinRow, cellRange.start.row);
        }

        if (copyStartCol !== col || copyStartRow !== row) {
          return '';
        }
        return this.getCellValue(col, row);
      };
      let copyValue = '';

      for (let r = minRow; r <= maxRow; r++) {
        const isExistData = isExistDataInRow(r);
        if (isExistData) {
          for (let c = minCol; c <= maxCol; c++) {
            const isExistDataCol = isExistDataInCol(c);
            if (isExistDataCol) {
              const range: CellRange | undefined = getRangeExistDataInCell(c, r);
              if (range) {
                const copyCellValue = getCopyCellValue(c, r, range);
                if (typeof Promise !== 'undefined' && copyCellValue instanceof Promise) {
                  // async data cannot be retrieved
                } else {
                  const strCellValue = VTableFeatureUtils.isValid(copyCellValue) ? `${copyCellValue}` : '';
                  if (!/^\[object .*\]$/.exec(strCellValue)) {
                    copyValue += strCellValue;
                  }
                }
                if (c < range.end.col || c < maxCol) {
                  copyValue += '\t';
                }
              } else {
                copyValue += '\t';
              }
            }
          }
          if (r < maxRow) {
            copyValue += '\r\n';
          }
        }
      }
      if (this.options?.formatCopyValue) {
        copyValue = this.options.formatCopyValue(copyValue);
      }
      return copyValue;
    }
    return '';
  }
}

function paste<Row extends WholeRow>(table: ListTable<Row>) {
  const handler = table.internalProps.handler;
  const listeners: Record<number, { type: string }> = (handler as any).listeners;
  Object.entries(listeners).forEach(([id, { type }]) => {
    if (type === 'paste') {
      handler.off(Number(id));
    }
  });
  handler.on(table.getElement(), 'paste', (e: any) => {
    if (table.keyboardOptions?.pasteValueToCell) {
      if (table.editorManager?.editingEditor) {
        return;
      }
      if (table.stateManager.select.ranges?.length > 0) {
        if (navigator.clipboard?.read) {
          navigator.clipboard.read().then((clipboardItems) => {
            for (const item of clipboardItems) {
              if (item.types.includes('text/html')) {
                pasteHtmlToTable(item, table);
              } else if (item.types.length === 1 && item.types[0] === 'text/plain') {
                pasteTextToTable(item, table);
              }
            }
          });
        } else {
          const ranges = table.stateManager.select.ranges;
          const col = Math.min(ranges[0].start.col, ranges[0].end.col);
          const row = Math.min(ranges[0].start.row, ranges[0].end.row);

          const clipboardData = e.clipboardData || window.Clipboard;
          const pastedData = clipboardData.getData('text');
          const rows = pastedData.split('\n');
          const values: (string | number)[][] = [];
          rows.forEach(function (rowCells: any, rowIndex: number) {
            const cells = rowCells.split('\t');
            const rowValues: (string | number)[] = [];
            values.push(rowValues);
            cells.forEach(function (cell: string, cellIndex: number) {
              if (cellIndex === cells.length - 1) {
                cell = cell.trim();
              }
              rowValues.push(cell);
            });
          });
          table.changeCellValidationValues(col, row, values);
        }
      }
    }
  });
}

function handlePasteValues(
  values: (string | number)[][],
  rowCount: number,
  colCount: number,
  selectedRowCount: number,
  selectedColCount: number,
) {
  if (selectedColCount > colCount || selectedRowCount > rowCount) {
    if (selectedColCount % colCount === 0 && selectedRowCount % rowCount === 0) {
      const toPasteValues: (string | number)[][] = [];
      for (let i = 0; i < selectedRowCount; i++) {
        const rowPasteValue: (string | number)[] = [];
        toPasteValues.push(rowPasteValue);
        for (let j = 0; j < selectedColCount; j++) {
          const copiedRow = i % rowCount;
          const copiedCol = j % colCount;
          rowPasteValue.push(values[copiedRow][copiedCol]);
        }
      }
      return toPasteValues;
    }
    return values;
  }
  return values;
}

function pasteTextToTable<Row extends WholeRow>(item: ClipboardItem, table: ListTable<Row>) {
  const ranges = table.stateManager.select.ranges;
  const selectRangeLength = ranges.length;
  const col = Math.min(ranges[selectRangeLength - 1].start.col, ranges[selectRangeLength - 1].end.col);
  const row = Math.min(ranges[selectRangeLength - 1].start.row, ranges[selectRangeLength - 1].end.row);
  const maxCol = Math.max(ranges[selectRangeLength - 1].start.col, ranges[selectRangeLength - 1].end.col);
  const maxRow = Math.max(ranges[selectRangeLength - 1].start.row, ranges[selectRangeLength - 1].end.row);
  let pasteValuesColCount = 0;
  let pasteValuesRowCount = 0;
  item.getType('text/plain').then((blob: any) => {
    blob.text().then((pastedData: any) => {
      const rows = pastedData.replace(/\r(?!\n)/g, '\r\n').split('\r\n');
      let values: (string | number)[][] = [];
      if (rows.length > 1 && rows[rows.length - 1] === '') {
        rows.pop();
      }
      rows.forEach(function (rowCells: any, rowIndex: number) {
        const cells = rowCells.split('\t');
        const rowValues: (string | number)[] = [];
        values.push(rowValues);
        cells.forEach(function (cell: string, cellIndex: number) {
          if (cell.includes('\n')) {
            cell = cell
              .replace(/^"(.*)"$/, '$1')
              .replace(/["]*/g, (match) => new Array(Math.floor(match.length / 2)).fill('"').join(''));
          }
          rowValues.push(cell);
        });
        pasteValuesColCount = Math.max(pasteValuesColCount, rowValues?.length ?? 0);
      });
      pasteValuesRowCount = values.length ?? 0;
      values = handlePasteValues(values, pasteValuesRowCount, pasteValuesColCount, maxRow - row + 1, maxCol - col + 1);
      table.changeCellValidationValues(col, row, values, true);
    });
  });
}

function pasteHtmlToTable<Row extends WholeRow>(item: ClipboardItem, table: ListTable<Row>) {
  const ranges = table.stateManager.select.ranges;
  const selectRangeLength = ranges.length;
  const col = Math.min(ranges[selectRangeLength - 1].start.col, ranges[selectRangeLength - 1].end.col);
  const row = Math.min(ranges[selectRangeLength - 1].start.row, ranges[selectRangeLength - 1].end.row);
  const maxCol = Math.max(ranges[selectRangeLength - 1].start.col, ranges[selectRangeLength - 1].end.col);
  const maxRow = Math.max(ranges[selectRangeLength - 1].start.row, ranges[selectRangeLength - 1].end.row);
  let pasteValuesColCount = 0;
  let pasteValuesRowCount = 0;
  let values: (string | number)[][] = [];
  const regex = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
  const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/g;
  item.getType('text/html').then((blob: any) => {
    blob.text().then((pastedData: any) => {
      if (pastedData && /(<table)|(<TABLE)/g.test(pastedData)) {
        const matches: any[] = Array.from(pastedData.matchAll(regex));
        for (const match of matches) {
          const rowContent = match[1];
          const cellMatches: RegExpMatchArray[] = Array.from(rowContent.matchAll(cellRegex));
          const rowValues = cellMatches.map((cellMatch) => {
            return cellMatch[1]
              .replace(/(<(?!br)([^>]+)>)/gi, '')
              .replace(/<br(\s*|\/)>[\r\n]?/gim, '\n')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&#9;/gi, '\t')
              .replace(/&nbsp;/g, ' ');
          });
          values.push(rowValues);
          pasteValuesColCount = Math.max(pasteValuesColCount, rowValues?.length ?? 0);
        }
        pasteValuesRowCount = values.length ?? 0;
        values = handlePasteValues(values, pasteValuesRowCount, pasteValuesColCount, maxRow - row + 1, maxCol - col + 1);
        table.changeCellValidationValues(col, row, values, true);
      } else {
        navigator.clipboard.read().then((clipboardItems) => {
          for (const item of clipboardItems) {
            if (item.types.includes('text/plain')) {
              item.getType('text/plain').then((blob: Blob) => {
                blob.text().then((data) => _pasteValue(table, data));
              });
            }
          }
        });
      }
    });
  });
}

function _pasteValue<Row extends WholeRow>(table: ListTable<Row>, pastedData: string) {
  const ranges = table.stateManager.select.ranges;
  const selectRangeLength = ranges.length;
  const col = Math.min(ranges[selectRangeLength - 1].start.col, ranges[selectRangeLength - 1].end.col);
  const row = Math.min(ranges[selectRangeLength - 1].start.row, ranges[selectRangeLength - 1].end.row);
  const maxCol = Math.max(ranges[selectRangeLength - 1].start.col, ranges[selectRangeLength - 1].end.col);
  const maxRow = Math.max(ranges[selectRangeLength - 1].start.row, ranges[selectRangeLength - 1].end.row);
  let pasteValuesColCount = 0;
  let pasteValuesRowCount = 0;
  let values: (string | number)[][] = [];
  const rows = pastedData.split('\n');
  rows.forEach(function (rowCells: any, rowIndex: number) {
    const cells = rowCells.split('\t');
    const rowValues: (string | number)[] = [];
    values.push(rowValues);
    cells.forEach(function (cell: string, cellIndex: number) {
      if (cellIndex === cells.length - 1) {
        cell = cell.trim();
      }
      rowValues.push(cell);
    });
    pasteValuesColCount = Math.max(pasteValuesColCount, rowValues?.length ?? 0);
  });
  pasteValuesRowCount = values.length ?? 0;
  values = handlePasteValues(values, pasteValuesRowCount, pasteValuesColCount, maxRow - row + 1, maxCol - col + 1);
  table.changeCellValidationValues(col, row, values, true);
}