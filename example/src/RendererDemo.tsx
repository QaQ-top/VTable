import React, { useMemo, useState } from 'react';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import OnChainVTable from './table';
import { Badge, HighlightText, Icon, Image, Link, StatusDot, Tag, Thumbnail } from './component';
import { InputEditor, SelectEditor } from './table/editor';
import type { OnChainVTableProps, VTableColumn } from './table/types';

type Row = Record<string, any>;
type Column = VTableColumn<Row>;
const iconfont =
  'data:text/plain,' +
  encodeURIComponent(
    '<symbol id="icon-document" viewBox="0 0 1024 1024"><path d="M180 80H650L850 280V950H180Z M650 80V280H850 M280 440H750V475H280Z M280 560H750V595H280Z M280 680H640V715H280Z" fill="#0563b2"/></symbol><symbol id="icon-user" viewBox="0 0 1024 1024"><path d="M512 70A220 220 0 1 0 512 510A220 220 0 1 0 512 70M140 950Q140 520 512 520Q884 520 884 950Z" fill="#fca400"/></symbol>'
  );
function pic(i: number) {
  const colors = ['#7893a8', '#6da19f', '#b39b79'];
  return (
    'data:image/svg+xml;base64,' +
    btoa(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#f1f4f6"/><path d="M20 42 60 17 100 42 60 67Z" fill="' +
        colors[i] +
        '"/><path d="M20 42v38l40 25V67Z" fill="#6e8091"/><path d="M100 42v38l-40 25V67Z" fill="#b4c1cb"/><ellipse cx="60" cy="42" rx="15" ry="8" fill="#f1f4f6"/><path d="M60 67v38M100 42 60 67 20 42" fill="none" stroke="#56677a"/></svg>'
    )
  );
}
const rows: Row[] = [
  {
    id: 'r1',
    code: 'P000001',
    name: '高精度结构件',
    owner: '张三',
    version: '草稿',
    category: '机械件',
    date: '2026-12-29 10:00:00',
    composite: '12.5千克',
    image: pic(0),
    thumbnail: pic(0),
    status: '草稿',
    workflow: '部门审批',
    risk: '高风险',
    health: '健康',
    checkout: '已签出',
    priority: 'H',
    mpn: 'MPN-001 - 制造商 A',
    progress: 35,
    current: 25,
    size: 459800,
    hours: 8,
    occupancy: 42.5,
    budget: 13580.5,
    actual: 12530,
    variance: 1050.5,
    description: '高精度结构件，表面处理与尺寸公差按技术文件执行；这里是较长的文本，悬浮查看完整说明。'
  },
  {
    id: 'r2',
    code: 'P000002',
    name: '电子控制模块',
    owner: '李四',
    version: 'A.2',
    category: '电子件',
    date: '2026-12-30 14:30:00',
    composite: '8千克',
    image: pic(1),
    thumbnail: pic(1),
    status: '审核中',
    workflow: '会签',
    risk: '中风险',
    health: '预警',
    checkout: '未签出',
    priority: 'M',
    mpn: 'MPN-002 - 制造商 B',
    progress: 70,
    current: 65,
    size: 24326963,
    hours: 16.5,
    occupancy: 75,
    budget: 22500,
    actual: 23000,
    variance: -500,
    description: '电子控制模块，含电路板与连接件，满足测试要求。'
  },
  {
    id: 'r3',
    code: 'P000003',
    name: '精密装配支架',
    owner: '王五',
    version: 'B.1',
    category: '机械件',
    date: '2026-12-31 08:00:00',
    composite: '3千克',
    image: pic(2),
    thumbnail: pic(2),
    status: '已发布',
    workflow: '完成',
    risk: '紧急',
    health: '延期',
    checkout: '已签出',
    priority: 'U',
    mpn: 'MPN-003 - 制造商 C',
    progress: 100,
    current: 100,
    size: 0,
    hours: 0,
    occupancy: 0,
    budget: 5200,
    actual: 5200,
    variance: 0,
    description: '精密装配支架，已完成发布。'
  },
  {
    id: 'r4',
    code: '~#~',
    name: '~#~',
    owner: '~#~',
    version: '~#~',
    category: '~#~',
    date: '~#~',
    composite: '~#~',
    image: '~#~',
    thumbnail: '~#~',
    status: '~#~',
    workflow: '~#~',
    risk: '~#~',
    health: '~#~',
    checkout: '~#~',
    priority: '~#~',
    mpn: '~#~',
    description: '~#~'
  }
];
const stateColors: Record<string, string> = {
  草稿: '#999999',
  审核中: '#fca400',
  已发布: '#44b84a',
  部门审批: '#0563b2',
  会签: '#57c5a4',
  完成: '#57c5a4',
  高风险: '#ffa705',
  中风险: '#0563b2',
  紧急: '#db321c',
  H: '#ffa705',
  M: '#0563b2',
  U: '#db321c',
  L: '#d0d0d0'
};
const healthColors: Record<string, string> = { 健康: '#1b8413', 预警: '#fca400', 延期: '#eb5d52', 失效: '#d0d0d0' };
const counts: Record<string, number> = { 'MPN-001 - 制造商 A': 3, 'MPN-002 - 制造商 B': 12, 'MPN-003 - 制造商 C': 1 };
const display = (v: any) => String(v ?? '');
const column = (field: string, title: string, width: number, render?: Column['render']): Column => ({
  field,
  title,
  width,
  ...(render ? { render } : {})
});
const tagColumn = (field: string, title: string, width: number) =>
  column(field, title, width, (_, cellInfo) => ({
    rootContainer: (
      <Tag
        attribute={{
          cellInfo,
          color: v => stateColors[display(v)] ?? '#999999',
          size: field === 'risk' ? 'compact' : field === 'priority' ? 'square' : 'default',
          fontSize: field === 'risk' || field === 'priority' ? 10 : 12
        }}
      />
    ),
    renderDefault: false
  }));
