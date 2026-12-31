import React, { useState } from 'react';
import SheetBugDemo from './SheetBugDemo';
import ListTableDemo from './ListTableDemo';
import EditorDemo, { RowSelectionDemo } from './EditorDemo';
import RendererDemo from './RendererDemo';
import './App.css';

/**
 * App.tsx - 顶层容器
 *
 * 通过顶部 Tab 在两个独立页面之间切换：
 *   - SheetBugDemo：vtable-sheet 删除行后公式引用 bug 调试
 *   - ListTableDemo：基础 ListTable 使用示例
 *
 * 每个 demo 是独立的 React 组件，挂载在不同的 DOM 容器里，避免实例冲突。
 */

type TabKey = 'sheet-bug' | 'list-table' | 'editors' | 'row-selection' | 'renderers';

interface TabInfo {
  key: TabKey;
  label: string;
  desc: string;
}

const TABS: TabInfo[] = [
  { key: 'renderers', label: '完整渲染组件示例', desc: 'PLM 14 类渲染能力与 VTable Canvas 组件' },
  { key: 'row-selection', label: '行选择色块示例', desc: '行选择色块、整行高亮及人员弹窗与穿梭框' },
  { key: 'editors', label: '完整编辑器示例', desc: '真实 VTable 编辑器、最新值、马赛克及按行配置' },
  {
    key: 'list-table',
    label: '基础 ListTable 示例',
    desc: '常规列表表格的最小使用方式'
  },
  {
    key: 'sheet-bug',
    label: 'vtable-sheet Bug 调试',
    desc: '删除行后公式引用未正确更新'
  }
];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>(() => (() => { const demo = new URLSearchParams(location.search).get('demo'); return demo === 'editors' || demo === 'row-selection' || demo === 'renderers' ? demo : 'list-table'; })());
  const activeTabInfo = TABS.find(t => t.key === activeTab)!;

  return (
    <div className="app">
      <header className="app-header">
        <h1>vtable / vtable-sheet 调试与使用示例</h1>
        <nav className="tab-nav">
          {TABS.map(tab => (
            <button
              key={tab.key}
              className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="tab-desc">{activeTabInfo.desc}</div>
      </header>

      <main className="app-main">
        {activeTab === 'sheet-bug' && <SheetBugDemo />}
        {activeTab === 'list-table' && <ListTableDemo />}
        {activeTab === 'editors' && <EditorDemo />}
        {activeTab === 'renderers' && <RendererDemo />}
        {activeTab === 'row-selection' && <RowSelectionDemo />}
      </main>
    </div>
  );
};

export default App;