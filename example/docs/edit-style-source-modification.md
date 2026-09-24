# `editStyle` 单元格渲染 —— 源码修改说明

VTable 原生不内置"最新值 vs 旧值"对比渲染。本仓库在 `packages/vtable/` 内部新增 `editStyle` 配置项，从渲染源头接入该能力。

## 能力描述

`editStyle` 接入两个 record 字段：`latest`（最新/临时值）、`saved`（已保存值），与原始值共同组成三层对比数据。渲染时按 **latest > saved > 原始** 选层，命中"非默认"层才出特殊渲染：

| latest | saved | 渲染 |
| --- | --- | --- |
| 有值，≠ saved | 无 key 或有 key | 单行/两行绿色（latest），删除线对象为 saved 或原始 |
| 有值，= saved | 无值 | 走默认渲染 |
| 无 key | 有值，≠ 原始 | 单行/两行橙色（saved），删除线对象为原始 |
| 无 key | 有值，= 原始 | 走默认渲染 |

单/两行规则（同一套，命中层即生效）：

- 上层空（`null/undefined/''`）→ 单行：仅下行 + 删除线（删除场景）
- 下层空 → 单行：仅上层（新建场景）
- 上下均非空 → 两行：上层 + 下层带删除线

上层颜色：`latestColor`（默认 `#229633`）/ `savedColor`（默认 `#FF5600`）。删除线颜色：`decorationColor`（默认 `#ff4d4f`，通过 VRender 源码补丁与 `fill` 解耦）。

## 接入用法

```ts
new ListTable(container, {
  editStyle: {
    latest: 'latestValue',          // record 上"最新/临时"值字段名
    latestColor: '#229633',
    saved: 'savedValue',            // record 上"已保存"值字段名
    savedColor: '#FF5600',
    decorationColor: '#ff4d4f',
  },
});
```

```ts
const records = [
  {
    id: 1, productName: '原始值',
    savedValue: { productName: '已保存' },         // ← 与原始不同 → 橙色 + 划线原始
    latestValue: { productName: '最新' },          // ← 与 saved 不同 → 绿色 + 划线 saved
  },
  {
    id: 2, productName: '原始值',
    savedValue: { productName: '' },               // ← key 存在即视为"保存过"，与原始不同
  },
  {
    id: 3, productName: '原始值',
    latestValue: { productName: null },            // ← latest 空 → 删除：仅一行删除线
  },
];
```

> 「key 存在」=「保存过」，值可能为空字符串。`isEmptyValue` 不能用来判"是否有值"。

## 源码修改清单

### 1. `packages/vtable/src/ts-types/base-table.ts`

新增 `EditStyleOption` 接口，挂到 `BaseTableConstructorOptions.editStyle`：

```ts
export interface EditStyleOption {
  latest?: string;          // record 上"最新/临时"值字段名
  latestColor?: string;     // 默认 #229633
  saved?: string;           // record 上"已保存"值字段名
  savedColor?: string;      // 默认 #FF5600
  decorationColor?: string; // 删除线颜色，默认 #ff4d4f
}
```

### 2. `packages/vtable/src/scenegraph/utils/text-icon-layout.ts`

- `CellLatestInfo` 接口：`latestValue`（上层值）、`compareValue`（下行值）、`isDeletion`（上层空，仅下行）、`lineCount`（1 单行 / 2 两行）、`primaryColor`、`decorationColor`。
- `isLatestChanged(a, b)`：两边都空或相等 → 无变化；否则有变化。
- `getCellLatestInfo(table, col, row, range)`：出口函数，按最新规则选层；上层空 → 删除；下层空 → 单行；都非空 → 两行。
- 渲染分支：删除场景原 Text mark 加 `lineThrough: 1` + `decorationColor`（`fill` 走 cellTheme，不写）；值修改场景堆两个 Text mark——`text-new` 用 `primaryColor` + `textBaseline: 'top'`、`text-old` 走 cellTheme 颜色 + `lineThrough: 1` + `decorationColor` + `textBaseline: 'top'`。
- 两行 y 计算：`startY = max(0, (groupHeight - firstLineHeight - 4 - secondLineHeight) / 2)`，4px 行间距，整体居中。
- cellGroup 高度撑到 `2 * lineHeight + 4 + padding[0] + padding[2]`。
- `forEachChildren` 跳过 `text-new` / `text-old` 的 y 重置；`setAttributes` 用 `Math.max` 保留已撑高的高度。

