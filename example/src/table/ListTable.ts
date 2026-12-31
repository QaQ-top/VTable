import { ListTable as BasicsListTable } from '@visactor/vtable';
import {
  ListTableConstructorOptions,
  TableEventHandlersEventArgumentMap,
  TableEventHandlersReturnMap,
} from '@visactor/vtable/es/ts-types';
import { CustomEvent, CustomEventName, MosaicOptions, OnChainVTableProps, VTableColumn } from './types';
import { matchesMosaicValue, resolveMosaic } from './feature/mosaic';
import type { CustomEditor, SelectEditor } from './editor';
import { ImplicitVerifyTip } from './editor/implicit-verify-tip';
import { closeCustomTooltip } from './feature/tooltip';
import { getCopyImageSource, getGraphicCopyText } from '../component/render-utils';
import type { IGraphic, IGroup } from '@visactor/vtable/es/vrender';
import { decodeReactDom } from '@visactor/vtable/es/scenegraph/component/custom';
import { getCellLatestInfo } from '@visactor/vtable/es/scenegraph/utils/edit-style';
import { WholeRow } from './feature/types';
import type { ReactNode } from 'react';
import type { IEditor } from '@visactor/vtable-editors';
import { getEditStyleFieldEntry, resolveRecordField, setRecordFieldValue } from '@visactor/vtable/es/data/DataSource';
import { cloneDeep } from 'lodash';
import { generateSecureUUID } from 'onchain-utility';


type Options<Row extends WholeRow> = ListTableConstructorOptions &
  Pick<OnChainVTableProps<Row>, 'rowKey' | 'namespace' | 'extra' | 'cellStyles' | 'mosaic' | 'iconfont'>;

export class ListTable<Row extends WholeRow> extends BasicsListTable {
  readonly rowKey: string;
  readonly namespace: string;
  private mosaicEditorGuards?: WeakMap<IEditor, IEditor>;
  /** OnChainVTable 提供的 content setter；editor/tooltip 调它把 ReactNode 塞进 OnChainVTable 的 React 树触发 createPortal */
  setPortalContent?: (target: HTMLElement | null, content: ReactNode | null) => void;

  get correctOptions() {
    return this.options as Omit<Options<Row>, 'mosaic'> & { mosaic?: MosaicOptions };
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
    super(container, { ...options, mosaic: resolveMosaic(options.mosaic) } as Options<Row>);
    this.rowKey = typeof options.rowKey == 'function' ? options.rowKey() : options.rowKey;
    this.namespace = typeof options.namespace == 'function' ? options.namespace() : options.namespace!;
  }

  getInsertionRecords(param: number | Row[], row = this.columnHeaderLevelCount): Row[] {
    const assignKeys = (record: WholeRow) => {
      record[this.rowKey] = generateSecureUUID();
      if (this.dataSource.rowHierarchyType === 'tree' && Array.isArray(record.children)) {
        delete record.filteredChildren;
        record.children.forEach(assignKeys);
      }
    };
    const copy = (source: Row) => {
      const record = cloneDeep(source);
      assignKeys(record);
      return record;
    };
    if (Array.isArray(param)) return param.map(copy);
    const defaults = {} as Row;
    for (let col = this.leftRowSeriesNumberCount; col < this.colCount; col++) {
      const field = this.getBodyColumnDefine(col, row)?.field;
      if (typeof field !== 'number' && typeof field !== 'string' && !Array.isArray(field)) continue;
      const editor = this.resolveEditor(col, row) as CustomEditor<React.FC, Row> | undefined;
      const value = editor?.options?.attr?.defValue;
      setRecordFieldValue(defaults, field, value === '' ? null : value ?? null);
    }
    return Array.from({ length: param }, () => copy(defaults));
  }

  isMosaicValue(value: unknown): boolean {
    return matchesMosaicValue(value, this.correctOptions.mosaic?.value);
  }

  private isMosaicBodyCell(col: number, row: number) {
    return !!this.correctOptions.mosaic && col >= 0 && row >= 0 && col < this.colCount && row < this.rowCount &&
      this.getCellLocation(col, row) === 'body' && !this.isSeriesNumber(col, row);
  }

  private getMosaicMarker(col: number, row: number, value = super.getCellOriginValue(col, row)) {
    if (this.isMosaicValue(value)) return value;
    if (!this.options.editStyle) return undefined;
    const record = this.getCellOriginRecord(col, row);
    const field = resolveRecordField(record, this.getBodyColumnDefine(col, row)?.field, col, this);
    if (field == null) return undefined;
    const { latest, saved } = this.options.editStyle;
    return [
      this.getCellEditStyleOriginalValue(col, row),
      latest ? getEditStyleFieldEntry(record?.[latest], field)?.value : undefined,
      saved ? getEditStyleFieldEntry(record?.[saved], field)?.value : undefined
    ].find(candidate => this.isMosaicValue(candidate));
  }

