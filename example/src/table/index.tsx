import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as VTable from '@visactor/vtable';
import type { MosaicConfig, OnChainVTableProps, VTableColumn } from './types';
import type { WholeRow } from './feature/types';
import type { ITextStyleOption } from '@visactor/vtable/es/ts-types';
import { ListTable } from './ListTable';
import { registerAll } from './editor';
import { generateFillHandle, generateTooltip, rightClickMenu, VTableFeatureUtils } from './feature';
import { isEqual, omit } from 'lodash';
import { useIconfontReady } from '../component';
import { generateSecureUUID } from 'onchain-utility';
import { renderMosaic, resolveMosaic } from './feature/mosaic';
import { dealWithCustom, decodeReactDom } from '@visactor/vtable/es/scenegraph/component/custom';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import type { IGraphic, IGroup } from '@visactor/vtable/es/vrender';

type ParametersOne<T extends (args: any) => any> = T extends (args: infer P) => any ? P : never;
type Column = VTable.ColumnsDefine[0];

// PLM UI Kit: antd.custom.less / OnChainTable/index.less; AntD 5 rowHoverBg.
const PLM_CELL_BG = '#ddeffe';
const PLM_ROW_BG = '#d4eafd';
const PLM_OVERLAP_BG = '#c5e4ff';
const PLM_HOVER_BG = '#fafafa';
const plmTheme = VTable.themes.DEFAULT.extends({
  underlayBackgroundColor: '#fafafa',
  bodyStyle: { bgColor: '#ffffff', hover: { cellBgColor: PLM_HOVER_BG, inlineRowBgColor: PLM_HOVER_BG, inlineColumnBgColor: PLM_HOVER_BG } },
  selectionStyle: { cellBorderColor: '#0563b2', cellBgColor: PLM_CELL_BG, selectionFillMode: 'replace' }
});
function resolvePlmRowSelection(config: OnChainVTableProps<WholeRow>['rowSelection'], theme?: OnChainVTableProps<WholeRow>['theme']) {
  if (!config) return config;
  const value = typeof config === 'object' ? config : {};
  const rowBgColor = value.selectedRowBgColor ?? PLM_ROW_BG;
  const cellBgColor = theme?.bodyStyle?.select?.cellBgColor ?? theme?.defaultStyle?.select?.cellBgColor ?? theme?.selectionStyle?.cellBgColor;
  const hasFrozenSelectColor = theme?.bottomFrozenStyle?.select?.cellBgColor != null || theme?.rightFrozenStyle?.select?.cellBgColor != null;
  return {
    ...value,
    selectedRowBgColor: rowBgColor,
    selectedCellBgColor: value.selectedCellBgColor ??
      (rowBgColor === PLM_ROW_BG && !hasFrozenSelectColor && (cellBgColor == null || cellBgColor === PLM_CELL_BG) ? PLM_OVERLAP_BG : undefined)
  };
}

export function generateColumns<Row extends WholeRow>({
  namespace,
  propsColumns,
  cellStyles,
  mosaic
}: {
  namespace: string;
  propsColumns: VTableColumn<Row>[];
  cellStyles?: ITextStyleOption;
  mosaic?: MosaicConfig;
}): Column[] {
  const mosaicOptions = resolveMosaic(mosaic);
  const columns: Column[] = (propsColumns || []).map<Column>(i => {
    const Render = i.render;
    const item = i as unknown as Column;
    const customLayout: Column['customLayout'] = Render || mosaicOptions ? params => {
      const { table, col, row } = params;
      if (mosaicOptions && (table as ListTable<Row>).isMosaicCell(col, row)) {
        return renderMosaic(params, mosaicOptions, Render && ((value, lineHeight) => {
          const rect = params.rect && { ...params.rect, height: lineHeight, bottom: params.rect.top + lineHeight };
          const result = Render.call(null, VTable, { ...params, rect, value, dataValue: value, editStyleInfo: undefined });
          let graphic = result?.rootContainer ? decodeReactDom(result.rootContainer, table.animationManager.timeline) as IGraphic : undefined;
          // The single-value EditStyle/Link wrapper contains one actual value graphic.
          if (graphic?.type === 'group') {
            const group = graphic as IGroup;
            const { x, y, scaleX, scaleY, angle, fill, stroke, clip } = group.attribute;
            const children = group.getChildren();
            if (children.length === 1 && !x && !y && (scaleX ?? 1) === 1 && (scaleY ?? 1) === 1 &&
                !angle && !fill && !stroke && !clip) graphic = children[0] as IGraphic;
          }
          return graphic;
        }));
      }
      if (Render) {
        const range = table.getCellRange(col, row);
        if (range.start.col === range.end.col) return Render.call(null, VTable, params);
      } else {
        const customRender = table.getCustomRender(col, row);
        if (customRender) {
          const result = typeof customRender === 'function' ? customRender(params) : customRender;
          if (result) {
            if (params.forComputation) {
              return {
                rootContainer: graphicCreator.group({ width: result.expectedWidth ?? 0, height: result.expectedHeight ?? 0 }),
                renderDefault: result.renderDefault
              };
            }
            const { elementsGroup, renderDefault } = dealWithCustom(
              undefined, result, col, row, params.rect?.width ?? 0, params.rect?.height ?? 0,
              false, table.isAutoRowHeight(row), [0, 0, 0, 0], undefined, table
            );
            return { rootContainer: elementsGroup, renderDefault };
          }
        }
      }
      return { rootContainer: null, renderDefault: true };
    } : undefined;
    const style: Required<Column>['style'] = styleArg => {
      const resolved = Object.assign({}, cellStyles, VTableFeatureUtils.getSuspectedFnValue(i.style, styleArg)) as VTable.TYPES.ProgressBarStyleOption;
      if (item.cellType === 'progressbar' && resolved.barPadding == null && resolved.barBottom == null) {
        resolved.barPadding = 'auto';
        resolved.barHeight ??= 7;
        resolved.textAlign ??= 'right';
      }
      return resolved;
    };
    // 处理 editor
    let editor = item.editor;
    if (namespace && typeof editor === 'string') {
      // 已经带 namespace 的不重复加
      const suffix = `/${namespace}`;
      editor = editor.endsWith(suffix) ? editor : `${editor}${suffix}`;
    }
    return Object.assign({}, item, {
      style,
      customLayout,
      editor
    });
  });

  return columns;
}

