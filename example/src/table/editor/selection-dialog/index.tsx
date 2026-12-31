import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Flex, Input, Modal, Select, theme, Typography } from 'antd';
import { LeftOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons';
import { ListTable as NativeListTable } from '@visactor/vtable';
import type { ListTable } from '../../ListTable';
import type { CellAddress } from '@visactor/vtable/es/ts-types';
import type { WholeRow } from '../../feature/types';
import { EditorFormTemplate, type EditorOptions, Editor } from '../base';
import { SelectEditor } from '../select';
import type { OptionValue } from '../value-codec';

type ChoiceRecord = Record<string, any>;
type ChoiceColumn = { field: string; title: string; width?: number | 'auto' };
export interface SelectionDialogProps {
  records?: ChoiceRecord[];
  columns?: ChoiceColumn[];
  rowKey?: string;
  labelKey?: string;
  mode?: 'multiple';
  /** Restrict a transfer to one target value while retaining its array value format. */
  isRadio?: boolean;
  title?: React.ReactNode;
  modalWidth?: number;
  tableHeight?: number;
  disabled?: boolean;
  allowClear?: boolean;
  filter?: (record: ChoiceRecord, search: string) => boolean;
  onChange?: (value: any, records: ChoiceRecord[]) => void;
}

type Choice = { value: OptionValue; label: string; disabled?: boolean; record: ChoiceRecord };
type PanelProps = {
  choices: Choice[];
  columns: ChoiceColumn[];
  selected: OptionValue[];
  onSelect: (choice: Choice) => void;
  onDoubleSelect: (choice: Choice) => void;
  selectOnClick?: boolean;
  onSelectAll?: (choices: Choice[], checked: boolean) => void;
  filter?: SelectionDialogProps['filter'];
  label: string;
  transfer?: boolean;
  height: number;
  underlayBackgroundColor: string;
};

function ChoiceTable({ choices, columns, selected, onSelect, onDoubleSelect, selectOnClick, onSelectAll, filter, label, transfer, height, underlayBackgroundColor }: PanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const table = useRef<NativeListTable>();
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onDoubleSelectRef = useRef(onDoubleSelect);
  onDoubleSelectRef.current = onDoubleSelect;
  const onSelectAllRef = useRef(onSelectAll);
  onSelectAllRef.current = onSelectAll;
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const { token } = theme.useToken();
  const rows = useMemo(() => {
    const query = appliedSearch.trim().toLocaleLowerCase();
    return choices.filter(choice => !query || (filter ? filter(choice.record, appliedSearch) :
      [choice.label, choice.value, ...columns.map(column => choice.record[column.field])].some(value => String(value ?? '').toLocaleLowerCase().includes(query))))
      .map(choice => ({ ...choice.record, __choice: choice, __selected: selected.includes(choice.value) }));
  }, [choices, columns, selected, appliedSearch, filter]);
  useEffect(() => {
    if (!ref.current) return;
    const instance = new NativeListTable(ref.current, {
      columns: columns.map(column => ({ ...column })),
      rowSelection: {
        color: token.colorPrimary,
        showSelectAll: !!onSelectAll,
        getCheckboxProps: record => ({ checked: record.__selected, disabled: !!record.__choice?.disabled })
      },
      records: rows, widthMode: 'adaptive', defaultRowHeight: 30, defaultHeaderRowHeight: transfer ? 28 : 24,
      keyboardOptions: { copySelected: true, cutSelected: false, pasteValueToCell: false },
      select: { disableHeaderSelect: true, disableSelect: col => col === 0 },
      theme: { underlayBackgroundColor, defaultStyle: { padding: [0, 8, 0, 8], fontSize: token.fontSize, color: token.colorText, bgColor: token.colorBgContainer, borderColor: token.colorBorderSecondary },
        bodyStyle: { bgColor: token.colorBgContainer },
        headerStyle: { bgColor: token.colorFillAlter, color: token.colorText },
        checkboxStyle: { checkedFill: token.colorPrimary, checkedStroke: token.colorPrimary } }
    });
    table.current = instance;
    const selectRow = ({ col, row }: { col: number; row: number }, callback = onSelectRef.current) => {
      if (row < instance.columnHeaderLevelCount) return;
      const choice = instance.getCellRawRecord(col, row)?.__choice as Choice | undefined;
      if (choice && !choice.disabled) callback(choice);
    };
    instance.on('checkbox_state_change', event => {
      if (event.row < instance.columnHeaderLevelCount) {
        const values = instance.records.map(record => record.__choice as Choice).filter(choice => choice && !choice.disabled);
        onSelectAllRef.current?.(values, event.checked);
      } else {
        selectRow(event);
      }
    });
    // Native click_cell is not emitted for a drag selection. Modifier-clicks are reserved for cell copying.
    const plainClick = (event: { event?: Event }) => {
      const mouse = event.event as MouseEvent;
      return !mouse?.ctrlKey && !mouse?.metaKey && !mouse?.shiftKey && !mouse?.altKey;
    };
    if (selectOnClick) instance.on('click_cell', event => {
      if (event.col !== 0 && plainClick(event)) selectRow(event);
    });
    instance.on('dblclick_cell', event => {
      if (event.col !== 0 && plainClick(event)) selectRow(event, onDoubleSelectRef.current);
    });
    return () => { table.current = undefined; instance.release(); };
  }, [columns, transfer, selectOnClick, !!onSelectAll, token.fontSize, token.colorText, token.colorBgContainer, token.colorBorderSecondary, token.colorFillAlter, token.colorPrimary, underlayBackgroundColor]);
  useEffect(() => {
    const instance = table.current;
    if (!instance) return;
    const currentRows = instance.records;
    if (currentRows.length === rows.length && rows.every((record, index) => {
      const previous = currentRows[index].__choice;
      return previous?.record === record.__choice.record && previous?.disabled === record.__choice.disabled;
    })) {
      // A selection-only change must not reset VTable's independent native cell selection/focus.
      rows.forEach((record, index) => {
        const previous = currentRows[index];
        if (previous.__selected === record.__selected) return;
        previous.__selected = record.__selected;
        if (instance.getCellCheckboxState(0, index + instance.columnHeaderLevelCount) !== record.__selected) {
          instance.setCellCheckboxStateByRecordIndex(index, '_vtable_rowSeries_number', record.__selected);
        }
      });
      return;
    }
    const scrollTop = instance.scrollTop;
    instance.clearSelected();
    instance.setRecords(rows);
    instance.setScrollTop(scrollTop);
  }, [rows]);
  return <Flex vertical gap={transfer ? 8 : 12} style={{ flex: transfer ? '1 1 0' : '1 1 auto', minWidth: 0 }}>
    {transfer && <Typography.Text>{label} ({choices.length})</Typography.Text>}
    <Input aria-label={label + '搜索'} placeholder="请输入名称或编号" allowClear
      suffix={<Button type="text" size="small" aria-label={label + '执行搜索'} icon={<SearchOutlined />} onClick={() => setAppliedSearch(search)} />}
      value={search} onChange={event => { const value = event.target.value; setSearch(value); if (!value) setAppliedSearch(''); }}
      onPressEnter={event => { if (!event.nativeEvent.isComposing && event.keyCode !== 229) setAppliedSearch(search); }}
      style={{ width: transfer ? '100%' : 240, maxWidth: '100%', height: 30 }} />
    <div data-selection-table={label} style={{ height, width: '100%', minWidth: 0, boxSizing: 'border-box', border: '1px solid ' + token.colorBorderSecondary, overflow: 'hidden' }}>
      <div ref={ref} style={{ width: '100%', height: '100%' }} />
    </div>
    {transfer && <Typography.Text type="secondary">已勾选 {choices.filter(choice => !choice.disabled && selected.includes(choice.value)).length} 项，共 {choices.length} 项</Typography.Text>}
  </Flex>;
}

type DialogProps = {
  choices: Choice[];
  columns: ChoiceColumn[];
  current: OptionValue[];
  multiple: boolean;
  transfer: boolean;
  config: SelectionDialogProps;
  host: HTMLElement;
  underlayBackgroundColor: string;
  onCancel: () => void;
  onConfirm: (values: OptionValue[]) => Promise<boolean>;
};

function ChoiceDialog({ choices, columns, current, multiple, transfer, config, host, underlayBackgroundColor, onCancel, onConfirm }: DialogProps) {
  const [draft, setDraft] = useState(current);
  const locked = choices.filter(choice => choice.disabled && current.includes(choice.value)).map(choice => choice.value);
  const [leftChecked, setLeftChecked] = useState<OptionValue[]>([]);
  const [rightChecked, setRightChecked] = useState<OptionValue[]>([]);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const radio = transfer && !!config.isRadio;
  const [error, setError] = useState(false);
  const toggle = (values: OptionValue[], value: OptionValue) => values.includes(value) ? values.filter(item => item !== value) : [...values, value];
  const selectAll = (values: OptionValue[], choices: Choice[], checked: boolean) => {
    const ids = choices.map(choice => choice.value);
    return checked ? [...new Set([...values, ...ids])] : values.filter(value => !ids.includes(value));
  };
  const choose = (choice: Choice) => {
    if (savingRef.current) return;
    setError(false);
    setDraft(values => multiple ? toggle(values, choice.value) : locked.length ? values : values.includes(choice.value) ? [] : [choice.value]);
  };
  const move = (right: boolean, keys = right ? leftChecked : rightChecked, direct = false) => {
    if (savingRef.current) return;
    setError(false);
    setDraft(values => right ? radio ? locked.length ? values : keys.slice(0, 1) :
      [...new Set(direct ? [...keys, ...values] : [...values, ...keys])] : values.filter(value => !keys.includes(value) || locked.includes(value)));
    setLeftChecked([]);
    setRightChecked([]);
  };
  const confirm = async (values = draft) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try { if (!await onConfirm(values)) setError(true); }
    finally { savingRef.current = false; setSaving(false); }
  };
  const confirmRef = useRef(confirm);
  confirmRef.current = confirm;
  useEffect(() => {
    if (transfer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement)?.closest?.('input, textarea, button, [contenteditable=true]')) return;
      event.preventDefault();
      event.stopPropagation();
      void confirmRef.current();
    };
    host.addEventListener('keydown', onKeyDown, true);
    return () => host.removeEventListener('keydown', onKeyDown, true);
  }, [host, transfer]);
  const toggleChecked = (values: OptionValue[], choice: Choice) => radio ? values.includes(choice.value) ? [] : [choice.value] : toggle(values, choice.value);
  return <Modal open title={config.title ?? (transfer ? '穿梭框选择' : '表格选择')} width={config.modalWidth ?? (transfer ? 650 : 660)}
    getContainer={host} mask={{ closable: false }} onCancel={onCancel} onOk={() => confirm()} confirmLoading={saving} okText="保存" cancelText="取消"
    styles={{ container: { padding: 0 }, header: { minHeight: 40, padding: '0 12px', marginBottom: 0, display: 'flex', alignItems: 'center' }, body: { padding: transfer ? '16px 12px 9px' : 12, pointerEvents: saving ? 'none' : undefined }, footer: { marginTop: 7, padding: '10px 16px' } }}
    okButtonProps={{ style: { height: 30, minWidth: 72 } }} cancelButtonProps={{ style: { height: 30, minWidth: 72 } }}
    destroyOnHidden>
    {transfer ? <Flex align="center" gap={8}>
      <ChoiceTable underlayBackgroundColor={underlayBackgroundColor} choices={choices.filter(choice => !draft.includes(choice.value)).map(choice => radio && locked.length ? { ...choice, disabled: true } : choice)} columns={columns} selected={leftChecked}
        selectOnClick onSelect={choice => setLeftChecked(values => toggleChecked(values, choice))} onDoubleSelect={choice => move(true, [choice.value], true)} onSelectAll={radio ? undefined : (choices, checked) => setLeftChecked(values => selectAll(values, choices, checked))} filter={config.filter} label="可选" transfer height={config.tableHeight ?? 346} />
      <Flex vertical gap={4} style={{ flex: 'none' }}>
        <Button type="primary" size="small" icon={<RightOutlined />} aria-label="移入" disabled={saving || !leftChecked.length} onClick={() => move(true)} />
        <Button type="primary" size="small" icon={<LeftOutlined />} aria-label="移出" disabled={saving || !rightChecked.length} onClick={() => move(false)} />
      </Flex>
      <ChoiceTable underlayBackgroundColor={underlayBackgroundColor} choices={choices.filter(choice => draft.includes(choice.value)).sort((a, b) => draft.indexOf(a.value) - draft.indexOf(b.value))} columns={columns} selected={[...rightChecked, ...locked]}
        onSelect={choice => setRightChecked(values => toggleChecked(values, choice))} onDoubleSelect={choice => move(false, [choice.value], true)} onSelectAll={radio ? undefined : (choices, checked) => setRightChecked(values => selectAll(values, choices, checked))} filter={config.filter} label="已选" transfer height={config.tableHeight ?? 346} />
    </Flex> : <ChoiceTable underlayBackgroundColor={underlayBackgroundColor} choices={!multiple && locked.length ? choices.map(choice => ({ ...choice, disabled: true })) : choices} columns={columns} selected={draft} onSelect={choose} onDoubleSelect={choice => { const values = [...new Set([...locked, choice.value])]; setDraft(values); void confirm(values); }} onSelectAll={multiple ? (choices, checked) => setDraft(values => selectAll(values, choices, checked)) : undefined} filter={config.filter} label="可选项" height={config.tableHeight ?? 226} />}
    <Flex justify="space-between" align="center" style={{ marginTop: 8 }}>
      <Typography.Text>已选择 {draft.length} 项{!transfer && <>，共 {choices.length} 项</>}</Typography.Text>
      {config.allowClear !== false && <Button type="link" disabled={saving || !draft.some(value => !locked.includes(value))} onClick={() => { setDraft(locked); setLeftChecked([]); setRightChecked([]); setError(false); }}>清空</Button>}
    </Flex>
    {error && <Typography.Text type="danger" role="alert">请选择符合要求的有效选项</Typography.Text>}
  </Modal>;
}

