import { Cascader, CascaderProps } from 'antd';
import { decodeList, encodeList, matchOption } from '../value-codec';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

export class CascaderEditor<Row extends WholeRow> extends Editor<CascaderProps, Row, any> {
  static Name = EditorSymbol.Cascader;
  constructor(tableInstance: ListTable<Row>, options?: CascaderEditor<Row>['options']) { super(tableInstance, options); }
  private get format() { return this.options?.valueFormat ?? 'array'; }
  private get fieldNames() {
    const { value = 'value', label = 'label', children = 'children' } = this.options?.props?.fieldNames ?? {};
    return { value, label, children };
  }
  private path(values: unknown[], allowLabel = false) {
    let options: readonly any[] = this.options?.props?.options ?? [];
    const ids: unknown[] = [], labels: string[] = [];
    const fields = this.fieldNames;
    for (const v of values) {
      const match = matchOption(v, options.map(o => ({value:o[fields.value], label:o[fields.label],disabled:o.disabled})), allowLabel);
      if (!match || match.disabled) return undefined;
      const option = options.find(o => o[fields.value] === match.value);
      ids.push(match.value);
      labels.push(String(match.label ?? match.value));
      options = option?.[fields.children] ?? [];
    }
    if (options.length && !this.options?.props?.changeOnSelect) return undefined;
    return { ids, labels };
  }
  protected override candidateIsValid(value: any) {
    if (value == null || value === '') return true;
    const values = decodeList(value, this.format);
    return !!values && !(this.options?.required && !values.length) &&
      (this.format === 'array' ? Array.isArray(value) : typeof value === 'string') &&
      (values.length === 0 || !!this.path(values)) &&
      values.every(v => !this.tableInstance.isMosaicValue(v));
  }
  override normalizeValue(value: any) {
    const values = decodeList(value, this.format);
    if (!values || this.tableInstance.isMosaicValue(values)) return value;
    return encodeList(this.path(values, true)?.ids ?? values, this.format);
  }
  override formatValue(value: any) {
    const values = decodeList(value, this.format);
    return values ? this.path(values)?.labels.join(' / ') ?? values.join(' / ') : String(value ?? '');
  }
  override clipboardValue(value: any) { return Array.isArray(value) ? JSON.stringify(value) : String(value ?? ''); }
  override get template() {
    return <EditorFormTemplate component={Cascader as React.FC<CascaderProps>} attribute={{
      ...this.getDefaultConfig,
      defaultValue: (decodeList(this.value, this.format) ?? []) as (string | number)[],
      getPopupContainer: this.getPopupContainer,
      onOpenChange: this.onPopupOpenChange,
      onChange: (value, ...rest) => this.changeValue({ value: encodeList(value ?? [], this.format), params: [value, ...rest] })
    }} />;
  }
}
