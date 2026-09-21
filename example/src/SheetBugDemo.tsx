import React, { useEffect, useRef, useState, useCallback } from 'react';
import { VTableSheet } from '@visactor/vtable-sheet';

/**
 * SheetBugDemo.tsx
 *
 * vtable-sheet 删除行后公式引用 bug 调试示例。展示如何：
 *   1. 在 React 中挂载 vtable-sheet
 *   2. 通过 formulaManager 写入初始公式
 *   3. 触发行删除
 *   4. 对比当前 D 列公式状态与期望行为
 *
 * Bug 描述（详见 test_debug_output.txt）：
 *   - 删除 row=1 后，引用被删行的公式应该变成 =SUM(#REF!)
 *   - 其他公式应该跟着行号位移（例如原 =SUM(A3:C3) → =SUM(A2:C2)）
 *   - 当前实际：公式保持不变，未更新也未位移
 *
 * 关键源代码位置：
 *   - packages/vtable-sheet/src/formula/formula-engine.ts → adjustFormulaReference (行 2756 附近)
 */

interface LogLine {
  kind: 'info' | 'current' | 'expected' | 'error';
  text: string;
}

const SheetBugDemo: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<any>(null);
  const [logs, setLogs] = useState<LogLine[]>([]);

  const appendLog = useCallback((line: LogLine) => {
    setLogs(prev => [...prev, line]);
    const tag =
      line.kind === 'current'
        ? '[Current]'
        : line.kind === 'expected'
        ? '[Expected]'
        : line.kind === 'error'
        ? '[Error]'
        : '[Info]';
    // eslint-disable-next-line no-console
    console.log(`${tag} ${line.text}`);
  }, []);

  // 初始化 vtable-sheet + 写入初始公式
  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    // 清理可能存在的旧实例
    if (sheetRef.current) {
      try {
        sheetRef.current.release?.();
      } catch (e) {
        // ignore: vrender's release can throw under React StrictMode double-unmount.
        // The bug we are debugging happens on initial render, so this is non-fatal.
        // eslint-disable-next-line no-console
        console.warn('[SheetBugDemo] release of stale instance failed:', e);
      }
      sheetRef.current = null;
    }

    const sheet = new VTableSheet(containerRef.current, {
      showFormulaBar: true,
      showSheetTab: false,
      defaultRowHeight: 32,
      defaultColWidth: 100,
      sheets: [
        {
          sheetKey: 'sheet1',
          sheetTitle: 'Formula Row Delete Ref',
          rowCount: 10,
          columnCount: 5,
          columns: [
            { title: 'A', field: 'a', width: 80 },
            { title: 'B', field: 'b', width: 80 },
            { title: 'C', field: 'c', width: 80 },
            { title: 'D (公式列)', field: 'd', width: 160 }
          ],
          data: [
            [1, 2, 3, null],
            [4, 5, 6, null],
            [7, 8, 9, null],
            [10, 11, 12, null]
          ],
          active: true
        }
      ]
    });

    sheetRef.current = sheet;
    (window as any).sheetInstance = sheet;

    // 写入初始公式
    writeInitialFormulas(sheet);

    appendLog({ kind: 'info', text: '表格已初始化，D 列写入初始公式' });

    return () => {
      try {
        sheet.release?.();
      } catch (e) {
        // ignore: see comment above
        // eslint-disable-next-line no-console
        console.warn('[SheetBugDemo] release failed:', e);
      }
      sheetRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * 在 D 列写入公式。注意 row 参数 1-based（含表头），与 Excel 行号一致。
   */
  const writeInitialFormulas = (sheet: any) => {
    const mgr = sheet.formulaManager;
    if (!mgr) {
      appendLog({ kind: 'error', text: 'formulaManager 不可用' });
      return;
    }
    mgr.setCellContent({ sheet: 'sheet1', row: 1, col: 3 }, '=SUM(A2:C2)');
    mgr.setCellContent({ sheet: 'sheet1', row: 2, col: 3 }, '=SUM(A3:C3)');
    mgr.setCellContent({ sheet: 'sheet1', row: 3, col: 3 }, '=SUM(A4:C4)');
  };

  const handleReset = () => {
    if (!sheetRef.current) return;
    writeInitialFormulas(sheetRef.current);
    appendLog({ kind: 'info', text: '已重置 D 列初始公式' });
  };

  const handleDeleteRow = () => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const workSheet = sheet.getActiveSheet?.();
    const tableInstance: any = workSheet?.tableInstance;
    if (!tableInstance) {
      appendLog({ kind: 'error', text: 'tableInstance 不可用' });
      return;
    }
    if (typeof tableInstance.deleteRecords === 'function') {
      tableInstance.deleteRecords([0]);
      appendLog({ kind: 'info', text: '已触发删除 row=1（数据第一行）' });
    } else if (typeof tableInstance.deleteRow === 'function') {
      tableInstance.deleteRow(0);
      appendLog({ kind: 'info', text: '已触发删除 row=1（数据第一行）' });
    } else {
      appendLog({
        kind: 'error',
        text: `找不到 deleteRecords/deleteRow，可用方法: ${Object.keys(tableInstance).join(', ')}`
      });
    }
  };

  const handleDumpState = () => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const mgr: any = sheet.formulaManager;
    if (!mgr) {
      appendLog({ kind: 'error', text: 'formulaManager 不可用' });
      return;
    }

    const lines: string[] = ['Current behavior:'];
    for (let row = 1; row <= 4; row++) {
      const formula = mgr.getCellFormula?.({ sheet: 'sheet1', row, col: 3 });
      const value = mgr.getCellValue?.({ sheet: 'sheet1', row, col: 3 });
      const hasFormula = formula != null && formula !== '';
      const valueStr = value?.error ? `#ERROR! (${value.error})` : JSON.stringify(value?.value);
      lines.push(
        `- D${row + 1} (row=${row}): has formula: ${hasFormula}, direct: ${JSON.stringify(formula)}` +
          `, value: ${valueStr}`
      );
    }
    lines.forEach(text => appendLog({ kind: 'current', text }));
  };

  const handleShowExpected = () => {
    const lines: string[] = [
      'Expected behavior after deleting row=1:',
      '- D2 (was D2): =SUM(#REF!)  [because A2:C2 referenced deleted row]',
      '- D3 (was D3): =SUM(A2:C2)  [formula should shift up by one row]',
      '- D4 (was D4): =SUM(A3:C3)  [formula should shift up by one row]',
      '',
      '实际（bug）：',
      '- D2 保持 =SUM(A2:C2) 未更新为 #REF!',
      '- D3 保持 =SUM(A3:C3) 未行号位移',
      '- D4 保持 =SUM(A4:C4) 未行号位移'
    ];
    lines.forEach(text => appendLog({ kind: 'expected', text }));
  };

  const handleClearLogs = () => setLogs([]);

  return (
    <div className="demo-page sheet-bug-demo">
      <div className="demo-content">
        <div ref={containerRef} className="sheet-container" />

        <aside className="debug-panel">
          <h2>调试面板</h2>
          <button onClick={handleShowExpected}>② 打印期望行为</button>
          <button onClick={handleReset}>① 重置初始公式</button>
          <button onClick={handleDeleteRow}>③ 删除 row=1（数据第一行）</button>
          <button onClick={handleDumpState}>④ 打印当前 D 列公式状态</button>
          <button onClick={handleClearLogs}>清空日志</button>
          <div className="hint">
            <strong>调试流程：</strong>
            <ol>
              <li>先点 ② 看期望</li>
              <li>点 ① 重置公式</li>
              <li>点 ③ 删除 row=1</li>
              <li>点 ④ 查看当前实际</li>
              <li>对比两者</li>
            </ol>
            <strong>关键源代码：</strong>
            <ul>
              <li>
                <code>packages/vtable-sheet/src/formula/formula-engine.ts</code> →{' '}
                <code>adjustFormulaReference</code>（行 2756 附近）
              </li>
              <li>
                <code>packages/vtable-sheet/src/managers/workbook-history-manager.ts</code> →
                触发行删除
              </li>
            </ul>
            <strong>控制台：</strong>
            <p>
              调试时可在控制台执行 <code>window.sheetInstance</code> 获取 sheet 实例；所有输出也会
              同步打印到 console。
            </p>
          </div>
        </aside>
      </div>

      <section className="log-section">
        <h2>调试输出</h2>
        <div className="log-list">
          {logs.length === 0 && <div className="log-empty">（暂无输出，点击上方按钮开始调试）</div>}
          {logs.map((line, idx) => (
            <div key={idx} className={`log-line log-${line.kind}`}>
              <span className="log-prefix">
                {line.kind === 'current'
                  ? '[Current]'
                  : line.kind === 'expected'
                  ? '[Expected]'
                  : line.kind === 'error'
                  ? '[Error]'
                  : '[Info]'}
              </span>
              <span className="log-text">{line.text}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default SheetBugDemo;