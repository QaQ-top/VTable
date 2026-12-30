import { ListTable } from '../../src';
import { getCellLatestInfo } from '../../src/scenegraph/utils/edit-style';
import { createDiv, removeDom } from '../dom';

const editStyle = { latest: 'latest', saved: 'saved' };

test('an async batch clear cannot overwrite a newer edit', async () => {
  const editor = { onStart: () => {}, onEnd: () => {}, getValue: () => '', validateValue: async () => true };
  const records = [{ name: 'A' }, { name: 'B' }];
  await withTable({ records, columns: [{ field: 'name', editor }] }, async table => {
    const pending = table.changeCellValues(0, 1, [[''], ['']], true, true, false, () => false);
    table.changeCellValue(0, 1, 'new');
    await pending;
    expect(records[0].name).toBe('new');
    expect(records[1].name).toBe('B');
  });
});

async function withTable(options: ConstructorParameters<typeof ListTable>[1], check: (table: ListTable) => Promise<void>) {
  const container = createDiv();
  container.style.cssText = 'position:relative;width:600px;height:300px';
  const table = new ListTable(container, options);
  try {
    await check(table);
  } finally {
    table.release();
    removeDom(container);
  }
}

test('nested draft writes leave shared saved values intact', async () => {
  const saved = { user: { name: 'saved' } };
  const records = [{ user: { name: 'original' }, saved, latest: { ...saved } }];
  await withTable({ records, editStyle, columns: [{ field: 'user.name' }] }, async table => {
    await table.changeCellValues(0, 1, [['draft']]);
    expect(saved.user.name).toBe('saved');
    expect(table.getCellOriginValue(0, 1)).toBe('draft');
    expect(table.getCellEditStyleOriginalValue(0, 1)).toBe('original');
  });
});

test('filtering compares drafts with the visible record even after editing another row', async () => {
  const records = [{ id: 'A', name: 'Alfa' }, { id: 'B', name: 'Bravo', latest: { name: 'B2' } }];
  await withTable({ records, editStyle, columns: [{ field: 'name' }] }, async table => {
    await table.changeCellValues(0, 1, [['A2']]);
    table.updateFilterRules([{ filterKey: 'id', filteredValues: ['B'] }]);
    expect(table.getCellOriginValue(0, 1)).toBe('B2');
    expect(getCellLatestInfo(table, 0, 1, undefined)?.compareValue).toBe('Bravo');
  });
});

test('implicit array columns read both the draft and original by index', async () => {
  await withTable({ records: [['A']], editStyle, columns: [{ field: '', title: 'Name' }] }, async table => {
    await table.changeCellValues(0, 1, [['draft']]);
    expect(table.getCellValue(0, 1)).toBe('draft');
    expect(getCellLatestInfo(table, 0, 1, undefined)?.compareValue).toBe('A');
  });
});

test('row moves preserve snapshots of moved and stationary records', async () => {
  const records = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
  await withTable({ records, columns: [{ field: 'name' }] }, async table => {
    await table.changeCellValues(0, 1, [['A2'], ['B2']]);
    table.changeRecordOrder(2, 3);
    expect(table.getCellRawRecord(0, 1).name).toBe('A');
    expect(table.getCellRawRecord(0, 2).name).toBe('C');
    expect(table.getCellRawRecord(0, 3).name).toBe('B');
  });
});
