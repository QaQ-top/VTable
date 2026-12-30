import * as VTable from '@visactor/vtable';
import { editors } from '@visactor/vtable/es/edit/editors';
import * as VTableEditors from '@visactor/vtable-editors';
import { InputNumber, Input, Tooltip, InputProps, InputNumberProps, SelectProps, Select, DatePicker, DatePickerProps, theme } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import Validator, { Rule, RuleItem } from 'async-validator';
import Styles from './index.module.less';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { ListTable } from '../ListTable';
import { EditorSymbol } from '@/const';
import { BasicsAttribute } from '@/utils/attribute';
import { closeCustomTooltip } from '../feature/tooltip';
import type { CellAddress } from '@visactor/vtable/es/ts-types';
import { VTableFeatureUtils } from '../feature';
import { WholeRow } from '../feature/types';

const EditorFormTemplate = <T extends React.FC>({
  component: Component,
  attribute
}: Parameters<React.FC<{ component: T; attribute: Omit<Parameters<T>[0], 'ref'> }>>[0]) => {
  const ref = useRef<{ focus?: () => void }>(null);
  const props = attribute as any;
  useEffect(() => {
    ref.current?.focus?.();
    closeCustomTooltip();
  }, []);
  // 编辑器铺满直角单元格，其余样式继承 ConfigProvider。
  const style = { width: '100%', height: '100%', ...props.style, borderRadius: 0 };
  // antd theme/locale 由 OnChainVTable 的 createPortal 自动从上层 ConfigProvider 拿，
  // 这里不再手动包 <ConfigProvider>
  return <Component {...props} style={style} ref={ref} />;
};

const VerifyTip: React.FC<{ verify: Editor<any, any>['verify']; children?: ReactNode }> = ({ verify, children }) => {
  type Verify = typeof verify;
  const { token } = theme.useToken();
  const [tip, setTip] = useState<{ type: Parameters<Verify['setTip']>[0]; text: string }>();
  const colors = { error: token.colorError, warning: token.colorWarning, info: token.colorInfo };
  useEffect(() => {
    Object.assign<Verify, Pick<Verify, 'setTip' | 'close'>>(verify, {
      setTip: (type, text) => setTip({ type, text }),
      close: () => setTip(undefined)
    });
  }, [verify]);
  return (
    <Tooltip
      title={tip?.text}
      open={Boolean(tip?.text)}
      color={token.colorBgElevated}
      placement="bottomLeft"
      align={{ offset: [0, 8] }}
      getPopupContainer={node => node.parentElement!}
      styles={{
        container: {
          color: tip && colors[tip.type]
        }
      }}
    >
      <div style={{ width: '100%', height: '100%' }}>{children}</div>
    </Tooltip>
  );
};

type RewriteOnChange<E extends Editor<any, any>, P extends Record<string, any>> = Omit<P, 'onChange'> & {
  onChange?: (this: E, ...params: Parameters<P['onChange']>) => ReturnType<P['onChange']>;
};

interface EditorOptions<E extends Editor<any, any>, P extends Record<string, any>> {
  attr?: Partial<BasicsAttribute>;
  rules?: RuleItem[];
  required?: boolean;
  props?: RewriteOnChange<E, P>;
  onDisabled?: (param: { editor: E } & CellAddress) => boolean | Promise<boolean>;
}

class Editor<P extends Record<string, any>, Row extends WholeRow, T = P['value']> implements VTableEditors.IEditor<T> {
  private type: string;
  dataValue: any;
  value: any;
  protected editing = false;
  protected focusing = false;
  readonly element: HTMLDivElement = document.createElement('div');
  readonly sign = 'custom-editor';
  readonly baseStyle = `
  box-sizing: border-box;
  position: absolute;
  `;
  container?: HTMLElement;
  context?: VTableEditors.EditContext<T>;

  scrollEventId?: number;
  tableInstance: ListTable<Row>;

  options?: EditorOptions<typeof this, P>;

  root: {
    render: (children?: React.ReactNode) => void;
    unmount: () => void;
  };

  verify: {
    setTip: (type: 'error' | 'warning' | 'info', value: string) => void;
    close: () => void;
    validator: Validator;
  };