  /** Whole-cell mode masks history as well; value mode retains the effective current value. */
  override getCellOriginValue(col: number, row: number) {
    const value = super.getCellOriginValue(col, row);
    if (!this.isMosaicBodyCell(col, row) || this.correctOptions.mosaic?.scope === 'value') return value;
    return this.getMosaicMarker(col, row, value) ?? value;
  }

  /** Rendering must still conceal any historical marker. */
  isMosaicCell(col: number, row: number) {
    return this.isMosaicBodyCell(col, row) && this.getMosaicMarker(col, row) !== undefined;
  }

  /** Interaction follows the effective current value in independently authorized value mode. */
  isMosaicProtectedCell(col: number, row: number) {
    return this.isMosaicBodyCell(col, row) && this.isMosaicValue(this.getCellOriginValue(col, row));
  }

  override getCellValue(col: number, row: number, skipCustomMerge?: boolean) {
    return this.isMosaicProtectedCell(col, row) ? this.getCellOriginValue(col, row) : super.getCellValue(col, row, skipCustomMerge);
  }

  override getCellType(col: number, row: number) {
    return this.isMosaicCell(col, row) ? 'text' as const : super.getCellType(col, row);
  }

  override isHasEditorDefine(col: number, row: number) {
    return !this.isMosaicProtectedCell(col, row) && super.isHasEditorDefine(col, row);
  }

  private getGraphicCopyValue(col: number, row: number, read: (graphic: IGraphic) => string | undefined): string | undefined {
    // Copy metadata belongs to the current authorized value, not historical or masked graphics.
    if (this.isMosaicProtectedCell(col, row) || this.getCellLocation(col, row) !== 'body') return undefined;
    const visit = (graphic?: IGraphic): string | undefined => {
      if (!graphic || graphic.attribute.visible === false) return undefined;
      const src = read(graphic);
      if (src && graphic.attribute.pickable !== false) return src;
      if (graphic.type === 'group' && (graphic as IGroup).attribute.childrenPickable !== false) {
        for (const child of (graphic as IGroup).getChildren()) {
          const result = visit(child as IGraphic);
          if (result) return result;
        }
      }
    };
    const cell = this.scenegraph.getCell(col, row);
    if (cell.role !== 'empty' && !cell.needUpdate) return visit(cell);
    // Virtualized cells may not have a mounted graphic. Use the same authorized custom layout
    // without mounting it (or starting animations), so copying beyond the viewport keeps metadata.
    const column = this.getBodyColumnDefine(col, row) as VTableColumn<Row> | undefined;
    const layout = this.getCustomLayout(col, row);
    if (!column?.render || typeof layout !== 'function') return undefined;
    const range = this.getCellRange(col, row);
    const width = this.getColsWidth(range.start.col, range.end.col);
    const height = this.getRowsHeight(range.start.row, range.end.row);
    const result = layout({
      col: range.start.col,
      row: range.start.row,
      originCol: col,
      originRow: row,
      dataValue: this.getCellOriginValue(col, row),
      value: this.getCellValue(col, row),
      rect: { left: 0, top: 0, right: width, bottom: height, width, height },
      table: this,
      editStyleInfo: getCellLatestInfo(this, col, row, range)
    });
    const graphic = result?.rootContainer ? decodeReactDom(result.rootContainer) as IGraphic : undefined;
    try {
      return visit(graphic);
    } finally {
      graphic?.release();
    }
  }

  getCopyImageSource(col: number, row: number): string | undefined {
    if (this.isMosaicProtectedCell(col, row) || this.getCellLocation(col, row) !== 'body') return undefined;
    const source = this.getGraphicCopyValue(col, row, getCopyImageSource);
    if (source) return source;
    if (this.getCellType(col, row) === 'image') {
      const value = this.getCellValue(col, row);
      return typeof value === 'string' ? value : undefined;
    }
  }