export abstract class SelectionDialogEditor<Row extends WholeRow> extends SelectEditor<Row> {
  protected abstract transfer: boolean;
  protected override commitOnPopupClose = false;
  constructor(table: ListTable<Row>, options?: EditorOptions<Editor<any, any>, SelectionDialogProps>) {
    super(table, options as SelectEditor<Row>['options']);
  }
  private get config() { return (this.options?.props ?? {}) as SelectionDialogProps; }
  protected override get multiple() { return this.transfer || this.config.mode === 'multiple'; }
  private get choices(): Choice[] {
    const key = this.config.rowKey ?? 'id';
    const label = this.config.labelKey ?? 'name';
    const rows = this.config.records ?? [];
    const counts = new Map<OptionValue, number>();
    for (const record of rows) {
      const value = record[key];
      if (typeof value === 'number' || typeof value === 'string') counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return rows.filter(record => counts.get(record[key]) === 1)
      .map(record => ({ value: record[key], label: String(record[label] ?? record[key]), disabled: !!record.disabled, record }));
  }
  protected override get choiceOptions() { return this.choices; }
  protected override candidateIsValid(value: any): boolean {
    if (this.transfer && this.config.isRadio && (this.decode(value)?.length ?? 0) > 1) return false;
    if (!this.editing) return super.candidateIsValid(value);
    const original = this.multiple ? this.decode(this.dataValue) ?? [] : [this.dataValue];
    const locked = this.choices.filter(choice => choice.disabled && original.includes(choice.value)).map(choice => choice.value);
    if (!locked.length) return super.candidateIsValid(value);
    const values = this.multiple ? this.decode(value) : [value];
    if (!values || (this.multiple && typeof value !== (this.format === 'array' ? 'object' : 'string'))) return false;
    return locked.every(item => values.includes(item)) && values.every(item => !this.tableInstance.isMosaicValue(item) &&
      this.choices.some(choice => choice.value === item && (!choice.disabled || locked.includes(item))));
  }
  override validateValue(newValue?: any, oldValue?: any, position?: CellAddress): boolean | Promise<boolean> {
    if (!this.editing || (position && (this.context?.col !== position.col || this.context?.row !== position.row))) {
      return super.validateValue(newValue, oldValue, position);
    }
    // A dialog must keep its draft open when validation fails, rather than exit with the old value.
    const value = arguments.length ? newValue : this.getValue();
    if (this.tableInstance.isMosaicValue(value) || (position && this.tableInstance.isMosaicProtectedCell(position.col, position.row))) return false;
    const context = this.context;
    return this.validate(value).then(valid => valid && this.context === context && Object.is(this.getValue(), value));
  }
  override get template() {
    const choices = this.choices;
    const config = this.config;
    const current = (this.multiple ? this.decode(this.value) ?? [] : this.value == null || this.value === '' ? [] : [this.value]) as OptionValue[];
    const columns = config.columns ?? [{ field: config.labelKey ?? 'name', title: '名称' }, { field: config.rowKey ?? 'id', title: '编号' }];
    const host = this.getPopupContainer(this.element);
    this.onPopupOpenChange(true);
    const context = this.context;
    return <>
      <EditorFormTemplate component={Select<any>} cellHeight={this.element.clientHeight} attribute={{
        value: this.multiple ? current : current[0], mode: this.multiple ? 'multiple' : undefined, options: choices, open: false
      }} />
      <ChoiceDialog choices={choices} columns={columns} current={current} multiple={this.multiple} transfer={this.transfer} config={config}
        host={host} underlayBackgroundColor={this.tableInstance.theme.underlayBackgroundColor} onCancel={() => this.tableInstance.cancelEditCell()}
        onConfirm={async values => {
          const value = this.multiple ? this.encode(values) : values[0] ?? null;
          if (this.context !== context || !this.editing) return false;
          this.setValue(value);
          // Let the existing edit manager validate and commit exactly once; notify only after a successful commit.
          const committed = await this.tableInstance.editorManager.completeEdit();
          if (!committed) return false;
          config.onChange?.call(this, value, choices.filter(choice => values.includes(choice.value)).map(choice => choice.record));
          return true;
        }} />
    </>;
  }
}
