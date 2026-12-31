import React, { useMemo, useRef, useState } from 'react';
import { ConfigProvider, Button } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { HistoryPlugin } from '@visactor/vtable-plugins';
import OnChainVTable from './table';
import type { ListTable } from './table/ListTable';
import type { VTableColumn } from './table/types';
import {
  InputEditor,
  TextAreaEditor,
  NumberEditor,
  SelectEditor,
  TreeSelectEditor,
  CascaderEditor,
  DatePickerEditor,
  RangePickerEditor,
  CompositeEditor,
  PopupSelectEditor,
  TransferSelectEditor
} from './table/editor';

type Row = Record<string, any>;
const options = [
  { value: 'a', label: '结构件' },
  { value: 'b', label: '电子件' },
  { value: 'c', label: '软件' },
  { value: 'd', label: '停用项', disabled: true }
];
const otherOptions = [
  { value: 'a', label: '产品 A' },
  { value: 'b', label: '产品 B' },
  { value: 'c', label: '产品 C' }
];
const tree = [
  {
    value: 'rd',
    title: '研发中心',
    children: [
      { value: 'me', title: '机械部' },
      { value: 'ee', title: '电子部' }
    ]
  },
  { value: 'qa', title: '质量部' }
];
const cascader = [
  {
    value: 'cn',
    label: '中国',
    children: [
      { value: 'hb', label: '湖北', children: [{ value: 'wh', label: '武汉' }] },
      { value: 'sh', label: '上海' }
    ]
  }
];
const units = [
  { value: 'kg', label: '千克' },
  { value: 'g', label: '克' },
  { value: 'm', label: '米' }
];
const people = [
  { id: 'u1', name: '张三', code: '001' },
  { id: 'u2', name: '李四', code: '002' },
  { id: 'u3', name: '王五', code: '003' },
  { id: 'u4', name: '赵六', code: '004', disabled: true }
];
const peopleLatest = [{ ...people[0], name: '陈一' }, ...people.slice(1)];
const personColumns = [
  { field: 'name', title: '名称' },
  { field: 'code', title: '编号' }
];
const personProps = (row: number) => ({
  records: row === 2 ? peopleLatest : people,
  columns: personColumns,
  title: '人员选择',
  allowClear: true
});
const label = (value: any, choices: any[]) =>
  choices.find(o => o.value === value)?.label ?? choices.find(o => o.value === value)?.title ?? String(value ?? '');
