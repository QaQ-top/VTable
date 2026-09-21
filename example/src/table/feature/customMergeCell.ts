import type * as VTable from '@visactor/vtable';
import { ICustomLayout, ICustomRender, ITextStyleOption } from '@visactor/vtable/es/ts-types';
import { ListTable } from '../ListTable';
import { WholeRow } from './types';
import { OnChainVTableProps } from '../type';
import { merge, omit } from 'lodash';
import { VTableFeatureUtils } from './utils';

export type CustomMergeRender<Row extends WholeRow> = (param: {
  table: ListTable<Row>;
  data: Row;
  col: number;
  row: number;
  isEmpty: boolean;
  isButton: boolean;
  isTitle: boolean;
}) => {
  text?: string;
  style?: ITextStyleOption;
  customLayout?: ICustomLayout;
  customRender?: ICustomRender;
};

export function customMergeCell<Row extends WholeRow>(
  col: number,
  row: number,
  table: ListTable<Row>,
  render?: CustomMergeRender<Row>,
): ReturnType<VTable.TYPES.CustomMergeCellFunc> {
  if (table.isGroup) {
    const record: Row = table.getRecordByRowCol(col, row);
    if (record) {
      const { isButton, isEmpty, isTitle } = VTableFeatureUtils.getMergeType(record);
      if (['title', 'button', 'empty'].includes(record.__type!)) {
        return {
          range: {
            start: {
              col: table.hasNumberColumn ? 1 : 0,
              row: row,
            },
            end: {
              col: table.colCount - 1,
              row: row,
            },
          },
          style: isEmpty
            ? {
                borderLineWidth: [1, 0, 1, 0],
                bgColor: '#fff',
              }
            : undefined,
          ...render?.({ col, row, data: record, isEmpty, isButton, isTitle, table }),
        };
      }
    }
  }
}

export function getRowTree<Row extends WholeRow>({
  data,
  dimension,
  childrenKey = 'children',
  extra,
}: {
  data: Row[];
  dimension: string;
  childrenKey?: string;
  extra?: {
    bottomName?: string;
  };
}) {
  data = [...data];
  const rowTree = [];
  for (let index = 0; index < data.length; index++) {
    const item = data[index];
    const nextItem = data[index + 1];
    if (nextItem && nextItem.__type !== 'empty' && item.__type !== 'empty') {
      data.splice(index + 1, 0, {
        __type: 'empty',
        [dimension]: '',
      } as Row);
    }
    if (!item.__type) {
      item.__type = 'title';
    }
    const rowItem = {
      dimensionKey: dimension,
      value: item[dimension],
      hierarchyState: 'expand',
      children: [] as {
        dimensionKey: string;
        value: any;
        hierarchyState: 'collapse';
      }[],
    };
    item[childrenKey]?.push({
      __type: 'button',
      [dimension]: '',
    });
    item[childrenKey]?.forEach((item: Row) => {
      rowItem.children.push({
        dimensionKey: dimension,
        value: item[dimension],
        hierarchyState: 'collapse',
      });
    });
    rowTree.push(rowItem as never);
  }
  return {
    data,
    rowTree,
  };
}

type ListTableOptions<Row extends WholeRow> = ConstructorParameters<typeof ListTable<Row>>[1];

export function getGroupOptions<Row extends WholeRow>(options: ListTableOptions<Row>): ListTableOptions<Row> {
  if (options.extra?.group) {
    const onCreated = options.extra?.onCreated;
    const tree = getRowTree({ data: options.records || [], dimension: options.extra.group.dimension });
    return merge<ListTableOptions<Row>, Partial<ListTableOptions<Row>>>(omit(options, 'records'), {
      records: tree.data,
      theme: {
        frameStyle: {
          borderLineWidth: 0,
        },
      },
      extra: {
        onCreated(param) {
          onCreated?.(param);
          const { tableInstance } = param;
          tableInstance.on('selected_cell', (params) => {
            console.log(params);
          });
        },
      },
    });
  } else {
    return options;
  }
}