### 3. `packages/vtable/src/scenegraph/group-creater/cell-type/text-cell.ts`

`createCellGroup` 在构造 `attribute` 时调用 `getCellLatestInfo`，结果作为 `latestInfo` 传入 `createCellContent`。合并 `cellGroup` 上的 `text-new` / `text-old` 子节点判断一并接入。

### 4. `packages/vtable/src/scenegraph/group-creater/cell-helper.ts`

`canUseFastUpdate`：旧 cellGroup 含 `text-new` / `text-old` 子节点时返回 `false`，强制走完整重绘路径。

### 5. `packages/vtable/src/scenegraph/layout/compute-row-height.ts`

新增并应用 latest 最小行高：

```ts
export function computeLatestRowMinHeight(row, table): number {
  // 未配置 editStyle.latest → 直接返回 0
  // 否则扫描所有列，取 max lineHeight，返回 lineHeight*2 + 4 + padding[0] + padding[2]
}
```

应用位置：

- `computeRowHeight` —— auto 行场景，未拖拽过的行直接使用此最小高度。
- `getRowHeightWithLatestFloor` —— auto 行场景，用户拖拽过的行把 `rowHeightsMap` 里的值拉高到此最小值。
- `computeRowsHeight` 的 `else` 分支（非 auto 行）—— 遍历每一行，不够就 `_setRowHeight(row, latestMinHeight)` 撑开。

### 6. `packages/vtable/src/scenegraph/scenegraph.ts`

`setRowHeight(row, height)`：用户手动调行高时也用 `computeLatestRowMinHeight` 钳一下最小值。

### 7. `packages/vtable/src/core/BaseTable.ts`

新增 `_featureResizedRowMap: Set<number>`（在 `internalProps` 上），记录所有被 editStyle 撑高过的行号：

- `_setRowHeight(row, height)` —— 当 `latestMinHeight > 0`（即该行有 editStyle 内容）就把行号加入 `_featureResizedRowMap`；即使当前传入高度已经 ≥ `latestMinHeight` 也要标记，避免后续 `getRowsHeight` 快路径用 `defaultRowHeight * count` 覆盖掉 `rowHeightsMap` 里的两行高度。
- `getRowsHeight(startRow, endRow)` —— 快路径门禁额外加一条 `this.internalProps._featureResizedRowMap.size === 0`，命中就退回慢路径按 `rowHeightsMap` 逐行累加。

### 8. `packages/vtable/src/core/record-helper.ts` 和 `packages/vtable/src/PivotTable.ts`

`changeCellValue` / `changeCellValues` / PivotTable 对应函数：原来只在 `isAutoRowHeight(row)` 时重算行高；新增 `else` 分支处理非 auto 行的 editStyle 变化场景，调用 `computeRowHeight` 拿到最新值并 `updateRowHeight` 把增量写回场景树。

## VRender 源码补丁

`packages/vtable/node_modules/@visactor/vrender-core/{cjs,es}/render/contributions/render/text-render.js` 中 `drawUnderLine`：

- 原 `stroke = fill` 改为 `stroke = attributes.decorationColor ?? fill`
- 显式 `strokeOpacity = 1`

这样删除线颜色独立于文字 `fill` 字段，saved 划线可保留原主题字色。

## 行为兼容性

- **未配置 `editStyle`**：与之前完全一致；行高计算不会跑 latest 分支（开头就 return 0）。
- **配置了字段但 record 上无对应 key / key 不含目标 field**：走默认渲染。
- **表头 / 序号列 / 聚合列**：跳过，不参与 latest 渲染。
- **空值判定**：仅 `null/undefined/''` 视为空；`0/false` 视为有值（值之间用 `!==` 严格比较，不做 normalize）。

## 演示

`example/src/ListTableDemo.tsx` 的"① 基础表格"区块：

```tsx
<OnChainVTable<Record>
  {...baseProps}
  rowKey={'id'}
  columns={store.columns}
  records={store.records}
  style={{ height: 480 }}
  extra={{ onCreated }}
  iconfont="//at.alicdn.com/t/c/font_3188056_7mgyuy2v9j9.js"
  editStyle={{
    latest: 'latestValue',
    saved: 'savedValue',
  }}
/>
```

数据见 `store.records`。