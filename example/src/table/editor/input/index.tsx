import { Input, InputProps } from 'antd';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

export class InputEditor<Row extends WholeRow> extends Editor<InputProps, Row, string> {
  static Name = EditorSymbol.Input;
  constructor(tableInstance: ListTable<Row>, options?: InputEditor<Row>['options']) {
    super(tableInstance, options);
  }

  override get template() {
    return (
      <EditorFormTemplate
        component={Input}
        attribute={{
          ...this.getDefaultConfig,
          onChange: (...params) => {
            const [event] = params;
            const value = event.target.value;
            this.changeValue({ value, params });
          }
        }}
      />
    );
  }
}
