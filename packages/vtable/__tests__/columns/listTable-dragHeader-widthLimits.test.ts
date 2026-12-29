import { ListTable } from '../../src';
import { createDiv } from '../dom';

describe('ListTable column width limits after header reorder', () => {
  test.each(['standard', 'adaptive'] as const)('keeps limits and manually resized widths in %s mode', widthMode => {
    const container = createDiv();
    container.style.width = '800px';
    container.style.height = '300px';
    const table = new ListTable(container, {
      records: [{ a: 1, b: 2, c: 3, d: 4 }],
      columns: [
        { field: 'a', title: 'A', width: 150, minWidth: 100, maxWidth: 260 },
        { field: 'b', title: 'B', width: 150, minWidth: 70, maxWidth: 280 },
        { field: 'c', title: 'C', width: 160, minWidth: 110, maxWidth: 300 },
        { field: 'd', title: 'D', width: 160, minWidth: 80, maxWidth: 320 }
      ],
      widthMode,
      dragOrder: { dragHeaderMode: 'all' }
    });

    try {
      table.setColWidth(0, 170);
      table.setColWidth(3, 180);
      table.setMinColWidth(0, 125);
      table.setMaxColWidth(0, 240);
      table.setMinColWidth(3, 95);
      const getLimits = () => table.columns.map((_, col) => [table.getMinColWidth(col), table.getMaxColWidth(col)]);
      const original = getLimits();

      table.changeHeaderPosition({
        source: { col: 0, row: 0 },
        target: { col: 2, row: 0 },
        movingColumnOrRow: 'column'
      });

      expect(table.columns.map(column => 'field' in column ? column.field : undefined)).toEqual(['b', 'c', 'a', 'd']);
      expect(getLimits()).toEqual([original[1], original[2], original[0], original[3]]);
      expect(table.getColWidth(2)).toBe(170);
      expect(table.getColWidth(3)).toBe(180);
      expect([...table.internalProps._widthResizedColMap].sort((a, b) => a - b)).toEqual([2, 3]);

      table.changeHeaderPosition({
        source: { col: 2, row: 0 },
        target: { col: 0, row: 0 },
        movingColumnOrRow: 'column'
      });

      expect(table.columns.map(column => 'field' in column ? column.field : undefined)).toEqual(['a', 'b', 'c', 'd']);
      expect(getLimits()).toEqual(original);
      expect(table.getColWidth(0)).toBe(170);
      expect(table.getColWidth(3)).toBe(180);
      expect([...table.internalProps._widthResizedColMap].sort((a, b) => a - b)).toEqual([0, 3]);
    } finally {
      table.release();
    }
  });

  test('keeps leaf constraints when moving grouped columns with a frozen series-number column', () => {
    const container = createDiv();
    container.style.width = '800px';
    container.style.height = '300px';
    const table = new ListTable(container, {
      records: [{ a: 1, b: 2, c: 3, d: 4, e: 5 }],
      columns: [
        { title: 'AB', columns: [
          { field: 'a', width: 150, minWidth: 100, maxWidth: 260 },
          { field: 'b', width: 150, minWidth: 70, maxWidth: 280 }
        ] },
        { title: 'CD', columns: [
          { field: 'c', width: 160, minWidth: 110, maxWidth: 300 },
          { field: 'd', width: 160, minWidth: 80, maxWidth: 320 }
        ] },
        { field: 'e', width: 100, minWidth: 50, maxWidth: 250 }
      ],
      widthMode: 'standard',
      rowSeriesNumber: { title: 'No', width: 40 },
      frozenColCount: 1,
      dragOrder: { dragHeaderMode: 'all' }
    });
    try {
      table.setColWidth(1, 170);
      table.setColWidth(2, 160);
      table.setColWidth(5, 125);
      table.setMinColWidth(2, 95);
      table.setMaxColWidth(5, 210);
      const snapshot = () => Array.from({ length: table.colCount }, (_, col) => ({
        field: table.getBodyColumnDefine(col, table.columnHeaderLevelCount)?.field,
        min: table.getMinColWidth(col),
        max: table.getMaxColWidth(col),
        width: table.getColWidth(col)
      }));
      const original = snapshot();
      table.changeHeaderPosition({
        source: { col: 1, row: 0 },
        target: { col: 4, row: 0 },
        movingColumnOrRow: 'column'
      });
      expect(snapshot()).toEqual([original[0], original[3], original[4], original[1], original[2], original[5]]);
      expect([...table.internalProps._widthResizedColMap].sort((a, b) => a - b)).toEqual([3, 4, 5]);
      table.changeHeaderPosition({
        source: { col: 3, row: 0 },
        target: { col: 1, row: 0 },
        movingColumnOrRow: 'column'
      });
      expect(snapshot()).toEqual(original);
      expect([...table.internalProps._widthResizedColMap].sort((a, b) => a - b)).toEqual([1, 2, 5]);
    } finally {
      table.release();
    }
  });
});
