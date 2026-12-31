import { hideCellSelectBorder, restoreCellSelectBorder } from '@visactor/vtable/es/scenegraph/select/update-select-border';
import * as VTableEditors from '@visactor/vtable-editors';
import { InputNumber, Input, Tooltip, Select, DatePicker, Cascader, TreeSelect, ConfigProvider, Flex, theme } from 'antd';
import Validator, { RuleItem } from 'async-validator';
import Styles from './index.module.less';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import type { CellAddress } from '@visactor/vtable/es/ts-types';
import type { ListTable } from '../ListTable';
import type { BasicsAttribute } from '@/utils/attribute';
import { closeCustomTooltip } from '../feature/tooltip';
import { VTableFeatureUtils } from '../feature';
import type { WholeRow } from '../feature/types';
import type { ListValueFormat } from './value-codec';

export const getEditorStyle = (style?: React.CSSProperties): React.CSSProperties => ({ width: '100%', height: '100%', ...style, borderRadius: 0, boxShadow: 'none' });

export const EditorFormTemplate = <T extends React.FC>({
  component: Component,
  attribute, cellHeight, maxTextAreaHeight, ownBorder = true
}: Parameters<React.FC<{ component: T; attribute: Omit<Parameters<T>[0], 'ref'>; cellHeight?: number; maxTextAreaHeight?: number; ownBorder?: boolean }>>[0]) => {
  const ref = useRef<{ focus?: () => void }>(null);
  const props = attribute as any;
  useEffect(() => {
    ref.current?.focus?.();
    closeCustomTooltip();
  }, []);
  // 编辑器铺满直角单元格，其余样式继承 ConfigProvider。
  const { token } = theme.useToken();
  const { componentSize } = ConfigProvider.useConfig();
  if (!ownBorder) {
    return <Component {...props} style={{ width: '100%', height: '100%', ...props.style, borderRadius: 0 }} ref={ref} />;
  }
  // Select-family controls have internal tag/padding heights independent of the cell height.
  const selectControl = [Select, TreeSelect, Cascader].some(component => Object.is(component, Component));
  const pickerControl = [DatePicker, DatePicker.RangePicker].some(component => Object.is(component, Component));
  const textAreaControl = Object.is(Component, Input.TextArea);
  const builtInControl = selectControl || pickerControl || textAreaControl || [Input, InputNumber].some(component => Object.is(component, Component));
  const multiple = selectControl && !!(props.mode || props.multiple || props.treeCheckable);
  const size = props.size ?? componentSize ?? 'middle';
  const controlHeight = size === 'large' ? token.controlHeightLG : size === 'small' ? token.controlHeightSM : token.controlHeight;
  const fittedSize = multiple && cellHeight && cellHeight < controlHeight ? 'small' : props.size;
  const rowHeight = token.fontSize * token.lineHeight;
  const availableRows = maxTextAreaHeight ? Math.max(1, Math.floor((maxTextAreaHeight - Math.max(0, controlHeight - rowHeight)) / rowHeight)) : Infinity;
  const areaAutoSize = textAreaControl && props.autoSize ? {
    minRows: Math.min(props.autoSize.minRows ?? 3, availableRows),
    maxRows: Math.min(props.autoSize.maxRows ?? 8, availableRows)
  } : props.autoSize;
  const style = getEditorStyle({ ...(builtInControl ? { background: token.colorBgContainer } : {}), ...props.style, ...(selectControl || pickerControl ? { paddingBlock: 0, alignItems: 'center', overflow: 'hidden' } : {}), ...(builtInControl ? { outline: 'none', transition: 'none' } : {}) });
  const selectStyles = multiple ? {
    maxTagCount: props.maxTagCount ?? 'responsive',
    styles: (info: any) => {
      const supplied = typeof props.styles === 'function' ? props.styles(info) : props.styles;
      return { ...supplied, content: { ...supplied?.content, flexWrap: 'nowrap', alignItems: 'center' } };
    }
  } : {};
  // antd theme/locale 由 OnChainVTable 的 createPortal 自动从上层 ConfigProvider 拿，
  // 这里不再手动包 <ConfigProvider>
  return <Component {...props} {...selectStyles} size={selectControl ? fittedSize : props.size} variant={builtInControl ? (ownBorder ? 'outlined' : props.variant ?? 'borderless') : props.variant} {...(textAreaControl ? { autoSize: areaAutoSize, rows: Math.min(props.rows ?? 4, availableRows) } : {})} style={style} ref={ref} />;
};