const OnChainVTable = <Row extends WholeRow>(props: ParametersOne<React.FC<OnChainVTableProps<Row>>>) => {
  const renderTableDom = useRef<HTMLDivElement>(null);
  // key 是 editor/tooltip 自己的 this.element（vtable 定位好的 div），setPortalContent 触发下方
  // createPortal 把内容挂到对应元素上，antd context 沿 OnChainVTable 树流下
  const [portalContents, setPortalContents] = useState<Map<HTMLElement, React.ReactNode>>(new Map());
  const [uuid] = useState(generateSecureUUID);
  const namespace = useMemo(() => VTableFeatureUtils.getSuspectedFnValue(props.namespace, undefined) || uuid, []);
  const columns = useMemo(
    () => generateColumns({ namespace, propsColumns: props.columns, cellStyles: props.cellStyles, mosaic: props.mosaic }),
    [namespace, props.columns, props.cellStyles, props.mosaic]
  );
  const rowSelection = useMemo(() => resolvePlmRowSelection(props.rowSelection, props.theme),
    [props.rowSelection, props.theme]);
  const applied = useRef<{ table: ListTable<Row>; columns: Column[]; records: typeof props.records } | null>(null);
  useEffect(() => {
    const tableOptions: ConstructorParameters<typeof ListTable<Row>>[1] = {
      ...omit(props, 'tooltip'),
      tooltip: { enableAutoPoptip: false, isShowOverflowTextTooltip: false },
      namespace,
      menu: {
        ...props.menu,
        contextMenuItems: rightClickMenu.getCellMenu(props.menu?.contextMenuItems)
      },
      theme: plmTheme.extends({
        ...props.theme,
        bodyStyle: {
          ...props.theme?.bodyStyle,
          hover: {
            ...props.theme?.bodyStyle?.hover,
            // 默认整行同色；若开发者只给 cellBgColor，它也就是行悬浮色。
            inlineRowBgColor: props.theme?.bodyStyle?.hover?.inlineRowBgColor ??
              props.theme?.bodyStyle?.hover?.cellBgColor ?? PLM_HOVER_BG
          }
        }
      }),
      hover: {
        ...props.hover,
        highlightMode: props.hover?.highlightMode ?? 'row',
        disableHeaderHover: props.hover?.disableHeaderHover ?? true
      },
      rowSelection,
      columns
    };
    const tableInstance = new ListTable<Row>(renderTableDom.current!, tableOptions);
    // content=null 时移除 target；target 已经不在 DOM 里也清掉，避免脏数据
    tableInstance.setPortalContent = (target: HTMLElement | null, content: React.ReactNode | null) => {
      setPortalContents(prev => {
        const next = new Map(prev);
        if (target && content != null && target.isConnected) {
          next.set(target, content);
        } else if (target) {
          next.delete(target);
        }
        return next;
      });
    };
    props.extra?.onCreated?.({ tableInstance });
    const unregisterEditors = registerAll(tableInstance);
    applied.current = { table: tableInstance, columns, records: props.records };
    const clears = [
      generateFillHandle(tableInstance),
      rightClickMenu.generateDropDownMenu({ tableInstance }),
      generateTooltip(tableInstance, props.tooltip)
    ];
    return () => {
      applied.current = null;
      unregisterEditors();
      clears.forEach(clear => clear());
      // 解决严格模式的多次渲染导致下 vrender 内引用 events 错误
      try {
        tableInstance.release();
      } catch (err) {
        console.warn('[OnChainVTable] release() failed (vrender StrictMode bug):', err);
        tableInstance.isReleased = true;
      }
    };
  }, []);

  useEffect(() => {
    const current = applied.current;
    if (!current) return;
    const options = current.table.correctOptions;
    if (!isEqual(options.rowSelection, rowSelection)) {
      const next = { ...options, rowSelection, columns, editStyle: props.editStyle, iconfont: props.iconfont, mosaic: resolveMosaic(props.mosaic), records: current.table.records };
      current.table.updateOption(next);
      current.columns = columns;
      return;
    }
    if (current.columns !== columns || options.iconfont !== props.iconfont || !isEqual(options.editStyle, props.editStyle)) {
      options.mosaic = resolveMosaic(props.mosaic);
      options.editStyle = props.editStyle;
      options.iconfont = props.iconfont;
      current.table.updateColumns(columns);
      current.columns = columns;
    }
  }, [columns, props.editStyle, props.iconfont, rowSelection]);

  useEffect(() => {
    const current = applied.current;
    if (current && current.records !== props.records) {
      current.table.setRecords(props.records || []);
      current.records = props.records;
    }
  }, [props.records]);

  useIconfontReady(props.iconfont);

  return (
    <>
      <div
        ref={renderTableDom}
        className={`v-table-box ${props.className || ''}`}
        style={{ ...{ height: '100%', width: '100%', position: 'relative' }, ...props.style }}
      />
      {Array.from(portalContents.entries()).map(([target, content]) =>
        target && target.isConnected ? createPortal(content, target) : null
      )}
    </>
  );
};

export default OnChainVTable;