const formatValue = (field: string, v: any, row: number) => {
  if (v === '~#~') return v;
  const choice = row === 2 ? otherOptions : options;
  const treeOptions = tree.flatMap(o => [o, ...(o.children ?? [])]);
  if (['popup', 'popupMulti', 'transfer', 'transferRadio'].includes(field)) {
    const records = row === 2 ? peopleLatest : people;
    const name = (value: any) => records.find(person => person.id === value)?.name ?? value ?? '';
    return Array.isArray(v) ? v.map(name).join(', ') : String(name(v));
  }
  if (field === 'select') return label(v, choice);
  if (field === 'multi') return Array.isArray(v) ? v.map(item => label(item, choice)).join(', ') : String(v ?? '');
  if (field === 'tree') return label(v, treeOptions);
  if (field === 'treeMulti')
    return Array.isArray(v) ? v.map(item => label(item, treeOptions)).join(', ') : String(v ?? '');
  if (field === 'cascader') {
    let level: any[] = cascader;
    return Array.isArray(v)
      ? v
          .map(item => {
            const match = level.find(o => o.value === item);
            level = match?.children ?? [];
            return match?.label ?? item;
          })
          .join(' / ')
      : String(v ?? '');
  }
  if (field === 'range') return Array.isArray(v) ? v.join(' ~ ') : String(v ?? '');
  if (field === 'textUnit' || field === 'numberUnit') {
    const pair = Array.isArray(v) ? v : typeof v === 'string' ? v.split('~%~') : [];
    return [pair[0], label(pair[1], units)].filter(item => item != null && item !== '').join(' ');
  }
  return String(v ?? '');
};
const column = (
  field: string,
  title: string,
  editor: VTableColumn<Row>['editor'],
  width: number,
  needFormat = false
): VTableColumn<Row> => ({
  field,
  title,
  width,
  editor,
  ...(needFormat
    ? {
        fieldFormat: (record: Row, col: number, row: number) => formatValue(field, record[field], row),
        editStyleFormat: (value: any, col: number, row: number) => formatValue(field, value, row)
      }
    : {})
});
const groupDefinitions = [
  {
    key: 'text',
    title: '01  文本与数值',
    note: '单行 Enter 保存；长文本 Enter 换行、Ctrl+Enter 保存。数字范围 0–1000。',
    columns: [
      column(
        'text',
        '短文本',
        ({ table }) => new InputEditor(table, { required: true, props: { maxLength: 30 } }),
        220
      ),
      column('memo', '多行文本', ({ table }) => new TextAreaEditor(table, { props: { maxLength: 120, rows: 3 } }), 320),
      column(
        'number',
        '数值',
        ({ table }) => new NumberEditor(table, { required: true, props: { min: 0, max: 1000, precision: 2 } }),
        160
      )
    ],
    sample: { text: '示例物料', memo: '第一行说明\n第二行说明', number: 12.34 },
    latest: { number: 42.5 }
  },
  {
    key: 'select',
    title: '02  单选、多选、级联及树形',
    note: '实际下拉浮层；第二行列表拥有独立 options，第三行马赛克。多值使用数组，不把显示名称写入数据。',
    columns: [
      column(
        'select',
        '普通单选',
        ({ table, row }) =>
          new SelectEditor(table, {
            required: true,
            props: { options: row === 2 ? otherOptions : options, allowClear: true, showSearch: true }
          }),
        180,
        true
      ),
      column(
        'multi',
        '普通多选',
        ({ table, row }) =>
          new SelectEditor(table, {
            props: { options: row === 2 ? otherOptions : options, mode: 'multiple', allowClear: true }
          }),
        240,
        true
      ),
      column(
        'cascader',
        '级联',
        ({ table }) => new CascaderEditor(table, { props: { options: cascader, allowClear: true } }),
        240,
        true
      ),
      column(
        'tree',
        '树形单选',
        ({ table }) => new TreeSelectEditor(table, { props: { treeData: tree, allowClear: true, showSearch: true } }),
        175,
        true
      ),
      column(
        'treeMulti',
        '树形多选',
        ({ table }) =>
          new TreeSelectEditor(table, { props: { treeData: tree, treeCheckable: true, allowClear: true } }),
        250,
        true
      )
    ],
    sample: { select: 'a', multi: ['a', 'b'], cascader: ['cn', 'hb', 'wh'], tree: 'me', treeMulti: ['me', 'ee'] },
    latest: { select: 'b' }
  },
  {
    key: 'date',
    title: '03  日期、日期时间与日期范围',
    note: '支持日期面板、时间面板与区间选择；保存日期字符串及区间数组。',
    columns: [
      column(
        'date',
        '日期',
        ({ table }) => new DatePickerEditor(table, { props: { format: 'YYYY-MM-DD', allowClear: true } }),
        220
      ),
      column(
        'dateTime',
        '日期时间',
        ({ table }) =>
          new DatePickerEditor(table, { props: { format: 'YYYY-MM-DD HH:mm:ss', showTime: true, allowClear: true } }),
        270
      ),
      column(
        'range',
        '日期范围',
        ({ table }) => new RangePickerEditor(table, { props: { format: 'YYYY-MM-DD', allowClear: true } }),
        360,
        true
      )
    ],
    sample: { date: '2026-12-29', dateTime: '2026-12-29 10:00:00', range: ['2026-12-29', '2026-12-31'] },
    latest: { date: '2026-12-30' }
  },
  {
    key: 'composite',
    title: '04  复合文本与复合数值',
    note: '文本、数字和单位组成一条值；内部切换焦点不触发提前提交。左列数组协议，右列模拟已有字符串协议（分隔符可配置）。',
    columns: [
      column(
        'textUnit',
        '文本 + 单位',
        ({ table }) =>
          new CompositeEditor(table, {
            required: true,
            props: { mode: 'text', inputProps: { maxLength: 30 }, selectProps: { options: units, allowClear: true } }
          }),
        360,
        true
      ),
      column(
        'numberUnit',
        '数字 + 单位',
        ({ table }) =>
          new CompositeEditor(table, {
            required: true,
            valueFormat: 'comma',
            separator: '~%~',
            props: {
              mode: 'number',
              inputProps: { min: 0, precision: 2 },
              selectProps: { options: units, allowClear: true }
            }
          }),
        360,
        true
      )
    ],
    sample: { textUnit: ['样机', 'kg'], numberUnit: '12.5~%~m' },
    latest: { numberUnit: '15~%~g' }
  },
  {
    key: 'dialog',
    title: '05  弹窗表格选择与穿梭框选择',
    note: '实际 VTable 只读列表，支持搜索、单选多选、移入移出、保存取消。',
    columns: [
      column(
        'popup',
        '弹窗表格单选',
        ({ table, row }) => new PopupSelectEditor(table, { required: true, props: personProps(row) }),
        220,
        true
      ),
      column(
        'popupMulti',
        '弹窗表格多选',
        ({ table, row }) => new PopupSelectEditor(table, { props: { ...personProps(row), mode: 'multiple' } }),
        280,
        true
      ),
      column(
        'transfer',
        '穿梭框选择',
        ({ table, row }) => new TransferSelectEditor(table, { props: personProps(row) }),
        320,
        true
      ),
      column(
        'transferRadio',
        '穿梭框单选',
        ({ table, row }) => new TransferSelectEditor(table, { props: { ...personProps(row), isRadio: true } }),
        220,
        true
      )
    ],
    sample: { popup: 'u1', popupMulti: ['u1', 'u2'], transfer: ['u2'], transferRadio: ['u2'] },
    latest: { popup: 'u3', popupMulti: ['u1', 'u4'], transfer: ['u1', 'u3', 'u4'], transferRadio: ['u4'] }
  }
];
type Group = (typeof groupDefinitions)[number];

