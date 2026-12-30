import { ListTable } from '../../src';
import { graphicCreator } from '../../src/vrender';
import { createDiv, removeDom } from '../dom';

test('restoring an edited icon shrinks the row to the tallest remaining cell', async () => {
  const container = createDiv();
  container.style.cssText = 'position:relative;width:600px;height:300px';
  const table = new ListTable(container, {
    heightMode: 'autoHeight',
    editStyle: { latest: 'latestValue', saved: 'savedValue' },
    records: [{ icon: '2', other: 'a' }, { icon: '1', other: 'b' }],
    columns: [
      {
        field: 'icon',
        width: 100,
        customLayout: ({ editStyleInfo }) => ({
          rootContainer: graphicCreator.group({ width: 100, height: editStyleInfo?.lineCount === 2 ? 84 : 44 }),
          renderDefault: false
        })
      },
      { field: 'other', width: 100, style: { lineHeight: 28, padding: 0 } }
    ]
  });
  try {
    const initial = table.getRowHeight(1);
    const nextTop = table.getCellRect(0, 2).top;
    await table.changeCellValues(0, 1, [['3']]);
    const expanded = table.getRowHeight(1);
    expect(expanded).toBeGreaterThan(initial);
    await table.changeCellValues(0, 1, [['2']]);
    expect(table.getRowHeight(1)).toBe(initial);
    expect(table.getCellRect(0, 2).top).toBe(nextTop);

    await table.changeCellValues(0, 1, [['3', 'changed']]);
    await table.changeCellValues(0, 1, [['2']]);
    expect(table.getRowHeight(1)).toBeGreaterThan(initial);
    await table.changeCellValues(1, 1, [['a']]);
    expect(table.getRowHeight(1)).toBe(initial);

    table.setRowHeight(1, 35);
    expect(table.getRowHeight(1)).toBe(initial);
    await table.changeCellValues(0, 1, [['3']]);
    expect(table.getRowHeight(1)).toBe(expanded);
    await table.changeCellValues(0, 1, [['2']]);
    expect(table.getRowHeight(1)).toBe(initial);
  } finally {
    table.release();
    removeDom(container);
  }
});

for (const heightMode of ['standard', 'autoHeight'] as const) {
  test(`${heightMode}: double-line edits temporarily raise a manually resized row`, async () => {
    const container = createDiv();
    container.style.cssText = 'position:relative;width:600px;height:300px';
    const table = new ListTable(container, {
      heightMode,
      defaultRowHeight: 30,
      editStyle: { latest: 'latest' },
      records: [{ name: 'a' }, { name: 'b' }],
      columns: [{ field: 'name', width: 150, style: { lineHeight: 24, padding: 2 } }]
    });
    try {
      table.setRowHeight(1, 35);
      await table.changeCellValues(0, 1, [['changed']]);
      expect(table.getRowHeight(1)).toBe(56);
      expect(table.getCellRect(0, 2).top - table.getCellRect(0, 1).top).toBe(56);
      await table.changeCellValues(0, 1, [['a']]);
      expect(table.getRowHeight(1)).toBe(35);

      table.stateManager.startResizeRow(1, 100, 100);
      table.stateManager.updateResizeRow(100, 105);
      table.stateManager.endResizeRow();
      await table.changeCellValue(0, 1, 'changed');
      expect(table.getRowHeight(1)).toBe(56);
      await table.changeCellValue(0, 1, 'a');
      expect(table.getRowHeight(1)).toBe(40);

      table.updateRecords([{ name: 'a', latest: { name: 'edited' } }], [0]);
      expect(table.getRowHeight(1)).toBe(56);
      table.updateRecords([{ name: 'a' }], [0]);
      expect(table.getRowHeight(1)).toBe(40);

      table.setRowHeight(1, 90);
      await table.changeCellValues(0, 1, [['changed']]);
      expect(table.getRowHeight(1)).toBe(90);
      await table.changeCellValues(0, 1, [['a']]);
      expect(table.getRowHeight(1)).toBe(90);
      table.addRecord({ name: 'inserted' }, 0);
      await table.changeCellValues(0, 2, [['changed']]);
      expect(table.getRowHeight(2)).toBe(90);
      table.deleteRecords([0]);
      await table.changeCellValues(0, 1, [['a']]);
      expect(table.getRowHeight(1)).toBe(90);
    } finally {
      table.release();
      removeDom(container);
    }
  });
}
