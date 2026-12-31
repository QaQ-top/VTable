import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { Editor, EditorFormTemplate } from '../base';

export class CustomEditor<T extends React.FC, Row extends WholeRow> extends Editor<
  Omit<Parameters<T>[0], 'ref' | 'children'>,
  Row
> {
  protected override suppressSelectionBorder = false;
  protected override manageEditorKeys = false;

  component: T;
  constructor({
    tableInstance,
    options,
    component
  }: {
    tableInstance: ListTable<Row>;
    component: T;
    options: CustomEditor<T, Row>['options'] & { onDisabled?: () => boolean | Promise<boolean> };
  }) {
    super(tableInstance, options);
    this.component = component;
  }

  protected override changeValue(value: any): void {
    this.validate(value);
    this.setValue(value);
  }

  override get template() {
    return (
      <EditorFormTemplate
        component={this.component} ownBorder={false}
        attribute={
          {
            ...this.options?.props,
            onChange: (...params: any) => {
              this.options?.props?.onChange?.call(this, ...params);
            }
          } as any
        }
      />
    );
  }
}