  constructor(tableInstance: ListTable<Row>, options?: EditorOptions<Editor<any, any>, P>) {
    this.tableInstance = tableInstance;
    this.options = options;
    this.type = new.target.name;
    this.element.setAttribute(this.sign, `${this.type}/${this.tableInstance.namespace}`);
    this.element.style.cssText = this.baseStyle;
    this.element.classList.add(Styles.editor);
    const rules = [...(options?.rules ?? [])];
    if (options?.required) {
      rules.push({ required: true, message: '单元格不能为空' });
    }
    this.verify = {
      setTip() {},
      close() {},
      validator: new Validator({
        [this.type]: rules
      })
    };
    // 把 React 内容挂到 OnChainVTable 树里（createPortal 到 this.element），
    // antd ConfigProvider 上下文自动从 OnChainVTable 流下
    this.root = {
      render: (children?: React.ReactNode) => {
        this.tableInstance.setPortalContent?.(this.element, children ?? null);
      },
      unmount: () => {
        this.tableInstance.setPortalContent?.(this.element, null);
      }
    };
  }

  get attributeSelector() {
    return `[${this.sign}="${this.type}/${this.tableInstance.namespace}"]`;
  }

  get template() {
    return <></>;
  }

  get getDefaultConfig() {
    return {
      defaultValue: this.value,
      ...this.options?.props,
      onFocus: <V extends any[]>(...params: V) => {
        this.focusing = true;
        this.options?.props?.onFocus?.(...params);
      },
      onBlur: <V extends any[]>(...params: V) => {
        this.focusing = false;
        // 取消编辑时移除控件也会触发失焦，避免对已结束的编辑再次提交。
        if (this.editing) this.context?.endEdit();
        this.options?.props?.onBlur?.(...params);
      }
    };
  }

  async onStart(context: VTableEditors.EditContext<T>) {
    const { container, referencePosition, row, col } = context;
    this.context = context;
    this.value = context.value;
    this.dataValue = context.value;
    this.container = container;

    const disabled = await this.isDisabled({ row, col });
    if (this.context !== context || this.tableInstance.isReleased) return;
    if (disabled) {
      this.tableInstance.cancelEditCell();
      return;
    }

    this.editing = true;
    if (referencePosition?.rect) {
      this.adjustPosition(referencePosition.rect);
      this.scrollAdjustPosition(context);
    }
    container.appendChild(this.element);
    const template = this.template;
    const Component: React.FC = () => <VerifyTip verify={this.verify}>{template}</VerifyTip>;
    this.root.render(<Component />);
  }

  isEditorElement(target: HTMLElement) {
    if (target.closest(this.attributeSelector) == this.element) {
      return true;
    }
    return false;
  }

  onEnd() {
    this.context = undefined;
    this.focusing = false;
    this.validationId++;
    if (this.editing) {
      this.editing = false;
      Object.assign(this.verify, {
        setTip() {},
        close() {}
      });
      this.root.unmount();
      this.tableInstance.off(this.scrollEventId!);
      this.element.remove();
    }
  }

  private validationId = 0;

  protected validate(value: T, showTip = true) {
    const validationId = showTip ? ++this.validationId : 0;
    const result = this.verify.validator.validate({
      [this.type]: value
    });
    return result
      .then(() => {
        if (showTip && validationId === this.validationId) this.verify.close();
        return true;
      })
      .catch(({ errors = [] }: { errors: { message: string; field: string; fieldValue: T }[] }) => {
        const message = errors[0]?.message;
        if (showTip && validationId === this.validationId && message) this.verify.setTip('error', message);
        return false;
      });
  }

  validateValue(newValue?: T, oldValue?: T, position?: CellAddress): boolean | Promise<boolean> {
    const active = this.editing && (!position || (this.context?.col === position.col && this.context?.row === position.row));
    if (position && !active) {
      return this.customValidation({ ...position, value: newValue });
    }
    if (this.focusing) {
      return false;
    }
    const value = arguments.length ? newValue : this.getValue();
    if (this.tableInstance.isMosaicValue(value) || (position && this.tableInstance.isMosaicProtectedCell(position.col, position.row))) {
      return false;
    }
    const context = this.context;
    return this.validate(value).then(successful => {
      if (this.context !== context) return false;
      if (!successful) {
        this.setValue(position ? oldValue : this.dataValue);
      }
      return true;
    });
  }

  async customValidation({
    value,
    row,
    col
  }: {
    value: T;
  } & CellAddress) {
    if (this.tableInstance.isMosaicValue(value) || this.tableInstance.isMosaicProtectedCell(col, row) || await this.isDisabled({ row, col })) {
      return Promise.resolve(false);
    }
    return this.validate(value, false).then(successful => {
      if (!successful) {
        const implicit = new ImplicitVerifyTip({ tableInstance: this.tableInstance, address: { col, row } });
        implicit.tip();
      }
      return successful;
    });
  }