const VerifyTip: React.FC<{ verify: Editor<any, any>['verify']; children?: ReactNode; multiline?: boolean }> = ({ verify, children, multiline }) => {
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
      <Flex orientation="horizontal" align="stretch" gap={0} style={{ width: '100%', height: '100%', minWidth: 0, minHeight: 0, ...(multiline ? { background: token.colorBgContainer } : {}) }}>{children}</Flex>
    </Tooltip>
  );
};

type RewriteOnChange<E extends Editor<any, any>, P extends Record<string, any>> = Omit<P, 'onChange'> & {
  onChange?: (this: E, ...params: Parameters<P['onChange']>) => ReturnType<P['onChange']>;
};

export interface EditorOptions<E extends Editor<any, any>, P extends Record<string, any>> {
  /** Complex values use arrays by default; JSON or delimiter text is opt-in. */
  valueFormat?: ListValueFormat;
  separator?: string;
  attr?: Partial<BasicsAttribute>;
  rules?: RuleItem[];
  required?: boolean;
  props?: RewriteOnChange<E, P>;
  onDisabled?: (param: { editor: E } & CellAddress) => boolean | Promise<boolean>;
}

export class Editor<P extends Record<string, any>, Row extends WholeRow, T = P['value']> implements VTableEditors.IEditor<T> {
  private type: string;
  dataValue: any;
  value: any;
  protected editing = false;
  protected focusing = false;
  protected multiline = false;
  protected suppressSelectionBorder = true;
  protected manageEditorKeys = true;
  private selectionHidden = false;
  protected commitOnPopupClose = true;
  private popupOpen = false;
  private popupHost?: HTMLDivElement;

  /** Clipboard/validation receive raw values, never formatted labels. */
  normalizeValue(value: any, _oldValue?: any): any { return value; }
  formatValue(value: any): string { return String(value ?? ''); }
  clipboardValue(value: any): string | number | undefined {
    return Array.isArray(value) ? JSON.stringify(value) : undefined;
  }
  protected candidateIsValid(value: any): boolean {
    const maxLength = this.options?.props?.maxLength;
    return typeof value !== 'string' || maxLength == null || value.length <= maxLength;
  }

  protected getPopupContainer = (trigger: HTMLElement) => {
    // AntD can ask for the popup container again while the portal is unmounting.
    if (!this.editing) return this.element;
    if (!this.popupHost) {
      const parent = this.options?.props?.getPopupContainer?.(trigger) || document.body;
      const host = document.createElement('div');
      host.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;';
      host.setAttribute('data-vtable-editor-popup', this.tableInstance.namespace);
      parent.appendChild(host);
      this.popupHost = host;
      this.bindKeys(host);
    }
    return this.popupHost;
  };

  protected onPopupOpenChange = (open: boolean) => {
    this.popupOpen = open;
    this.options?.props?.onOpenChange?.(open);
    if (!open && this.commitOnPopupClose) this.finishSoon();
  };

  private finishSoon() {
    const context = this.context;
    queueMicrotask(() => {
      if (this.editing && this.context === context) context?.endEdit();
    });
  }

  private onEscape = (event: KeyboardEvent) => {
    if (this.editing && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.tableInstance.cancelEditCell();
      this.tableInstance.getElement().focus();
    }
  };

