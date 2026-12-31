import { Cascader, CascaderProps } from 'antd';
import { decodeList, encodeList, matchOption, pastedOptionMatches, parseOptionText, INVALID_PASTE } from '../value-codec';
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
    if (this.tableInstance.isMosaicValue(value)) return value;
    const fields = this.fieldNames;
    const level = (path: unknown[]) => {
      let options: readonly any[] = this.options?.props?.options ?? [];
      for (const id of path) options = options.find(option => option[fields.value] === id)?.[fields.children] ?? [];
      return options;
    };
    const resolve = (segment: string, path: unknown[]) => this.tableInstance.isMosaicValue(segment) ? [] :
      pastedOptionMatches(segment, level(path).map(o => ({value:o[fields.value], label:o[fields.label], disabled:o.disabled}))).map(o => o.value);
    const complete = (path: unknown[]) => !level(path).length || !!this.options?.props?.changeOnSelect;
    // A slash path must not fall back to a different parse when it is ambiguous.
    const parseText = (text: string) => parseOptionText(text, text.includes('/') ? '/' : ',', resolve, complete);
    const explicit = decodeList(value, 'array');
    if (explicit) {
      if (this.tableInstance.isMosaicValue(explicit)) return value;
      if (!explicit.length) return encodeList([], this.format);
      const path = this.path(explicit, true);
      if (!path) return INVALID_PASTE;
      if (typeof value === 'string') {
        const display = parseText(value);
        if (display === INVALID_PASTE || (display && JSON.stringify(display) !== JSON.stringify(path.ids))) return INVALID_PASTE;
      }
      return encodeList(path.ids, this.format);
    }
    if (typeof value !== 'string') return INVALID_PASTE;
    const values = parseText(value);
    return Array.isArray(values) ? encodeList(values, this.format) : INVALID_PASTE;
  }
  override formatValue(value: any) {
    const values = decodeList(value, this.format);
    return values ? this.path(values)?.labels.join(' / ') ?? values.join(' / ') : String(value ?? '');
  }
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