function DemoTable({ group }: { group: Group }) {
  const ref = useRef<ListTable<Row>>();
  const [revision, setRevision] = useState(0);
  const [targetRow, setTargetRow] = useState(1);
  const [selectionMode, setSelectionMode] = useState('off');
  const rowSelection = useMemo(
    () =>
      selectionMode === 'default'
        ? true
        : selectionMode === 'color'
        ? { color: '#0068fa' }
        : selectionMode === 'drag'
        ? { dragOrder: true }
        : false,
    [selectionMode]
  );
  const [last, setLast] = useState<any>();
  const history = useMemo(() => new HistoryPlugin(), [revision]);
  const records = useMemo(
    () => [
      { id: 'normal', label: '普通', ...structuredClone(group.sample) },
      { id: 'latest', label: '最新值', ...structuredClone(group.sample), latestValue: structuredClone(group.latest) },
      { id: 'masked', label: '无权限', ...Object.fromEntries(Object.keys(group.sample).map(key => [key, '~#~'])) },
      ...(group.key === 'text'
        ? [
            {
              id: 'bottom',
              label: '底部行',
              ...structuredClone(group.sample),
              memo: '第一行：底部编辑\n第二行：向上自动调整\n第三行：测试换行'
            }
          ]
        : [])
    ],
    [group, revision]
  );
  const columns = useMemo(
    () => [{ field: 'label', title: '样例', width: 95 }, ...group.columns] as VTableColumn<Row>[],
    [group]
  );
  const onCreated = ({ tableInstance }: { tableInstance: ListTable<Row> }) => {
    ref.current = tableInstance;
    tableInstance.on('change_cell_value', e => setLast({ field: e.field, old: e.currentValue, new: e.changedValue }));
  };
  const edit = (col: number) => {
    const table = ref.current;
    if (!table || table.isReleased) return;
    col += table.leftRowSeriesNumberCount;
    table.selectCell(col, targetRow);
    table.startEditCell(col, targetRow);
  };
  return (
    <section
      style={{
        background: '#fff',
        border: '1px solid #dfe6ed',
        padding: '12px 16px',
        marginBottom: 12,
        borderRadius: 5
      }}
    >
      <div
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
      >
        <h2 style={{ fontSize: 16, margin: '0 0 6px' }}>{group.title}</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            size="small"
            onClick={() => {
              history.undo();
              setLast({ action: 'undo' });
            }}
          >
            撤销
          </Button>
          <Button
            size="small"
            onClick={() => {
              history.redo();
              setLast({ action: 'redo' });
            }}
          >
            重做
          </Button>
          <Button
            size="small"
            onClick={() => {
              ref.current?.cancelEditCell();
              setRevision(n => n + 1);
              setLast(null);
            }}
          >
            重置数据
          </Button>
        </div>
      </div>
      <p style={{ margin: '0 0 8px', fontSize: 12, color: '#64748b' }}>{group.note}</p>
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
        <select
          aria-label={group.title + ' 选择行'}
          value={targetRow}
          onChange={e => setTargetRow(Number(e.target.value))}
        >
          <option value={1}>普通行</option>
          <option value={2}>最新值行</option>
          <option value={3}>无权限行</option>
          {group.key === 'text' && <option value={4}>底部可编辑行</option>}
        </select>
        {group.key === 'text' && (
          <select aria-label="选择列" value={selectionMode} onChange={e => setSelectionMode(e.target.value)}>
            <option value="off">选择列：关闭</option>
            <option value="default">选择列：默认</option>
            <option value="color">选择列：自定义颜色</option>
            <option value="drag">选择列：拖拽排序</option>
          </select>
        )}
        {group.columns.map((col, i) => (
          <Button key={String(col.field)} size="small" onClick={() => edit(i + 1)}>
            编辑{String(col.title)}
          </Button>
        ))}
      </div>
      <div data-editor-demo={group.key} style={{ height: 172 }}>
        <OnChainVTable
          key={revision}
          rowKey="id"
          records={records}
          columns={columns}
          widthMode="adaptive"
          heightMode="autoHeight"
          rowSelection={group.key === 'text' ? rowSelection : false}
          defaultRowHeight={36}
          editStyle={{ latest: 'latestValue', saved: 'savedValue' }}
          mosaic={{ scope: 'value' }}
          keyboardOptions={{ copySelected: true, pasteValueToCell: true }}
          plugins={[history]}
          cellStyles={{ padding: [5, 8, 5, 8], fontSize: 13 }}
          theme={{
            defaultStyle: { borderColor: '#e4e8ef' },
            headerStyle: { bgColor: '#f0f4f8', color: '#44546a', fontSize: 12 },
            selectionStyle: { cellBorderColor: '#0068fa' }
          }}
          extra={{ onCreated }}
          style={{ height: '100%', width: '100%' }}
        />
      </div>
      <div data-last={group.key} style={{ fontSize: 12, color: '#435670', overflowWrap: 'anywhere', minHeight: 20 }}>
        最近编辑：{last ? JSON.stringify(last) : '尚未修改'}
      </div>
    </section>
  );
}

