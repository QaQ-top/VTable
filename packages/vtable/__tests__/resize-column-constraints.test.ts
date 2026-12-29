import { updateResizeColumn } from '../src/state/resize/update-resize-column';

function createState(
  widths: number[],
  min: number[],
  max: number[],
  widthMode = 'adaptive',
  col = 0,
  isRightFrozen = false
) {
  const table: any = {
    widthMode,
    colCount: widths.length,
    rowHeaderLevelCount: 0,
    frozenColCount: 0,
    rightFrozenColCount: isRightFrozen ? 1 : 0,
    options: {},
    isPivotTable: () => false,
    internalProps: {
      limitMinWidth: 10,
      columnResizeType: 'column',
      _widthResizedColMap: new Set()
    },
    getColWidth: (index: number) => widths[index],
    getMinColWidth: (index: number) => min[index],
    getMaxColWidth: (index: number) => max[index],
    _updateSize: jest.fn(),
    scenegraph: {
      updateColWidth: (index: number, delta: number) => {
        widths[index] += delta;
      },
      component: {
        updateResizeCol: jest.fn(),
        setRightFrozenColumnShadow: jest.fn()
      },
      updateNextFrame: jest.fn()
    }
  };
  return { table, columnResize: { col, x: 100, isRightFrozen } } as any;
}

describe('column resize width constraints', () => {
  test('rightward drag stops at adjacent minimum without reversing direction', () => {
    const widths = [150, 103];
    const state = createState(widths, [100, 100], [Infinity, Infinity]);
    updateResizeColumn(102, 0, state);
    expect(widths).toEqual([152, 101]);
    updateResizeColumn(104, 0, state);
    expect(widths).toEqual([153, 100]);
    updateResizeColumn(108, 0, state);
    expect(widths).toEqual([153, 100]);
    updateResizeColumn(104, 0, state);
    expect(widths).toEqual([153, 100]);
    updateResizeColumn(102, 0, state);
    expect(widths).toEqual([152, 101]);
  });

  test('leftward drag stops at adjacent maximum', () => {
    const widths = [150, 103];
    const state = createState(widths, [100, 100], [Infinity, 105]);
    updateResizeColumn(96, 0, state);
    expect(widths).toEqual([148, 105]);
    updateResizeColumn(92, 0, state);
    expect(widths).toEqual([148, 105]);
    updateResizeColumn(99, 0, state);
    expect(widths).toEqual([149, 104]);
  });

  test('standard and right-frozen columns honor their own bounds', () => {
    const widths = [150, 103];
    const standard = createState(widths, [100, 100], [152, Infinity], 'standard');
    updateResizeColumn(105, 0, standard);
    expect(widths).toEqual([152, 103]);
    updateResizeColumn(108, 0, standard);
    expect(widths).toEqual([152, 103]);

    const frozen = createState(widths, [100, 100], [152, Infinity], 'standard', 1, true);
    updateResizeColumn(106, 0, frozen);
    expect(widths).toEqual([152, 100]);
    updateResizeColumn(110, 0, frozen);
    expect(widths).toEqual([152, 100]);
    updateResizeColumn(102, 0, frozen);
    expect(widths).toEqual([152, 101]);
  });
});