  async isDisabled(address: CellAddress) {
    const disabled =
      this.options?.props?.disabled ||
      (await this.options?.onDisabled?.({
        editor: this,
        row: address.row,
        col: address.col
      }));
    return disabled;
  }

  protected changeValue({ value, params }: { value: T; params: Parameters<P['onChange']> }) {
    this.validate(value);
    this.setValue(value);
    this.options?.props?.onChange?.call(this, ...params);
  }

  setValue(value: T | null) {
    this.value = value;
  }

  getValue(): T {
    return this.value;
  }

  adjustPosition(rect: VTableEditors.RectProps) {
    const rectStyle = getPositionStyles(rect);
    this.element.style.cssText = this.baseStyle + rectStyle;
  }

  scrollAdjustPosition(context: VTableEditors.EditContext<T>) {
    const { row, col, referencePosition } = context;
    this.tableInstance.off(this.scrollEventId!);
    this.scrollEventId = monitorPositionChange({
      tableInstance: this.tableInstance,
      row,
      col,
      initialRect: referencePosition.rect,
      onPositionChange: rect => {
        this.adjustPosition(rect);
      }
    });
  }
}

class ImplicitVerifyTip<Row extends WholeRow> {
  readonly tableInstance: ListTable<Row>;
  readonly col: number;
  readonly row: number;
  readonly borderWidth: number;
  readonly element = document.createElement('div');
  scrollEventId?: number;
  constructor({ address, tableInstance }: { address: CellAddress; tableInstance: ListTable<Row> }) {
    this.tableInstance = tableInstance;
    this.col = address.col;
    this.row = address.row;
    this.element.classList.add(Styles['implicit-verify-tip']);
    const { borderLineWidth } = tableInstance.getCellStyle(address.col, address.row);
    this.borderWidth = typeof borderLineWidth == 'number' ? borderLineWidth : borderLineWidth[0] || 0;
    this.element.addEventListener('animationend', this.remove.bind(this));
  }

  get key() {
    return ImplicitVerifyTip.getKey(this);
  }

  get baseStyle() {
    return `
    outline-width: ${this.borderWidth}px;
    `;
  }

  tip() {
    const rect = this.tableInstance.getCellRangeRelativeRect(this.tableInstance.getCellRange(this.col, this.row));
    const initialRect = VTableFeatureUtils.getFixCellLayout({
      tableInstance: this.tableInstance,
      type: 'inside',
      rect,
      col: this.col,
      row: this.row,
      borderWidth: this.borderWidth
    });
    this.adjustPosition(initialRect);
    this.tableInstance.container.appendChild(this.element);
    this.element.classList.add(Styles['tip-show']);
    this.tableInstance.off(this.scrollEventId!);
    this.scrollEventId = monitorPositionChange({
      tableInstance: this.tableInstance,
      row: this.row,
      col: this.col,
      initialRect,
      onPositionChange: rect => {
        const style = getPositionStyles(rect);
        this.element.style.cssText = style;
      }
    });
  }

  remove() {
    this.tableInstance.off(this.scrollEventId!);
    this.element.remove();
  }

