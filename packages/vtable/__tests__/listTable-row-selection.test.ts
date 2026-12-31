import { ListTable } from '../src';
import { createDiv } from './dom';

global.__VERSION__ = 'none';

const field = '_vtable_rowSeries_number';
const columns = [{ field: 'id', title: 'ID', width: 100 }];
const records = () => [
  { id: 'a', checked: true },
  { id: 'b' },
  { id: 'c', disabled: true, checked: true },
  { id: 'd', disabled: true }
];

describe('rowSelection', () => {
  let table: ListTable;
  const container = createDiv();
  container.style.width = '500px';
  container.style.height = '300px';
  afterEach(() => table?.release());

  const create = (pagination?: { currentPage: number; perPageCount: number }) => {
    table = new ListTable(container, {
      columns, records: records(), pagination,
      rowSelection: { getCheckboxProps: record => ({ checked: !!record.checked, disabled: !!record.disabled }) }
    });
  };

  test('clear and programmatic writes preserve disabled selections', () => {
    create();
    expect(table.getColWidth(0)).toBe(16);
    table.clearCheckboxState(field);
    expect(table.getCheckboxState(field)).toEqual([false, false, true, false]);
    table.setCellCheckboxStateByRecordIndex(2, field, false);
    table.setCellCheckboxStateByRecordIndex(3, field, true);
    expect(table.getCheckboxState(field)).toEqual([false, false, true, false]);
  });

  test('paging preserves row selection by record identity', () => {
    create({ currentPage: 0, perPageCount: 2 });
    table.setCellCheckboxStateByRecordIndex(1, field, true);
    table.updatePagination({ currentPage: 1, perPageCount: 2 });
    table.updatePagination({ currentPage: 0, perPageCount: 2 });
    expect(table.getCellCheckboxState(0, 1)).toBe(true);
    expect(table.getCellCheckboxState(0, 2)).toBe(true);
  });
});