  override getCopyValue(
    getCellValueFunction?: (col: number, row: number) => string | number,
    replaceCellValue?: (col: number, row: number) => string | undefined
  ): string | null {
    return super.getCopyValue((col, row) => {
      if (this.isMosaicProtectedCell(col, row)) return '';
      if (getCellValueFunction) return getCellValueFunction(col, row);
      const graphicText = this.getGraphicCopyValue(col, row, getGraphicCopyText);
      if (graphicText !== undefined) return graphicText;
      const editor = this.getCellLocation(col, row) === 'body' ? this.resolveEditor(col, row) as CustomEditor<React.FC, Row> | undefined : undefined;
      return editor?.clipboardValue?.(this.getCellOriginValue(col, row)) ?? this.getCellValue(col, row);
    }, replaceCellValue && ((col, row) => this.isMosaicProtectedCell(col, row) ? undefined : replaceCellValue(col, row)));
  }

  override release() {
    closeCustomTooltip(this);
    ImplicitVerifyTip.clear(this);
    if (!this.isReleased) this.cancelEditCell();
    super.release();
  }

  override updateColumns(...args: Parameters<BasicsListTable['updateColumns']>) {
    closeCustomTooltip(this);
    this.editorManager?.cancelEdit();
    super.updateColumns(...args);
    ImplicitVerifyTip.refresh(this);
  }

  override updateOption(...args: Parameters<BasicsListTable['updateOption']>) {
    closeCustomTooltip(this);
    ImplicitVerifyTip.clear(this);
    this.editorManager?.cancelEdit();
    return super.updateOption(...args);
  }

  override setRecords(records: Row[], option?: Parameters<BasicsListTable['setRecords']>[1]) {
    closeCustomTooltip(this);
    ImplicitVerifyTip.clear(this);
    this.editorManager?.cancelEdit();
    super.setRecords(records, option);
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
        const candidate = await this.validateCandidate(col, row, result[i][j]);
        result[i][j] = candidate.valid ? candidate.value : this.getCellOriginValue(col, row);
      }
    }
    return [startCol, startRow, result];
  }

  private async validateCandidate(col: number, row: number, value: any) {
    if (this.isMosaicValue(value) || col < 0 || row < 0 || col >= this.colCount || row >= this.rowCount || !this.isHasEditorDefine(col, row)) {
      return { value, valid: false };
    }
    const editor = this.getEditor(col, row);
    const oldValue = this.getCellOriginValue(col, row);
    value = editor?.normalizeValue ? editor.normalizeValue(value, oldValue) : value;
    if (this.isMosaicValue(value)) return { value, valid: false };
    if (editor?.customValidation) {
      return { value, valid: await editor.customValidation({ col, row, value }) };
    }
    const result = await (editor?.validateValue?.(value, oldValue, { col, row }) ?? true);
    return { value, valid: result === true || (result as unknown) === 'validate-exit' || (result as unknown) === 'validate-not-exit' };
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
    const candidate = await this.validateCandidate(col, row, value);
    if (
      candidate.valid &&
      this.dataSource === dataSource &&
      this.dataSource.source === source &&
      this.getCellOriginRecord(col, row) === record &&
      this.getBodyColumnDefine(col, row) === define &&
      this.getCellOriginValue(col, row) === oldValue
    ) {
      await super.changeCellValue(col, row, candidate.value, true);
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

  getEditorDisplayOptions(col: number, row: number) {
    if (this.correctOptions.mosaic?.scope !== 'value' && this.isMosaicProtectedCell(col, row)) return undefined;
    const editor = this.resolveEditor(col, row) as SelectEditor<Row>;
    return editor?.options?.props?.options;
  }

  override getEditor<T extends React.FC>(col: number, row: number): CustomEditor<T, Row> {
    if (this.isMosaicProtectedCell(col, row)) return undefined;
    const editor = super.getEditor(col, row);
    if (!editor || !this.correctOptions.mosaic || (editor as CustomEditor<T, Row>).customValidation) {
      return editor as any;
    }

    // Native editors may omit validateValue. Guard their candidate values without modifying the shared editor.
    const guards = this.mosaicEditorGuards ??= new WeakMap();
    let guarded = guards.get(editor);
    if (!guarded) {
      const validate: NonNullable<IEditor['validateValue']> = (...args) => {
        const value = args.length ? args[0] : editor.getValue?.();
        const position = args[2];
        if (this.isMosaicValue(value) || (position && this.isMosaicProtectedCell(position.col, position.row))) return false;
        return editor.validateValue?.apply(editor, args) ?? true;
      };
      guarded = new Proxy(editor, {
        get(target, key) {
          if (key === 'validateValue') return validate;
          const value = Reflect.get(target, key, target);
          return typeof value === 'function' ? value.bind(target) : value;
        }
      });
      guards.set(editor, guarded);
    }
    return guarded as any;
  }
}
