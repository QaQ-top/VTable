import React, { useEffect, useRef } from 'react';
import * as VTable from '@visactor/vtable';
import { useStore } from 'onchain-utility/hooks';
import type { OnChainVTableProps, VTableColumn } from './types';
import type { TableStore } from './types';
import type { WholeRow } from './feature/types';
import type { ITextStyleOption } from '@visactor/vtable/es/ts-types';
import { ListTable } from './ListTable';
import { registerAll } from './editor';
import { generateFillHandle, generateTooltip, rightClickMenu, VTableFeatureUtils } from './feature';
import { omit } from 'lodash';
import { useIconfontReady } from '../component';

type ParametersOne<T extends (args: any) => any> = T extends (args: infer P) => any ? P : never;
type Column = VTable.ColumnsDefine[0];

export function generateColumns<Row extends WholeRow>(
  propsColumns: VTableColumn<Row>[],
  cellStyles?: ITextStyleOption
): Column[] {
  const columns: Column[] = (propsColumns || []).map<Column>(i => {
    const Render = i.render;
    const item = i as unknown as Column;
    const customLayout: Column['customLayout'] = Render
      ? params => {
          const { table, col, row } = params;
          const range = table.getCellRange(col, row);
          // 分组标题行跨列合并时跳过 render，让 VTable 画默认 groupTitle
          return range.start.col === range.end.col
            ? Render.call(null, VTable, params)
            : { rootContainer: null, renderDefault: true };
        }
      : undefined;
    const style: Required<Column>['style'] = styleArg => {
      return Object.assign({}, cellStyles, VTableFeatureUtils.getSuspectedFnValue(i.style, styleArg));
    };
    return Object.assign({}, item, {
      style,
      customLayout
    });
  });

  return columns;
}

const OnChainVTable = <Row extends WholeRow>(props: ParametersOne<React.FC<OnChainVTableProps<Row>>>) => {
  const renderTableDom = useRef<HTMLDivElement>(null);
  const { store, setStore } = useStore<TableStore<Row>>(() => ({
    tableInstance: null
  }));

  useEffect(() => {
    const tableOptions: ConstructorParameters<typeof ListTable<Row>>[1] = {
      ...omit(props, 'tooltip'),
      namespace: props.namespace || `${Date.now()}-${Math.random()}`,
      menu: {
        ...props.menu,
        contextMenuItems: rightClickMenu.getCellMenu(props.menu?.contextMenuItems)
      },
      theme: props.theme ? VTable.themes.DEFAULT.extends(props.theme) : props.theme,
      columns: generateColumns(props.columns, props.cellStyles)
    };
    const tableInstance = new ListTable<Row>(renderTableDom.current!, tableOptions);
    props.extra?.onCreated?.({ tableInstance });
    registerAll(tableInstance);
    setStore({
      tableInstance
    });
    const clears = [
      generateFillHandle(tableInstance),
      rightClickMenu.generateDropDownMenu({ tableInstance }),
      generateTooltip(tableInstance, props.tooltip)
    ];
    console.log('渲染');
    return () => {
      clears.forEach(clear => clear());
    };
  }, []);

  useEffect(() => {
    const columns = generateColumns(props.columns, props.cellStyles);
    store.tableInstance?.updateColumns(columns);
  }, [props.columns]);

  useEffect(() => {
    store.tableInstance?.setRecords(props.records || []);
  }, [props.records]);

  useIconfontReady(props.iconfont)

  return (
    <div
      ref={renderTableDom}
      className={`v-table-box ${props.className || ''}`}
      style={{ ...{ height: '100%', width: '100%', position: 'relative' }, ...props.style }}
    />
  );
};

export default OnChainVTable;
