import { Input, InputProps, InputNumber, InputNumberProps, Select, SelectProps, Flex, Divider, theme } from 'antd';
import { decodeList, encodeList, flattenOptions, formatOption, matchOption, pastedOption, pastedOptionMatches, INVALID_PASTE } from '../value-codec';
import React, { useEffect, useRef, useState } from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, getEditorStyle } from '../base';

interface CompositeProps {
  value?: any;
  mode?: 'text' | 'number';
  inputProps?: InputProps | InputNumberProps;
  selectProps?: SelectProps<any>;
  disabled?: boolean;
  onChange?: (value: [string | number | null, string | number | null]) => void;
  onFocus?: (...args: any[]) => void;
  onBlur?: (...args: any[]) => void;
}
export class CompositeEditor<Row extends WholeRow> extends Editor<CompositeProps, Row, any> {
  static Name = EditorSymbol.Composite;
  protected override commitOnPopupClose = false;
  constructor(tableInstance: ListTable<Row>, options?: CompositeEditor<Row>['options']) { super(tableInstance, options); }
  private get format() { return this.options?.valueFormat ?? 'array'; }
  private get separator() { return this.options?.separator ?? ','; }
  private get choices() {
    const props = this.options?.props?.selectProps;
    return flattenOptions(props?.options ?? [], props?.fieldNames?.value, props?.fieldNames?.label, props?.fieldNames?.options);
  }
  private decode(value: any) {
    const list = decodeList(value, this.format, this.separator);
    if (!list) return undefined;
    let [first, second] = list;
    if (first === '' || first === undefined) first = null;
    if (second === '' || second === undefined) second = null;
    if (this.options?.props?.mode === 'number' && typeof first === 'string' && first.trim() && Number.isFinite(Number(first))) first = Number(first);
    if (second != null) second = matchOption(second, this.choices)?.value ?? second;
    return [first, second] as [any, any];
  }
  private encode(value: unknown[]) { return encodeList(value, this.format, this.separator); }
  protected override candidateIsValid(value: any) {
    if (value == null || value === '') return true;
    const original = decodeList(value, this.format, this.separator);
    if (!original || (original.length && original.length !== 2) || (this.format === 'array' ? !Array.isArray(value) : typeof value !== 'string')) return false;
    const pair = this.decode(value);
    if (!pair) return false;
    const [first, second] = pair;
    if (this.options?.required && (first == null || second == null)) return false;
    if (pair.some(v => this.tableInstance.isMosaicValue(v))) return false;
    if (first != null) {
      const numberMode = this.options?.props?.mode === 'number';
      if (numberMode) {
        const props = this.options?.props?.inputProps as InputNumberProps | undefined;
        if (typeof first !== 'number' || !Number.isFinite(first) || (props?.min != null && first < Number(props.min)) ||
            (props?.max != null && first > Number(props.max))) return false;
      } else {
        const maxLength = (this.options?.props?.inputProps as InputProps | undefined)?.maxLength;
        if (typeof first !== 'string' || (maxLength != null && first.length > maxLength)) return false;
      }
    }
    return second == null || this.choices.some(o => o.value === second && !o.disabled);
  }
  override normalizeValue(value: any) {
    if (this.tableInstance.isMosaicValue(value)) return value;
    const explicit = decodeList(value, 'array') ??
      (this.format === 'comma' && typeof value === 'string' && value.includes(this.separator) ? value.split(this.separator) : undefined);
    if (explicit) {
      if (this.tableInstance.isMosaicValue(explicit) || (explicit.length && explicit.length !== 2)) return INVALID_PASTE;
      const [first, unit] = explicit;
      const second = unit == null || unit === '' ? null : pastedOption(unit, this.choices, true);
      if (second === INVALID_PASTE) return INVALID_PASTE;
      const decoded = this.decode(this.encode([first, second]));
      return decoded ? this.encode(decoded) : INVALID_PASTE;
    }
    if (typeof value !== 'string') return INVALID_PASTE;
    const candidates: unknown[][] = [];
    for (const match of value.matchAll(/\s+/g)) {
      const first = value.slice(0, match.index);
      const unit = value.slice(match.index! + match[0].length);
      if (!first || !unit || this.tableInstance.isMosaicValue(first) || this.tableInstance.isMosaicValue(unit)) continue;
      for (const option of pastedOptionMatches(unit, this.choices)) {
        const pair = this.decode(this.encode([first, option.value]));
        if (pair) candidates.push(pair);
      }
    }
    return candidates.length === 1 ? this.encode(candidates[0]) : INVALID_PASTE;
  }
  override formatValue(value: any) {
    const pair = this.decode(value);
    return pair ? [pair[0] ?? '', formatOption(pair[1], this.choices)].filter(v => v !== '').join(' ') : String(value ?? '');
  }
  override get template() {
    const editor = this;
    const props = this.options?.props;
    const Composite: React.FC = () => {
      const [pair, setPair] = useState<[any, any]>(editor.decode(editor.value) ?? [null, null]);
      const { token } = theme.useToken();
      const write = (index: number, value: any) => {
        const next: [any, any] = [...pair];
        next[index] = value;
        setPair(next);
        editor.changeValue({ value: editor.encode(next), params: [next] });
      };
      const inputRef = useRef<any>(null);
      useEffect(() => { inputRef.current?.focus?.(); }, []);
      const common = { ref: inputRef, variant: 'borderless' as const, style: getEditorStyle({ ...props?.inputProps?.style, width: 0, height: '100%', flex: 3, minWidth: 0, outline: 'none' }), disabled: props?.disabled || props?.inputProps?.disabled };
      return <Flex orientation="horizontal" align="stretch" gap={0} style={{ width: '100%', height: '100%', boxSizing: 'border-box', background: token.colorBgContainer, border: token.lineWidth + 'px solid ' + token.colorPrimary, borderRadius: 0 }}>
        {props?.mode === 'number' ? <InputNumber {...props.inputProps as InputNumberProps} {...common} variant="outlined" style={{ ...common.style, border: 0 }} value={pair[0]} onChange={value => write(0,value)} />
          : <Input {...props?.inputProps as InputProps} {...common} value={pair[0] ?? ''} onChange={event => write(0,event.target.value || null)} />}
        <Divider type="vertical" style={{ height: '100%', margin: 0, top: 0, flex: 'none', borderInlineStartColor: token.colorPrimary }} />
        <Select {...props?.selectProps} variant="borderless" disabled={props?.disabled || props?.selectProps?.disabled} style={getEditorStyle({ ...props?.selectProps?.style, paddingBlock: 0, alignItems: 'center', overflow: 'hidden', width: 0, height: '100%', flex: 2, minWidth: 0, outline: 'none' })} value={pair[1]}
          getPopupContainer={editor.getPopupContainer} onOpenChange={editor.onPopupOpenChange} onChange={value => write(1,value ?? null)} />
      </Flex>;
    };
    return <Composite />;
  }
}