  adjustPosition(rect: VTableEditors.RectProps) {
    const style = getPositionStyles({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    this.element.style.cssText = style + this.baseStyle;
  }

  static getKey(address: CellAddress) {
    return `${address.col}-${address.row}`;
  }
}

class InputEditor<Row extends WholeRow> extends Editor<InputProps, Row, string> {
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

class NumberEditor<Row extends WholeRow> extends Editor<InputNumberProps<number>, Row, number> {
  static Name = 'Number';
  constructor(tableInstance: ListTable<Row>, options?: NumberEditor<Row>['options']) {
    super(tableInstance, {
      ...options,
      rules: options.rules ? [...options.rules, { type: 'number', message: '请输入数值' }] : undefined
    });
  }
  override get template() {
    return (
      <EditorFormTemplate
        component={InputNumber<number>}
        attribute={{
          ...this.getDefaultConfig,
          onChange: value => {
            this.changeValue({ value, params: [value] });
          }
        }}
      />
    );
  }
}

class SelectEditor<Row extends WholeRow> extends Editor<SelectProps<number>, Row, number> {
  static Name = 'Select';
  constructor(tableInstance: ListTable<Row>, options?: SelectEditor<Row>['options']) {
    super(tableInstance, options);
  }
  override get template() {
    return (
      <EditorFormTemplate
        component={Select<number>}
        attribute={{
          ...this.getDefaultConfig,
          onChange: value => {
            this.changeValue({ value, params: [value] });
          }
        }}
      />
    );
  }
}

class DatePickerEditor<Row extends WholeRow> extends Editor<DatePickerProps, Row, string> {
  static Name = 'DatePicker';
  constructor(tableInstance: ListTable<Row>, options?: DatePickerEditor<Row>['options']) {
    super(tableInstance, options);
  }
  override get getDefaultConfig() {
    const dayjsValue = this.value ? dayjs(this.value) : null;
    return {
      ...super.getDefaultConfig,
      value: dayjsValue,
      defaultValue: dayjsValue
    };
  }
  override get template() {
    return (
      <EditorFormTemplate
        component={DatePicker}
        attribute={{
          ...this.getDefaultConfig,
          onChange: (date: Dayjs | null, dateString: string) => {
            console.log({ date, dateString }, "xxxxxx")
            this.changeValue({ value: dateString, params: [date, dateString] });
          },
          // 弹层打开时 input 失焦、误触 onBlur；延后 endEdit，期间 onChange 触发 setValue 会让 vtable 走正常结束编辑
          onBlur: (...params: any[]) => {
            this.focusing = false;
            (this.options?.props?.onBlur as ((...p: any[]) => void) | undefined)?.(...params);
            setTimeout(() => {
              if (this.editing) this.context?.endEdit();
            }, 200);
          }
        }}
      />
    );
  }
}

class CustomEditor<T extends React.FC, Row extends WholeRow> extends Editor<
  Omit<Parameters<T>[0], 'ref' | 'children'>,
  Row
> {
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
        component={this.component}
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

function registerAll<Row extends WholeRow>(tableInstance: ListTable<Row>) {
  const registrations = [NumberEditor, InputEditor, DatePickerEditor].map(Editor => {
    const name = `${Editor.Name}/${tableInstance.namespace}`;
    const editor = new Editor(tableInstance, { required: true });
    VTable.register.editor(name, editor);
    return { name, editor };
  });
  return () => {
    for (const { name, editor } of registrations) {
      if (editors[name] === editor) delete editors[name];
    }
  };
}

function getPositionStyles(rect: VTableEditors.RectProps) {
  return `
  top: ${rect.top}px;
  left: ${rect.left}px;
  width: ${rect.width - 1}px;
  height: ${rect.height - 1}px;
  `;
}

function monitorPositionChange<Row extends WholeRow>({
  tableInstance,
  row,
  col,
  initialRect,
  onPositionChange
}: {
  tableInstance: ListTable<Row>;
  row: number;
  col: number;
  initialRect: VTableEditors.RectProps;
  onPositionChange: (rect: VTableEditors.RectProps) => void;
}) {
  const rect = { ...initialRect };
  const rowHeight = tableInstance.getRowHeight(row);
  const rowWidth = tableInstance.getColWidth(col);
  // DOM 编辑器使用 CSS 像素，canvas.width/height 在高分屏上会乘设备像素比。
  const { clientHeight, clientWidth } = tableInstance.canvas;
  const startScrollTop = tableInstance.getScrollTop();
  const startScrollLeft = tableInstance.getScrollLeft();

  const isFrozenColumn = tableInstance.isFrozenColumn(col, row);
  const isFrozenRow = tableInstance.isFrozenRow(col, row);
  const minTop = tableInstance.getFrozenRowsHeight();
  const maxTop = Math.max(clientHeight - rowHeight - tableInstance.getBottomFrozenRowsHeight(), minTop);
  const minLeft = tableInstance.getFrozenColsWidth();
  const maxLeft = Math.max(clientWidth - rowWidth - tableInstance.getRightFrozenColsWidth(), minLeft);
  return tableInstance.on('scroll', ({ scrollLeft, scrollTop }) => {
    const change = {
      top: scrollTop - startScrollTop,
      left: scrollLeft - startScrollLeft
    };
    onPositionChange({
      ...rect,
      left: isFrozenColumn ? rect.left : Math.min(Math.max(rect.left - change.left, minLeft), maxLeft),
      top: isFrozenRow ? rect.top : Math.min(Math.max(rect.top - change.top, minTop), maxTop)
    });
  });
}

export { registerAll, Editor, InputEditor, NumberEditor, SelectEditor, DatePickerEditor, CustomEditor };
