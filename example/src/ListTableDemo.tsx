import React, { useEffect, useRef } from 'react';
import * as VTable from '@visactor/vtable';

/**
 * ListTableDemo.tsx
 *
 * 基础 ListTable 使用示例。演示：
 *   - records 数据
 *   - columns 定义（field / title / width / sort）
 *   - 不同 cellType（默认文本 + progressbar 进度条）
 *   - 排序功能
 *   - 控制台可访问 window.listTableInstance
 */

const DEPARTMENTS = ['研发', '产品', '设计', '运营', '市场', '销售'];

// 生成 20 条模拟数据
const generateRecords = () =>
  Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    name: `用户${i + 1}`,
    age: 20 + (i % 30),
    email: `user${i + 1}@example.com`,
    city: ['北京', '上海', '深圳', '杭州', '成都'][i % 5],
    department: DEPARTMENTS[i % DEPARTMENTS.length],
    score: Math.floor(Math.random() * 100)
  }));

const columns: VTable.ColumnsDefine = [
  { field: 'id', title: 'ID', width: 70, sort: true },
  { field: 'name', title: '姓名', width: 110 },
  { field: 'age', title: '年龄', width: 90, sort: true },
  { field: 'email', title: '邮箱', width: 220 },
  { field: 'city', title: '城市', width: 100 },
  { field: 'department', title: '部门', width: 110 },
  {
    field: 'score',
    title: '评分',
    width: 200,
    sort: true,
    cellType: 'progressbar',
    style: {
      barColor: '#52c41a',
      barBgColor: '#f0f0f0',
      barHeight: 14,
      barBottom: 28
    }
  }
];

const ListTableDemo: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const records = generateRecords();

    const tableInstance = new VTable.ListTable(containerRef.current, {
      records,
      columns,
      defaultRowHeight: 36,
      defaultHeaderRowHeight: 40,
      showHeader: true,
      autoFillWidth: true
    });

    tableRef.current = tableInstance;
    // 暴露到 window 方便控制台调试
    (window as any).listTableInstance = tableInstance;
    // eslint-disable-next-line no-console
    console.info(
      '[Info] ListTable 已初始化，%d 条数据，%d 列。可在控制台输入 window.listTableInstance 访问。',
      records.length,
      columns.length
    );

    return () => {
      try {
        tableInstance.release?.();
      } catch {
        // vrender release throws on unmount; ignore.
      }
      tableRef.current = null;
    };
  }, []);

  return (
    <div className="demo-page list-table-demo">
      <div className="demo-content">
        <div ref={containerRef} className="table-container" />

        <aside className="info-panel">
          <h2>基础 ListTable 用法</h2>
          <p className="info-desc">
            本页展示 vtable 核心 <code>ListTable</code> 的最小使用方式：20 条数据、7 列，
            包含普通文本列、排序、<code>progressbar</code> 单元格类型等基础功能。
          </p>

          <h3>核心 API</h3>
          <pre>
{`import * as VTable from '@visactor/vtable';

new VTable.ListTable(container, {
  records,
  columns,
  height: 460,
  sort: true,
  autoFillWidth: true
});`}
          </pre>

          <h3>数据说明</h3>
          <ul>
            <li><strong>ID / 年龄 / 评分</strong>：可点击表头排序</li>
            <li><strong>评分</strong>：使用 <code>progressbar</code> cellType</li>
            <li><strong>邮箱</strong>：默认文本，可双击进入编辑</li>
          </ul>

          <h3>控制台调试</h3>
          <ul>
            <li><code>window.listTableInstance</code> - 访问表格实例</li>
            <li><code>listTableInstance.getRecords()</code> - 获取当前数据</li>
            <li><code>listTableInstance.selectedCell</code> - 当前选中单元格</li>
          </ul>

          <h3>关键源代码</h3>
          <ul>
            <li>
              <code>packages/vtable/src/ListTable.ts</code> → ListTable 入口
            </li>
            <li>
              <code>packages/vtable/examples/list/list-autoFillWidth.ts</code> → 类似最小示例
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
};

export default ListTableDemo;