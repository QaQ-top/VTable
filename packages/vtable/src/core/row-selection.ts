import type { IRowSeriesNumber, ListTableConstructorOptions, RowSelectionOptions } from '../ts-types';
import type { BaseTableAPI } from '../ts-types/base-table';

export const ROW_SELECTION_FIELD = '_vtable_rowSeries_number';

export function getRowSelectionOptions(table: BaseTableAPI): RowSelectionOptions | undefined {
  const options = table.options as ListTableConstructorOptions;
  const config = options.transpose ? undefined : options.rowSelection;
  return config ? (typeof config === 'object' ? config : {}) : undefined;
}

export function getRowSelectionColor(table: BaseTableAPI): string {
  return getRowSelectionOptions(table)?.color ?? table.theme.selectionStyle?.cellBorderColor ?? '#0563b2';
}

export function getRowSelectionBackgroundColor(table: BaseTableAPI): string {
  return getRowSelectionOptions(table)?.selectedRowBgColor ?? table.theme.selectionStyle?.cellBgColor ?? 'rgba(0, 0, 255, 0.1)';
}

export function isRowSelectionField(table: BaseTableAPI, field: unknown): boolean {
  return field === ROW_SELECTION_FIELD && !!getRowSelectionOptions(table);
}

export function getRowSelectionProps(table: BaseTableAPI, record: any) {
  const config = getRowSelectionOptions(table);
  const value = record?.[ROW_SELECTION_FIELD];
  const initial = typeof value === 'boolean' ? { checked: value } : value ?? {};
  const props = record ? config?.getCheckboxProps?.(record) ?? {} : {};
  return {
    checked: props.checked ?? initial.checked ?? false,
    disabled: !record || !!(props.disabled ?? initial.disable)
  };
}

/** Reuse the native row-series column instead of inserting a data column. */
export function resolveRowSelection(
  option: ListTableConstructorOptions['rowSelection'],
  rowSeriesNumber?: IRowSeriesNumber
): IRowSeriesNumber | undefined {
  if (!option) {
    return rowSeriesNumber;
  }
  const config = typeof option === 'object' ? option : {};
  const style = {
    padding: 0,
    textAlign: 'center' as const,
    textBaseline: 'middle' as const
  };
  return {
    width: typeof config.width === 'number' && Number.isFinite(config.width) && config.width > 0 ? Math.max(12, config.width) : 16,
    field: ROW_SELECTION_FIELD,
    title: '',
    cellType: 'checkbox',
    headerType: config.showSelectAll === false ? 'text' : 'checkbox',
    style,
    headerStyle: config.showSelectAll === false ? { ...style, bgColor: config.backgroundColor ?? '#d0d0d0' } : style,
    disableColumnResize: true,
    dragOrder: config.dragOrder ?? false,
    format: (col, row, table) => {
      const props = getRowSelectionProps(table, table.getCellRawRecord(col, row));
      return { text: '', checked: props.checked, disable: props.disabled };
    }
  };
}