  private onKeyDown = (event: KeyboardEvent) => {
    // Do not let table navigation/clipboard shortcuts consume input-control events.
    event.stopPropagation();
    if (event.key === 'Enter' && !event.isComposing && !this.popupOpen &&
        (!this.multiline || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.finishSoon();
    }
  };

  private bindKeys(node: HTMLElement) {
    node.addEventListener('keydown', this.onEscape, true);
    node.addEventListener('keydown', this.onKeyDown);
  }

  private unbindKeys(node: HTMLElement) {
    node.removeEventListener('keydown', this.onEscape, true);
    node.removeEventListener('keydown', this.onKeyDown);
  }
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
        this.options?.props?.onBlur?.(...params);
        // Focus can move within a compound editor before activeElement is updated.
        if (this.isEditorElement(params[0]?.relatedTarget)) return;
        const context = this.context;
        queueMicrotask(() => {
          if (!this.editing || this.context !== context || this.popupOpen) return;
          if (!this.isEditorElement(document.activeElement as HTMLElement)) context?.endEdit();
        });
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
    this.popupOpen = false;
    if (this.manageEditorKeys) this.bindKeys(this.element);
    if (referencePosition?.rect) {
      // Built-ins draw their own border: use the complete cell, not core's legacy border compensation.
      const rect = this.suppressSelectionBorder
        ? this.tableInstance.getCellRangeRelativeRect(this.tableInstance.getCellRange(col, row))
        : referencePosition.rect;
      this.adjustPosition(rect);
      this.scrollAdjustPosition(context, rect);
    }
    container.appendChild(this.element);
    if (this.suppressSelectionBorder) {
      hideCellSelectBorder(this.tableInstance.scenegraph);
      this.selectionHidden = true;
      this.tableInstance.scenegraph.updateNextFrame();
    }
    const template = this.template;
    const Component: React.FC = () => <VerifyTip verify={this.verify} multiline={this.multiline}>{template}</VerifyTip>;
    this.root.render(<Component />);
  }

  isEditorElement(target: HTMLElement) {
    return !!target && (this.element.contains(target) || !!this.popupHost?.contains(target));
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
      this.unbindKeys(this.element);
      if (this.popupHost) {
        this.unbindKeys(this.popupHost);
        this.popupHost.remove();
        this.popupHost = undefined;
      }
      this.popupOpen = false;
      this.root.unmount();
      this.tableInstance.off(this.scrollEventId!);
      this.element.remove();
    }
    if (this.selectionHidden && !this.tableInstance.isReleased) {
      restoreCellSelectBorder(this.tableInstance.scenegraph);
      this.tableInstance.scenegraph.updateNextFrame();
    }
    this.selectionHidden = false;
  }

  private validationId = 0;

  protected validate(value: T, showTip = true) {
    const validationId = showTip ? ++this.validationId : 0;
    if (!this.candidateIsValid(value)) {
      if (showTip) this.verify.setTip('error', '输入值不符合编辑器要求');
      return Promise.resolve(false);
    }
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

    const value = arguments.length ? newValue : this.getValue();
    if (this.tableInstance.isMosaicValue(value) || (position && this.tableInstance.isMosaicProtectedCell(position.col, position.row))) {
      return false;
    }
    const context = this.context;
    const submittedValue = this.getValue();
    return this.validate(value).then(successful => {
      // The user may continue typing while an asynchronous rule is pending.
      if (this.context !== context || !Object.is(this.getValue(), submittedValue)) return false;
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
    try {
      return this.options?.props?.disabled || (await this.options?.onDisabled?.({ editor: this, ...address }));
    } catch {
      // A failed asynchronous permission check must never permit an edit.
      return true;
    }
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
    const rectStyle = getPositionStyles(rect, this.suppressSelectionBorder ? 0 : 1);
    this.element.style.cssText = this.baseStyle + rectStyle;
  }

  scrollAdjustPosition(context: VTableEditors.EditContext<T>, initialRect = context.referencePosition.rect) {
    const { row, col } = context;
    this.tableInstance.off(this.scrollEventId!);
    this.scrollEventId = monitorPositionChange({
      tableInstance: this.tableInstance,
      row,
      col,
      initialRect,
      fullCell: this.suppressSelectionBorder,
      onPositionChange: rect => {
        this.adjustPosition(rect);
        if (this.selectionHidden) hideCellSelectBorder(this.tableInstance.scenegraph);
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

function getPositionStyles(rect: VTableEditors.RectProps, inset = 1) {
  return `
  top: ${rect.top}px;
  left: ${rect.left}px;
  width: ${Math.max(0, rect.width - inset)}px;
  height: ${Math.max(0, rect.height - inset)}px;
  `;
}

function monitorPositionChange<Row extends WholeRow>({
  tableInstance,
  row,
  col,
  initialRect,
  fullCell = false,
  onPositionChange
}: {
  tableInstance: ListTable<Row>;
  row: number;
  col: number;
  initialRect: VTableEditors.RectProps;
  fullCell?: boolean;
  onPositionChange: (rect: VTableEditors.RectProps) => void;
}) {
  const { left, top, width, height } = initialRect;
  const rect = { left, top, width, height };
  const rowHeight = fullCell ? rect.height : tableInstance.getRowHeight(row);
  const rowWidth = fullCell ? rect.width : tableInstance.getColWidth(col);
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
