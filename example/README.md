# vtable-sheet 删除行公式引用 bug 调试示例

独立的 React + Vite 工程，用于复现并调试 vtable-sheet 中"删除行后公式引用未正确更新"的 bug。

## 复现的 Bug

参见仓库根目录下的 `test_debug_output.txt`：

- **删除 row=1 之前**：D2=`=SUM(A2:C2)`、D3=`=SUM(A3:C3)`、D4=`=SUM(A4:C4)`
- **删除 row=1 之后**（期望）：
  - D2 → `=SUM(#REF!)`（原引用 row 1 被删）
  - D3 → `=SUM(A2:C2)`（公式跟着位移）
  - D4 → `=SUM(A3:C3)`（公式跟着位移）
- **删除 row=1 之后**（实际，bug）：
  - D2 / D3 / D4 公式均未更新

## 关键源代码

- `packages/vtable-sheet/src/formula/formula-engine.ts` → `adjustFormulaReference`（行 2756 附近）

## 项目结构

```
示例/
├── package.json
├── vite.config.ts          # 用 alias 把 vtable-sheet 指向本地源码
├── tsconfig.json
├── index.html
└── src/
    ├── main.tsx
    ├── App.tsx             # 主组件，含 vtable-sheet 挂载 + 调试按钮
    └── App.css
```

## 启动方式

> **重要**：因为 Vite alias 直接指向 `packages/vtable-sheet/src/index.ts`，所以必须先在仓库根目录完成 `rush install`（安装 monorepo 的依赖），让本地源码可被解析。

```bash
# 1. 在仓库根目录（VTable/）下，确保依赖已安装
rush update

# 2. 在本项目下安装示例自己的依赖
cd 示例
npm install

# 3. 启动开发服务器
npm run dev
```

打开浏览器后会自动跳转到 `http://localhost:5173`。

## 调试流程

1. 打开浏览器开发者工具（Console + Sources）
2. 点击右侧调试面板的按钮：
   - **② 打印期望行为** — 控制台会输出期望的公式状态
   - **① 重置初始公式** — 在 D2/D3/D4 写入初始公式
   - **③ 删除 row=1** — 触发删除数据第一行
   - **④ 打印当前 D 列公式状态** — 控制台会输出实际公式状态
3. 对比"期望"和"实际"，两者不一致就说明 bug 复现成功

## 修改源代码实时生效

`vite.config.ts` 配置了 alias：

```ts
'@visactor/vtable-sheet': path.resolve(__dirname, '../packages/vtable-sheet/src/index.ts')
```

这意味着你修改 `packages/vtable-sheet/src/` 下任何文件，浏览器都会通过 Vite HMR 自动刷新（无需 rebuild）。

**注意**：如果修改的是被 Vite 预构建的依赖（如 `@visactor/vtable`），可能需要重启 `npm run dev`。

## 调试技巧

- 在控制台输入 `window.sheetInstance` 获取当前 sheet 实例
- 关键 API：
  - `sheetInstance.formulaManager.setCellContent({sheet, row, col}, value)`
  - `sheetInstance.formulaManager.getCellFormula({sheet, row, col})`
  - `sheetInstance.formulaManager.getCellValue({sheet, row, col})`
- 关键路径：`sheetInstance.getActiveSheet().tableInstance.deleteRecords([0])`
- 在 `formula-engine.ts` 的 `adjustFormulaReference` 里打断点，观察为什么被删除行引用的公式没有变成 `#REF!`