const dotColumn = (field: string, title: string, width: number, color: (v: any) => string | undefined, size?: number) =>
  column(field, title, width, (_, cellInfo) => ({
    rootContainer: <StatusDot attribute={{ cellInfo, color, size }} />,
    renderDefault: false
  }));
const healthColumn = dotColumn('health', '健康状态点', 110, v => healthColors[display(v)]);
const checkoutColumn = dotColumn('checkout', '签出状态', 110, v => (v === '已签出' ? '#fca400' : undefined), 8);
const statusEditor =
  (options: string[]): Column['editor'] =>
  ({ table }) =>
    new SelectEditor(table, {
      required: false,
      props: { options: options.map(value => ({ value, label: value })), allowClear: true }
    });
const badgeColumn = column('mpn', '制造商部件 Badge', 245, (_, cellInfo) => ({
  rootContainer: <Badge attribute={{ cellInfo, count: v => counts[display(v)] ?? 0 }} />,
  renderDefault: false
}));
const badgeVariantRows: Row[] = [
  { id: 'badge-cn', variant: '中文徽标', label: '精密装配支架' },
  { id: 'badge-en', variant: '英文徽标', label: '标准紧固件' },
  { id: 'badge-overflow', variant: '数值溢出', label: '制造商部件 A' },
  { id: 'badge-zero', variant: '零值隐藏', label: '制造商部件 B' },
  { id: 'badge-zero-visible', variant: '零值显示', label: '制造商部件 C' }
];
const badgeVariants: Record<string, number | string> = {
  精密装配支架: '推荐',
  标准紧固件: 'New',
  '制造商部件 A': 120,
  '制造商部件 B': 0,
  '制造商部件 C': 0
};
const badgeVariantColumns = [
  column('variant', '类型', 200),
  column('label', '徽标（可拖窄测试）', 280, (_, cellInfo) => ({
    rootContainer: (
      <Badge
        attribute={{
          cellInfo,
          count: v => badgeVariants[display(v)] ?? 0,
          showZero: cellInfo.value === '制造商部件 C'
        }}
      />
    ),
    renderDefault: false
  }))
];
const imageColumn = column('image', '普通图片 (60px)', 145, (_, cellInfo) => ({
  rootContainer: <Image attribute={{ cellInfo }} />,
  renderDefault: false
}));
const thumbColumn = column('thumbnail', 'Thumbnail (120px)', 160, (_, cellInfo) => ({
  rootContainer: <Thumbnail attribute={{ cellInfo }} />,
  renderDefault: false
}));
const bytes = (n: number) => {
  if (n === 0) return '0B';
  const [div, unit] =
    n < 0.1 * 1024
      ? [1, 'B']
      : n < 0.1 * 1024 ** 2
        ? [1024, 'KB']
        : n < 0.1 * 1024 ** 3
          ? [1024 ** 2, 'MB']
          : [1024 ** 3, 'GB'];
  return (n / div).toFixed(2).replace(/\.00$/, '') + unit;
};
const money = (n: number) => n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numberColumns: Column[] = [
  {
    ...column('progress', '计划进度 Progress', 210),
    cellType: 'progressbar',
    min: 0,
    max: 100,
    style: ({ dataValue }) => ({
      color: Number(dataValue) >= 100 ? '#52c41a' : undefined,
      barColor: '#0563b2',
      barCornerRadius: 4,
      showBar: true,
      barBgColor: '#eee'
    }),
    fieldFormat: r => r.progress + '%'
  } as Column,
  { ...column('current', '当前进度', 125), fieldFormat: r => r.current + '%' },
  { ...column('size', '文件大小', 125), fieldFormat: r => bytes(r.size) },
  { ...column('hours', '实际工时', 120), fieldFormat: r => r.hours + 'h' },
  { ...column('occupancy', '资源占比', 130), fieldFormat: r => r.occupancy + '%' },
  { ...column('budget', '预算费用', 150), fieldFormat: r => money(r.budget) },
  { ...column('actual', '实际费用', 150), fieldFormat: r => money(r.actual) },
  {
    ...column('variance', '偏差费用', 150),
    fieldFormat: r => money(r.variance),
    style: ({ dataValue }) => ({ color: Number(dataValue) < 0 ? '#eb5d52' : undefined })
  }
];
const editRows: Row[] = [
  {
    id: 'm1',
    kind: '普通记录',
    name: '样机面板',
    qty: 12,
    status: '草稿',
    health: '健康',
    checkout: '已签出',
    image: pic(0),
    mpn: 'MPN-001 - 制造商 A'
  },
  {
    id: 'm2',
    kind: '缓存编辑',
    name: '样机面板',
    qty: 12,
    status: '草稿',
    image: pic(0),
    mpn: 'MPN-001 - 制造商 A',
    health: '健康',
    checkout: '已签出',
    latestValue: {
      name: '精密样机面板',
      qty: 18,
      status: '审核中',
      health: '预警',
      checkout: '未签出',
      image: pic(1),
      mpn: 'MPN-002 - 制造商 B'
    }
  },
  {
    id: 'm3',
    kind: '流程变更',
    name: '控制模块',
    qty: 5,
    status: '审核中',
    image: pic(1),
    mpn: 'MPN-002 - 制造商 B',
    health: '预警',
    checkout: '未签出',
    savedValue: {
      name: '控制模块 V2',
      qty: 8,
      status: '已发布',
      health: '延期',
      checkout: '已签出',
      image: pic(2),
      mpn: 'MPN-003 - 制造商 C'
    }
  },
  {
    id: 'm4',
    kind: '新增值',
    name: '',
    qty: null,
    status: '',
    image: '',
    mpn: '',
    health: '',
    checkout: '',
    latestValue: {
      name: '装配基座',
      qty: 3,
      status: '草稿',
      health: '健康',
      checkout: '已签出',
      image: pic(0),
      mpn: 'MPN-001 - 制造商 A'
    }
  },
  {
    id: 'm5',
    kind: '删除值',
    name: '废弃支架',
    qty: 1,
    status: '草稿',
    image: pic(2),
    mpn: 'MPN-003 - 制造商 C',
    health: '延期',
    checkout: '已签出',
    latestValue: { name: null, qty: null, status: null, health: null, checkout: null, image: null, mpn: null }
  },
  {
    id: 'm6',
    kind: '权限屏蔽',
    name: '~#~',
    qty: '~#~',
    status: '~#~',
    health: '~#~',
    checkout: '~#~',
    image: '~#~',
    mpn: '~#~'
  },
  {
    id: 'm7',
    kind: '新值可见 / 旧值屏蔽',
    name: '~#~',
    status: '~#~',
    image: '~#~',
    mpn: '~#~',
    health: '~#~',
    checkout: '~#~',
    latestValue: {
      name: '授权可见',
      status: '已发布',
      health: '失效',
      checkout: '已签出',
      image: pic(2),
      mpn: 'MPN-003 - 制造商 C'
    }
  }
];
const treeRows: Row[] = [
  {
    id: 'p',
    name: '样机总成',
    seq: '1',
    qty: 1,
    status: '已发布',
    children: [
      { id: 'c1', name: '机械子件', seq: '1.1', qty: 2, status: '审核中', checked: true },
      { id: 'c2', name: '电子子件（禁用选中）', seq: '1.2', qty: 4, status: '草稿', disabled: true }
    ]
  },
  { id: 'r', name: '独立部件', seq: '2', qty: 6, status: '草稿' }
];
const customStyleColumns: Column[] = [
  column('status', '自定义 Tag', 150, (_, cellInfo) => ({
    rootContainer: <Tag attribute={{ cellInfo, color: v => v === '已发布' ? '#dcfce7' : '#ede9fe',
      textColor: v => v === '已发布' ? '#166534' : '#6d28d9', borderColor: '#a78bfa',
      borderWidth: 1, borderRadius: 10, padding: [4, 9], textStyle: { fontWeight: 'bold' },
      icon: 'circle', iconSize: 7, gap: 5, align: 'center' }} />,
    renderDefault: false
  })),
  column('mpn', '自定义 Badge', 220, (_, cellInfo) => ({
    rootContainer: <Badge attribute={{ cellInfo, count: v => counts[display(v)] ?? 0, maxCount: 9,
      backgroundColor: '#fce7f3', color: '#9d174d', borderColor: '#f472b6', borderRadius: 4,
      padding: [2, 5], gap: 5, textStyle: { fontWeight: 'bold' } }} />,
    renderDefault: false
  })),
  column('health', '自定义状态点', 110, (_, cellInfo) => ({
    rootContainer: <StatusDot attribute={{ cellInfo, color: 'transparent',
      borderColor: v => healthColors[display(v)] ?? '#999', borderWidth: 2, size: 15, align: 'center' }} />,
    renderDefault: false
  })),
  column('image', '自定义图片', 125, (_, cellInfo) => ({
    rootContainer: <Image attribute={{ cellInfo, width: 38, height: 32, borderColor: '#7c3aed',
      borderWidth: 2, borderRadius: 6, preview: { width: 100, height: 80 }, align: 'center' }} />,
    renderDefault: false
  })),
  column('name', '自定义高亮', 200, (_, cellInfo) => ({
    rootContainer: <HighlightText attribute={{ cellInfo, keywords: v => [String(v).slice(0, 2)],
      color: '#7c3aed', highlightStyle: { fontWeight: 'bold', fontSize: 15 } }} />,
    renderDefault: false
  })),
  {
    ...numberColumns[0], title: '自定义进度条',
    style: { barColor: '#7c3aed', barBgColor: '#ede9fe', barHeight: 10, barCornerRadius: 5 }
  }
];
const sectionTheme: OnChainVTableProps<Row>['theme'] = {
  defaultStyle: { borderColor: '#e4e8ef' },
  headerStyle: { bgColor: '#f0f4f8', color: '#44546a', fontSize: 12 }
};
function DemoTable({
  id,
  title,
  note,
  columns,
  records,
  height = 190,
  extra = {}
}: {
  id: string;
  title: string;
  note: string;
  columns: Column[];
  records: Row[];
  height?: number;
  extra?: Partial<OnChainVTableProps<Row>>;
}) {
  return (
    <section
      style={{
        background: '#fff',
        border: '1px solid #dfe6ed',
        padding: '12px 16px',
        marginBottom: 12,
        borderRadius: 5
      }}
      data-render-demo={id}
    >
      <h2 style={{ fontSize: 16, margin: '0 0 6px' }}>{title}</h2>
      <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 8px' }}>{note}</p>
      <div style={{ height }}>
        <OnChainVTable
          rowKey="id"
          columns={columns}
          records={records}
          widthMode="adaptive"
          defaultRowHeight={36}
          cellStyles={{ padding: [5, 8, 5, 8], fontSize: 13 }}
          theme={sectionTheme}
          keyboardOptions={{ copySelected: true }}
          tooltip={{}}
          iconfont={iconfont}
          {...extra}
        />
      </div>
    </section>
  );
}
export default function RendererDemo() {
  const [keyword, setKeyword] = useState('结构件');
  const [clicked, setClicked] = useState('尚未点击');
  const textColumns = useMemo(() => {
    const link = (field: string, title: string, width: number, icon: string) =>
      column(field, title, width, ({ VGroup }, cellInfo) => {
        const rect = cellInfo.rect;
        const inner = rect ? { ...rect, width: Math.max(0, rect.width - 22), right: rect.right - 22 } : rect;
        return {
          rootContainer: (
            <VGroup attribute={{ width: rect?.width, height: rect?.height, clip: true }}>
              <VGroup attribute={{ x: 8, y: Math.max(0, (rect?.height ?? 36) - 16) / 2 }}>
                <Icon attribute={{ type: icon, iconfont, size: 16 }} />
              </VGroup>
              <VGroup attribute={{ x: 22 }}>
                <Link
                  attribute={{
                    cellInfo: { ...cellInfo, rect: inner },
                    onClick: () => setClicked(display(cellInfo.value))
                  }}
                />
              </VGroup>
            </VGroup>
          ),
          renderDefault: false
        };
      });
    return [
      link('code', '编号 / Link + Icon', 190, 'document'),
      column('name', '名称 / Text', 200),
      link('owner', '负责人 / Link + Icon', 155, 'user'),
      column('version', '版本', 130),
      column('category', '列表名称', 125),
      column('date', '日期时间', 190),
      column('composite', '复合数字', 130)
    ];
  }, []);
  const highlightColumns = useMemo(
    () => [
      column('code', '编号', 150),
      column('name', '关键词高亮', 220, (_, cellInfo) => ({
        rootContainer: <HighlightText attribute={{ cellInfo, keywords: [keyword, '模块'] }} />,
        renderDefault: false
      })),
      column('description', '超长说明（悬浮）', 320, (_, cellInfo) => ({
        rootContainer: <HighlightText attribute={{ cellInfo, keywords: [keyword] }} />,
        renderDefault: false
      })),
      column('owner', '权限屏蔽', 140)
    ],
    [keyword]
  );
  const editColumns = useMemo(
    () => [
      column('kind', '数据状态', 185),
      {
        ...column('name', '名称 / HighlightText', 245, (_, cellInfo) => ({
          rootContainer: <HighlightText attribute={{ cellInfo, keywords: ['样机', '模块'] }} />,
          renderDefault: false
        })),
        editor: InputEditor.Name
      },
      column('qty', '数量', 120),
      tagColumn('status', 'Tag', 140),
      { ...healthColumn, editor: statusEditor(Object.keys(healthColors)) },
      { ...checkoutColumn, editor: statusEditor(['已签出', '未签出']) },
      imageColumn,
      badgeColumn
    ],
    []
  );
  const stateColumns = useMemo(
    () => [
      imageColumn,
      thumbColumn,
      tagColumn('status', '生命周期 Tag', 150),
      tagColumn('workflow', '工作流节点 Tag', 160),
      tagColumn('risk', '风险等级', 120),
      healthColumn,
      checkoutColumn,
      tagColumn('priority', '优先级', 90),
      badgeColumn
    ],
    []
  );
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#0068fa', fontSize: 13 } }}>
      <main style={{ padding: 16, width: '100%', height: '100%', minHeight: 0, overflow: 'auto' }}>
        <p style={{ fontSize: 13, margin: '0 0 12px' }}>
          全部使用 VTable Canvas
          渲染，仅悬浮图片与文字提示时挂载一个共享浮层。业务数据为本地模拟，支持选中复制。最近点击：
          <b data-render-click>{clicked}</b>
        </p>
        <DemoTable
          id="text"
          title="01 普通文本 / 图标链接 / 数据格式"
          note="已有 Cell、Link、Icon；常规字段由 VTable 原生文本渲染。"
          columns={textColumns}
          records={rows}
        />
        <DemoTable
          id="state"
          title="02 图片 / 缩略图 / 标签 / 状态 / 徽标"
          note="悬浮图片预览 60×60，缩略图 120×120；支持单图 PNG、多个单元格图文复制。Tag、Badge、状态点均为 Canvas。"
          columns={stateColumns}
          records={rows}
        />
        <DemoTable
          id="badge-variants"
          title="02b 徽标文字、数值溢出及复制"
          note="数字和中文、英文文字均可作为徽标；复制格式为正文 (徽标)。"
          columns={badgeVariantColumns}
          records={badgeVariantRows}
          height={220}
        />
        <DemoTable
          id="number"
          title="03 进度条 / 数值格式化"
          note="复用原生 progressbar 和 fieldFormat，原始数值保持不变。"
          columns={numberColumns}
          records={rows.slice(0, 3)}
          height={158}
        />
        <label style={{ display: 'block', marginBottom: 8 }}>
          搜索关键词：
          <input aria-label="搜索关键词" value={keyword} onChange={e => setKeyword(e.target.value)} />
        </label>
        <DemoTable
          id="highlight"
          title="04 HighlightText / Tooltip / Mosaic"
          note="关键词局部高亮，超长文本悬浮提示，权限标记不暴露。"
          columns={highlightColumns}
          records={rows}
        />
        <DemoTable
          id="edit"
          title="05 EditStyle / Mosaic / 新旧值对比"
          note="新增、删除、缓存值、流程值、历史值屏蔽；双击名称或状态点可编辑（实际 PLM 编辑权限由业务层决定）。"
          columns={editColumns}
          records={editRows}
          height={430}
          extra={{
            editStyle: { latest: 'latestValue', saved: 'savedValue' },
            mosaic: { scope: 'value' },
            heightMode: 'autoHeight'
          }}
        />
        <DemoTable
          id="tree"
          title="06 行选择色块 / 树形展开 / 序号"
          note="机械子件默认勾选；单击序号 1.1 后悬浮 1.2，比较已选行、交叠单元格和整行悬浮；禁用行仍可悬浮。"
          columns={[
            { ...column('name', '物料名称（树）', 350), tree: true },
            column('seq', '序号', 120),
            column('qty', '数量', 130),
            tagColumn('status', '状态', 180)
          ]}
          records={treeRows}
          extra={{
            hierarchyExpandLevel: 2,
            rowSelection: {
              getCheckboxProps: (record: any) => ({ checked: !!record?.checked, disabled: !!record?.disabled })
            }
          }}
        />
        <DemoTable
          id="custom-style"
          title="07 自定义渲染与主题（对照以上默认样式）"
          note="自定义行选中紫色、单元格粉色、重叠浅紫与悬浮浅黄；Tag、Badge、图像及进度条分别指定样式。"
          columns={customStyleColumns}
          records={rows.slice(0, 3)}
          height={205}
          extra={{
            defaultRowHeight: 44,
            theme: {
              ...sectionTheme,
              bodyStyle: { hover: { cellBgColor: '#fff4d6', inlineRowBgColor: '#fff4d6' } },
              selectionStyle: { cellBorderColor: '#ad1457', cellBgColor: '#fce7f3' }
            },
            rowSelection: {
              color: '#7c3aed', selectedRowBgColor: '#ede9fe', selectedCellBgColor: '#e9c5f8',
              getCheckboxProps: (record: Row) => ({ checked: record.id === 'r2' })
            }
          }}
        />
      </main>
    </ConfigProvider>
  );
}
