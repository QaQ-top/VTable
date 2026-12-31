import * as VTableEditors from '@visactor/vtable-editors';
import { Input } from 'antd';
import Styles from '../index.module.less';
import React from 'react';
import type { ListTable } from '../../ListTable';
import type { WholeRow } from '../../feature/types';
import { EditorSymbol } from '@/const';
import { Editor, EditorFormTemplate } from '../base';

export class TextAreaEditor<Row extends WholeRow> extends Editor<React.ComponentProps<typeof Input.TextArea>, Row, string> {
  static Name = EditorSymbol.TextArea;
  protected override multiline = true;

  private cellRect?: VTableEditors.RectProps;
  private textHeight = 0;
  constructor(tableInstance: ListTable<Row>, options?: TextAreaEditor<Row>['options']) {
    super(tableInstance, options);
  }

  private get visibleBounds() {
    const container = this.container;
    if (!container) return undefined;
    const bounds = container.getBoundingClientRect();
    const minTop = Math.max(this.tableInstance.getFrozenRowsHeight(), -bounds.top, 0);
    const maxBottom = Math.min(container.clientHeight - this.tableInstance.getBottomFrozenRowsHeight(), window.innerHeight - bounds.top);
    return { minTop, maxBottom };
  }

  // Native TextArea autoSize decides the content height. Only this editor may extend beyond its cell.
  override adjustPosition(rect: VTableEditors.RectProps) {
    this.cellRect = rect;
    super.adjustPosition(rect);
    if (!this.container || !this.textHeight) return;
    const style = this.element.style;
    const cellTop = parseFloat(style.top);
    const cellHeight = parseFloat(style.height);
    const { minTop, maxBottom } = this.visibleBounds!;
    const available = Math.max(cellHeight, maxBottom - minTop);
    const height = Math.min(Math.max(cellHeight, this.textHeight), available);
    style.height = height + 'px';
    // Keep the expanded editor visible by opening upward when there is insufficient space below.
    style.top = Math.max(minTop, Math.min(cellTop, maxBottom - height)) + 'px';
  }

  override onEnd() {
    super.onEnd();
    this.cellRect = undefined;
    this.textHeight = 0;
  }

  override get template() {
    const props = this.options?.props;
    const minRows = Math.max(3, props?.rows ?? 4);
    const bounds = this.visibleBounds;
    return <EditorFormTemplate component={Input.TextArea} maxTextAreaHeight={bounds && Math.max(1, bounds.maxBottom - bounds.minTop)} attribute={{
      ...this.getDefaultConfig,
      rows: props?.rows ?? minRows,
      className: [props?.className, Styles['auto-size-textarea']].filter(Boolean).join(' '),
      autoSize: props?.autoSize ?? { minRows, maxRows: Math.max(8, minRows) },
      style: { height: 'auto', minHeight: 0, resize: 'none', ...props?.style, transition: 'none', scrollbarGutter: 'stable' },
      onResize: size => {
        props?.onResize?.(size);
        if (!this.editing || !this.cellRect || this.textHeight === size.height) return;
        this.textHeight = size.height;
        this.adjustPosition(this.cellRect);
      },
      onChange: event => this.changeValue({ value: event.target.value, params: [event] })
    }} />;
  }
}
