import { Select, SelectProps } from 'antd';
import { decodeList, encodeList, flattenOptions, formatOption, matchOption, pastedOption, pastedOptionList, INVALID_PASTE } from '../value-codec';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

/** Options are supplied per column/cell. Multi-value storage is explicit, never inferred from display labels. */
export class SelectEditor<Row extends WholeRow> extends Editor<SelectProps<any>, Row, any> {
  static Name = EditorSymbol.Select;
  constructor(tableInstance: ListTable<Row>, options?: SelectEditor<Row>['options']) {
    super(tableInstance, options);
  }
  protected get multiple() { return !!this.options?.props?.mode; }
  protected get choiceOptions() {
    const props = this.options?.props;
    return flattenOptions(props?.options ?? [], props?.fieldNames?.value, props?.fieldNames?.label, props?.fieldNames?.options);
  }
  protected get format() { return this.options?.valueFormat ?? 'array'; }
  protected decode(value: unknown) {
    const values = decodeList(value, this.format);
    return values?.map(v => matchOption(v, this.choiceOptions)?.value ?? v);
  }
  protected encode(values: unknown[]) {
    return encodeList(values, this.format);
  }
  protected override candidateIsValid(value: any): boolean {
    if (value == null || value === '') return true;
    const values = this.multiple ? this.decode(value) : [value];
    if (!values || (this.multiple && typeof value !== (this.format === 'array' ? 'object' : 'string'))) return false;
    if (this.multiple && this.options?.required && values.length === 0) return false;
    const choices = this.choiceOptions;
    return values.every(v => !this.tableInstance.isMosaicValue(v) &&
      (this.options?.props?.mode === 'tags' ? typeof v === 'string' || typeof v === 'number' :
        choices.some(option => option.value === v && !option.disabled)));
  }
  override normalizeValue(value: any) {
    if (this.tableInstance.isMosaicValue(value)) return value;
    const protectedValue = (item: unknown) => this.tableInstance.isMosaicValue(item);
    const tags = this.options?.props?.mode === 'tags';
    if (this.multiple) {
      const values = pastedOptionList(value, this.choiceOptions, protectedValue, tags);
      return values ? this.encode(values) : INVALID_PASTE;
    }
    if (value === '' || value == null) return value;
    return pastedOption(value, this.choiceOptions, typeof value === 'number', tags);
  }
  override formatValue(value: any) {
    if (this.multiple) return (this.decode(value) ?? []).map(v => formatOption(v, this.choiceOptions)).join(', ');
    return formatOption(value, this.choiceOptions);
  }
  protected get componentProps() {
    return {
      ...this.getDefaultConfig,
      defaultValue: this.multiple ? (this.decode(this.value) ?? []) : this.value,
      getPopupContainer: this.getPopupContainer,
      onOpenChange: this.onPopupOpenChange,
      onChange: (value: any, ...rest: any[]) => {
        const raw = this.multiple ? this.encode(value ?? []) : value ?? null;
        this.changeValue({ value: raw, params: [value, rest[0]] });
      }
    };
  }
  override get template() { return <EditorFormTemplate component={Select<any>} cellHeight={this.element.clientHeight} attribute={this.componentProps} />; }
}
