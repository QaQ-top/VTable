import { TreeSelect, TreeSelectProps } from 'antd';
import { decodeList, encodeList, flattenOptions, formatOption, matchOption } from '../value-codec';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

export class TreeSelectEditor<Row extends WholeRow> extends Editor<TreeSelectProps<any>, Row, any> {
  static Name = EditorSymbol.TreeSelect;
  constructor(tableInstance: ListTable<Row>, options?: TreeSelectEditor<Row>['options']) { super(tableInstance, options); }
  private get multiple() { return !!(this.options?.props?.multiple || this.options?.props?.treeCheckable); }
  private get format() { return this.options?.valueFormat ?? 'array'; }
  private get choices() {
    const props = this.options?.props;
    return flattenOptions(props?.treeData ?? [], props?.fieldNames?.value, props?.fieldNames?.label ?? 'title', props?.fieldNames?.children);
  }
  private decode(value: any) { return decodeList(value, this.format)?.map(v => matchOption(v, this.choices)?.value ?? v); }
  protected override candidateIsValid(value: any) {
    if (value == null || value === '') return true;
    const values = this.multiple ? this.decode(value) : [value];
    if (!values || (this.multiple && typeof value !== (this.format === 'array' ? 'object' : 'string'))) return false;
    if (this.multiple && this.options?.required && !values.length) return false;
    return values.every(v => !this.tableInstance.isMosaicValue(v) && this.choices.some(o => o.value === v && !o.disabled));
  }
  override normalizeValue(value: any) {
    if (this.tableInstance.isMosaicValue(value)) return value;
    if (this.multiple) {
      const values = this.decode(value);
      return values && !this.tableInstance.isMosaicValue(values) ? encodeList(values.map(v => matchOption(v, this.choices, true)?.value ?? v), this.format) : value;
    }
    return matchOption(value, this.choices, true)?.value ?? value;
  }
  override formatValue(value: any) {
    return this.multiple ? (this.decode(value) ?? []).map(v => formatOption(v, this.choices)).join(', ') : formatOption(value, this.choices);
  }
  override clipboardValue(value: any) {
    return this.multiple ? (Array.isArray(value) ? JSON.stringify(value) : String(value ?? '')) : undefined;
  }
  override get template() {
    return <EditorFormTemplate component={TreeSelect<any>} cellHeight={this.element.clientHeight} attribute={{
      ...this.getDefaultConfig,
      defaultValue: this.multiple ? this.decode(this.value) ?? [] : this.value,
      getPopupContainer: this.getPopupContainer,
      onOpenChange: this.onPopupOpenChange,
      onChange: (value, ...rest) => {
        const next = this.multiple ? encodeList(value ?? [], this.format) : value ?? null;
        this.changeValue({ value: next, params: [value, rest[0], rest[1]] });
      }
    }} />;
  }
}