export default function EditorDemo() {
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#0068fa', fontSize: 13 } }}>
      <main style={{ padding: 16, overflow: 'auto', width: '100%', height: '100%', minHeight: 0 }}>
        <p style={{ margin: '0 0 12px', fontSize: 13 }}>
          双击任意数据单元格，或点击对应的“编辑”按钮。Esc 取消；点击外部提交。所有示例均使用 VTable 真实编辑器，不连接
          PLM 服务。
        </p>
        {groupDefinitions.map(group => (
          <DemoTable key={group.key} group={group} />
        ))}
      </main>
    </ConfigProvider>
  );
}

function RowSelectionDemoTable({ dragDemo = false }: { dragDemo?: boolean }) {
  const table = useRef<ListTable<Row>>();
  const [mode, setMode] = useState('default');
  const [dragOrder, setDragOrder] = useState(dragDemo);
  const [checked, setChecked] = useState<string[]>(['A001', 'A004']);
  const [order, setOrder] = useState<string[]>([]);
  const records = useMemo(
    () => [
      { id: 'A001', name: '结构件', quantity: 12, status: '普通已选', _vtable_rowSeries_number: { checked: true } },
      { id: 'A002', name: '电子件', quantity: 8, status: '普通未选' },
      { id: 'A003', name: '机械件', quantity: 5, status: '禁用未选', _vtable_rowSeries_number: { disable: true } },
      {
        id: 'A004',
        name: '电气件',
        quantity: 16,
        status: '禁用已选',
        _vtable_rowSeries_number: { checked: true, disable: true }
      },
      { id: 'A005', name: '标准件', quantity: 21, status: '普通未选' }
    ],
    []
  );
  const columns = useMemo(
    () =>
      [
        { field: 'id', title: '编号', width: 120, sort: true },
        { field: 'name', title: '名称', width: 180, editor: InputEditor.Name },
        { field: 'quantity', title: '数量', width: 120, sort: true, editor: NumberEditor.Name },
        { field: 'status', title: '初始状态', width: 200 }
      ] as VTableColumn<Row>[],
    []
  );
  const refreshChecked = () => {
    const instance = table.current;
    if (!instance || instance.isReleased) return;
    const values: string[] = [];
    const rowOrder: string[] = [];
    for (let row = instance.columnHeaderLevelCount; row < instance.rowCount; row++) {
      const id = instance.getCellRawRecord(0, row)?.id;
      rowOrder.push(id);
      if (instance.getCellCheckboxState(0, row) === true) values.push(id);
    }
    setChecked(values);
    setOrder(rowOrder);
  };
  const filter = (enabled: boolean) => {
    table.current?.updateFilterRules(enabled ? [{ filterKey: 'id', filteredValues: ['A002', 'A003', 'A004'] }] : []);
    refreshChecked();
  };
  const rowSelection =
    mode === 'off'
      ? false
      : mode === 'color'
      ? { dragOrder, color: '#167c55', disabledColor: '#9099a6', disabledSelectedColor: '#85c9a9' }
      : dragOrder
      ? { dragOrder }
      : true;
  return (
    <section style={{ padding: 16, background: '#fff', border: '1px solid #dfe6ed', marginBottom: 12 }}>
      <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>
        {dragDemo ? '02 行拖拽排序 · 默认开启' : '01 行选择列 · 四种状态'}
      </h2>
      <p>
        {dragDemo
          ? '拖住首列色块上下移动，单击色块仍可切换选择。已选状态随记录移动，禁用行不可拖拽。'
          : '点击首列色块切换多选，点击表头全选或取消；淡蓝整行背景持续显示。数据单元格仍可单独选择、复制及双击编辑。禁用行不可切换。'}
      </p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <select aria-label="选择列配置" value={mode} onChange={e => setMode(e.target.value)}>
          <option value="default">默认颜色</option>
          <option value="color">自定义颜色</option>
          <option value="off">关闭选择列</option>
        </select>
        <label>
          <input type="checkbox" checked={dragOrder} onChange={e => setDragOrder(e.target.checked)} /> 行拖拽排序
        </label>
        <Button size="small" onClick={() => filter(true)}>
          筛选 A002～A004
        </Button>
        <Button size="small" onClick={() => filter(false)}>
          清除筛选
        </Button>
      </div>
      <div data-row-selection-demo={dragDemo ? 'drag' : 'default'} style={{ height: 252 }}>
        <OnChainVTable
          key={mode + dragOrder}
          rowKey="id"
          records={records}
          columns={columns}
          rowSelection={rowSelection}
          widthMode="adaptive"
          defaultRowHeight={36}
          keyboardOptions={{ copySelected: true, pasteValueToCell: true }}
          theme={{ selectionStyle: { cellBorderColor: '#0068fa', cellBgColor: 'rgba(0,104,250,0.12)' } }}
          extra={{
            onCreated: ({ tableInstance }) => {
              table.current = tableInstance;
              tableInstance.on('checkbox_state_change', refreshChecked);
              tableInstance.on('change_header_position', refreshChecked);
              refreshChecked();
            }
          }}
          style={{ height: '100%', width: '100%' }}
        />
      </div>
      <p data-row-selection-count>当前可见已选编号：{checked.join('、') || '无'}</p>
      {dragDemo && <p data-row-selection-order>当前行顺序：{order.join(' → ')}</p>}
    </section>
  );
}

export function RowSelectionDemo() {
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#0068fa', fontSize: 13 } }}>
      <main style={{ padding: 16, width: '100%', height: '100%', minHeight: 0, overflow: 'auto' }}>
        <RowSelectionDemoTable />
        <RowSelectionDemoTable dragDemo />
        <DemoTable group={groupDefinitions.find(group => group.key === 'dialog')!} />
      </main>
    </ConfigProvider>
  );
}
