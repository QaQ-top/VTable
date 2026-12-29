import { ListTable as BasicsListTable } from '@visactor/vtable';
import {
  ListTableConstructorOptions,
  TableEventHandlersEventArgumentMap,
  TableEventHandlersReturnMap,
} from '@visactor/vtable/es/ts-types';
import { CustomEvent, CustomEventName, OnChainVTableProps } from './types';
import { VTableFeatureUtils } from './feature';
import type { CustomEditor } from './editor';
import { WholeRow } from './feature/types';
import type { ReactNode } from 'react';


type Options<Row extends WholeRow> = ListTableConstructorOptions &
  Pick<OnChainVTableProps<Row>, 'rowKey' | 'namespace' | 'extra' | 'cellStyles'>;

export class ListTable<Row extends WholeRow> extends BasicsListTable {
  readonly rowKey: string;
  readonly namespace: string;
  /** OnChainVTable 提供的 content setter；editor/tooltip 调它把 ReactNode 塞进 OnChainVTable 的 React 树触发 createPortal */
  setPortalContent?: (target: HTMLElement | null, content: ReactNode | null) => void;

  get correctOptions() {
    return this.options as Options<Row>;
  }

  override get records(): Row[] {
    return super.records;
  }

  get hasHeader() {
    return !!this.columns.length;
  }

  get hasNumberColumn() {
    return !!this.options.rowSeriesNumber;
  }

  constructor(container: HTMLElement, options: Options<Row>) {
    super(container, options);
    this.rowKey = typeof options.rowKey == 'function' ? options.rowKey() : options.rowKey;
    this.namespace = typeof options.namespace == 'function' ? options.namespace() : options.namespace!;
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
    const result = values.map(row => [...row]);
    for (let i = 0; i < result.length; i++) {
      for (let j = 0; j < result[i].length; j++) {
        const col = startCol + j;
        const row = startRow + i;
        if (!(await this.validateCandidate(col, row, result[i][j]))) {
          result[i][j] = this.getCellOriginValue(col, row);
        }
      }
    }
    return [startCol, startRow, result];
  }

  private async validateCandidate(col: number, row: number, value: string | number | null) {
    if (col < 0 || row < 0 || col >= this.colCount || row >= this.rowCount || !this.isHasEditorDefine(col, row)) {
      return false;
    }
    const editor = this.getEditor(col, row);
    if (editor?.customValidation) {
      return editor.customValidation({ col, row, value });
    }
    const result = await (editor?.validateValue?.(value, this.getCellOriginValue(col, row), { col, row }) ?? true);
    return result === true || (result as unknown) === 'validate-exit' || (result as unknown) === 'validate-not-exit';
  }

  async changeCellValidationValue(
    col: number,
    row: number,
    value: string | number | null,
    _workOnEditableCell = false,
  ): Promise<void> {
    const dataSource = this.dataSource;
    const source = dataSource.source;
    const record = this.getCellOriginRecord(col, row);
    const define = this.getBodyColumnDefine(col, row);
    const oldValue = this.getCellOriginValue(col, row);
    if (
      (await this.validateCandidate(col, row, value)) &&
      this.dataSource === dataSource &&
      this.dataSource.source === source &&
      this.getCellOriginRecord(col, row) === record &&
      this.getBodyColumnDefine(col, row) === define &&
      this.getCellOriginValue(col, row) === oldValue
    ) {
      await super.changeCellValue(col, row, value, true);
    }
  }

  async changeCellValidationValues(
    startCol: number,
    startRow: number,
    values: (string | number)[][],
    _workOnEditableCell = false,
  ): Promise<void> {
    const dataSource = this.dataSource;
    const source = dataSource.source;
    await super.changeCellValues(startCol, startRow, values, true, true, false, () => this.dataSource !== dataSource || this.dataSource.source !== source);
  }

  override getEditor<T extends React.FC>(col: number, row: number): CustomEditor<T, Row> {
    return super.getEditor(col, row) as any;
  }
}
