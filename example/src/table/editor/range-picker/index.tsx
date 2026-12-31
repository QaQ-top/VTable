import { DatePicker } from 'antd';
import { dateFormat, parseDate, decodeList, encodeList } from '../value-codec';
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
    const list = decodeList(value, this.format);
    return list ? encodeList(list, this.format) : value;
  }
  override formatValue(value: any) { return (decodeList(value, this.format) ?? []).join(' ~ '); }
  override clipboardValue(value: any) { return Array.isArray(value) ? JSON.stringify(value) : String(value ?? ''); }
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
