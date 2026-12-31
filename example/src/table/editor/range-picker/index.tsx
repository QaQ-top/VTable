import { DatePicker } from 'antd';
import { dateFormat, parseDate, decodeList, encodeList, normalizeDatePaste, INVALID_PASTE } from '../value-codec';
import Styles from '../index.module.less';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

type RangeProps = React.ComponentProps<typeof DatePicker.RangePicker>;
export class RangePickerEditor<Row extends WholeRow> extends Editor<RangeProps, Row, any> {
  static Name = EditorSymbol.RangePicker;
  protected override commitOnPopupClose = false;
  constructor(tableInstance: ListTable<Row>, options?: RangePickerEditor<Row>['options']) { super(tableInstance, options); }
  private get format() { return this.options?.valueFormat ?? 'array'; }
  private get dates() { return dateFormat(this.options?.props); }
  protected override candidateIsValid(value: any) {
    if (value == null || value === '') return true;
    const list = decodeList(value, this.format);
    if (!list || (this.format === 'array' ? !Array.isArray(value) : typeof value !== 'string')) return false;
    if (!list.length) return !this.options?.required;
    const start = parseDate(list[0], this.dates), end = parseDate(list[1], this.dates);
    return list.length === 2 && !!start && !!end && !end.isBefore(start);
  }
  override normalizeValue(value: any) {
    if (this.tableInstance.isMosaicValue(value)) return value;
    const list = decodeList(value, 'array') ?? (typeof value === 'string' ? value.split(value.includes('~') ? '~' : ',').map(item => item.trim()) : undefined);
    if (!list || this.tableInstance.isMosaicValue(list) || (list.length && list.length !== 2)) return INVALID_PASTE;
    return encodeList(list.map(item => normalizeDatePaste(item, this.dates)), this.format);
  }
  override formatValue(value: any) { return (decodeList(value, this.format) ?? []).join(' ~ '); }
  override get template() {
    const values = decodeList(this.value, this.format) ?? [];
    return <EditorFormTemplate component={DatePicker.RangePicker} attribute={{
      ...this.getDefaultConfig,
      className: [this.options?.props?.className, Styles['range-picker']].filter(Boolean).join(' '),
      defaultValue: values.length === 2 ? [parseDate(values[0], this.dates), parseDate(values[1], this.dates)] : null,
      getPopupContainer: this.getPopupContainer,
      onOpenChange: this.onPopupOpenChange,
      onChange: (dates, dateStrings) => this.changeValue({
        value: encodeList(dates ? dateStrings : [], this.format), params: [dates, dateStrings]
      })
    }} />;
  }
}
