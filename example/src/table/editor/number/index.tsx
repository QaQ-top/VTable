import { InputNumber, InputNumberProps } from 'antd';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

export class NumberEditor<Row extends WholeRow> extends Editor<InputNumberProps<number>, Row, number> {
  static Name = EditorSymbol.Number;
  constructor(tableInstance: ListTable<Row>, options?: NumberEditor<Row>['options']) {
    super(tableInstance, {
      ...options,
      rules: [...(options?.rules ?? []), {
        validator: (_, value) => {
          if (value == null || value === '') return true;
          const n = typeof value === 'number' ? value : options?.props?.stringMode && typeof value === 'string' && value.trim() ? Number(value) : NaN;
          return Number.isFinite(n) &&
            (options?.props?.min == null || n >= Number(options.props.min)) &&
            (options?.props?.max == null || n <= Number(options.props.max))
              ? true : new Error('请输入有效范围内的数值');
        }
      }]
    });
  }
  override normalizeValue(value: any) {
    if (value === '') return null;
    if (typeof value === 'string' && /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(value.trim())) return this.options?.props?.stringMode ? value.trim() : Number(value);
    return value;
  }
  override get template() {
    return <EditorFormTemplate component={InputNumber<number>} attribute={{
      ...this.getDefaultConfig,
      onChange: value => this.changeValue({ value, params: [value] })
    }} />;
  }
}
