import { getRowSelectionOptions, getRowSelectionProps, ROW_SELECTION_FIELD } from '../../core/row-selection';
import type { Scenegraph } from '../scenegraph';
import { updateCustomSelectBorder } from './update-custom-select-border';

/** Keep row membership independent from the transient range used for editing and copying. */
export function updateRowSelectionHighlight(scene: Scenegraph) {
  const table = scene.table;
  const config = getRowSelectionOptions(table);
  if (!config || scene.clear || !scene.proxy || table.colCount < 2) return;
  const visible = table.getBodyVisibleRowRange();
  const first = table.columnHeaderLevelCount;
  const last = table.rowCount - 1;
  const rows = new Set<number>();
  const add = (from: number, to: number) => {
    for (let row = Math.max(first, from); row <= Math.min(last, to); row++) rows.add(row);
  };
  // One off-screen row on either side prevents a false border at the scroll viewport edge.
  add(first, table.frozenRowCount - 1);
  if (visible) add(visible.rowStart - 1, visible.rowEnd + 1);
  add(table.rowCount - table.bottomFrozenRowCount, last);
  const runs: { start: number; end: number }[] = [];
  for (const row of [...rows].sort((a, b) => a - b)) {
    const index = table.getRecordShowIndexByCell(0, row);
    if (index < 0) continue;
    const key = table.dataSource.getIndexKey(index).toString();
    const checked = table.stateManager.checkedState.get(key)?.[ROW_SELECTION_FIELD] ??
      getRowSelectionProps(table, table.getCellRawRecord(0, row)).checked;
    if (checked !== true) continue;
    const previous = runs[runs.length - 1];
    if (previous && previous.end + 1 === row) previous.end = row;
    else runs.push({ start: row, end: row });
  }
  const style = table.theme.selectionStyle;
  const signature = JSON.stringify([table.colCount, table.frozenColCount, table.rightFrozenColCount,
    table.frozenRowCount, table.bottomFrozenRowCount, style?.cellBgColor, runs]);
  if (signature === scene.rowSelectionRangeSignature) return;
  scene.rowSelectionRangeSignature = signature;
  scene.rowSelectionRangeComponents.forEach(component => component.rect.delete());
  scene.rowSelectionRangeComponents.clear();
  for (const run of runs) {
    const end = { col: table.colCount - 1, row: run.end };
    // Only the data cells receive the selected background; the leading state block and
    // normal grid remain intact. Transient cell selections own their separate blue border.
    updateCustomSelectBorder(scene, { start: { col: 1, row: run.start }, end }, {
      cellBgColor: style?.cellBgColor ?? 'rgba(0, 0, 255, 0.1)', cellBorderLineWidth: 0
    }, scene.rowSelectionRangeComponents);
  }
}
