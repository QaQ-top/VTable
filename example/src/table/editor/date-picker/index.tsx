import { DatePicker, DatePickerProps } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { dateFormat, parseDate, normalizeDatePaste } from '../value-codec';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

export class DatePickerEditor<Row extends WholeRow> extends Editor<DatePickerProps, Row, string> {
  static Name = EditorSymbol.DatePicker;
  constructor(tableInstance: ListTable<Row>, options?: DatePickerEditor<Row>['options']) { super(tableInstance, options); }
  private get format() { return dateFormat(this.options?.props); }
  protected override candidateIsValid(value: any) { return value == null || value === '' || !!parseDate(value, this.format); }
  override normalizeValue(value: any) {
    const picker = this.options?.props?.picker;
    return !picker || picker === 'date' ? normalizeDatePaste(value, this.format) : value;
  }
  override get template() {
    return <EditorFormTemplate component={DatePicker} attribute={{
      ...this.getDefaultConfig,
      defaultValue: parseDate(this.value, this.format) ?? (this.value ? dayjs(this.value) : null),
      getPopupContainer: this.getPopupContainer,
      onOpenChange: this.onPopupOpenChange,
      onChange: (date: Dayjs | null, dateString: string) => this.changeValue({ value: dateString || '', params: [date, dateString] })
    }} />;
  }
}
