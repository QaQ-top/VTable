import React, { useEffect, useRef } from 'react';
import * as VTable from '@visactor/vtable';
import { useStore } from 'onchain-utility/hooks';
import type { OnChainVTableProps, VTableColumn } from './type';
import type { TableStore } from './types';
import type { WholeRow } from './feature/types';
import type { ITextStyleOption } from '@visactor/vtable/es/ts-types';
import { generateCacheFn } from '@/utils';
import { ListTable } from './ListTable';
import { registerAll } from './editor';
import {
  generateFillHandle,
  generateTooltip,
  rightClickMenu,
  customMergeCell,
  getGroupOptions,
  VTableFeatureUtils,
} from './feature';
import { omit } from 'lodash';

type ParametersOne<T extends (args: any) => any> = T extends (args: infer P) => any ? P : never;
type Column = VTable.ColumnsDefine[0];

export function generateColumns<Row extends WholeRow>(
  propsColumns: VTableColumn<Row>[],
  cellStyles?: ITextStyleOption,
): Column[] {
  const columns: Column[] = (propsColumns || []).map<Column>((i) => {
    const Render = i.render;
    const item = i as unknown as Column;
    const customLayout: Column['customLayout'] = Render ? Render.bind(null, VTable) : undefined;
    const style: Required<Column>['style'] = (styleArg) => {
      return Object.assign({}, cellStyles, VTableFeatureUtils.getSuspectedFnValue(i.style, styleArg));
    };
    return Object.assign({}, item, {
      style,
      customLayout,
    });
  });

  return columns;
}

const OnChainVTable = <Row extends WholeRow>(props: ParametersOne<React.FC<OnChainVTableProps<Row>>>) => {
  const renderTableDom = useRef<HTMLDivElement>(null);
  const { store, setStore } = useStore<TableStore>(() => ({
    tableInstance: null,
  }));

  useEffect(() => {
    const getCache = generateCacheFn((params) => {
      const { table } = params as VTable.TYPES.CustomRenderFunctionArg;
      const headerHeight = table.getRowsHeight(0, 0);
      return {
        headerHeight,
        idCache: new Map<string, string>(),
        domCache: new Map<string, HTMLDivElement>(),
      };
    });

    const tableOptions: ConstructorParameters<typeof ListTable<Row>>[1] = getGroupOptions({
      ...omit(props, 'tooltip'),
      namespace: props.namespace || `${Date.now()}-${Math.random()}`,
      menu: {
        ...props.menu,
        contextMenuItems: rightClickMenu.getCellMenu(props.menu?.contextMenuItems),
      },
      theme: props.theme ? VTable.themes.DEFAULT.extends(props.theme) : props.theme,
      columns: generateColumns(props.columns, props.cellStyles),
      customMergeCell: (...params: [any, any, any]) =>
        customMergeCell(...params, props.customMergeRender?.bind(null, VTable as any)),
    } as ConstructorParameters<typeof ListTable<Row>>[1]);
    const tableInstance = new ListTable<Row>(renderTableDom.current!, tableOptions);
    props.extra?.onCreated?.({ tableInstance });
    registerAll(tableInstance);
    setStore({
      tableInstance,
    });
    const clears = [
      generateFillHandle(tableInstance),
      rightClickMenu.generateDropDownMenu({ tableInstance }),
      generateTooltip(tableInstance, props.tooltip),
    ];
    console.log('渲染');
    return () => {
      clears.forEach((clear) => clear());
    };
  }, []);

  useEffect(() => {
    const columns = generateColumns(props.columns, props.cellStyles);
    store.tableInstance?.updateColumns(columns);
  }, [props.columns]);

  useEffect(() => {
    store.tableInstance?.setRecords(props.records || []);
  }, [props.records]);

  return (
    <div
      ref={renderTableDom}
      className={`v-table-box ${props.className || ''}`}
      style={{ ...{ height: '100%', width: '100%', position: 'relative' }, ...props.style }}
    />
  );
};

export default OnChainVTable;