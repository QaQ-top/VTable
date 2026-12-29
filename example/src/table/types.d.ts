import { WholeRow } from './feature/types';
import { ListTable } from './ListTable';
import * as VTable from '@visactor/vtable';
import { TableEventHandlersEventArgumentMap } from '@visactor/vtable/es/ts-types/events';
import { ColumnsDefine } from '@visactor/vtable';
import {
  IGraphic,
  IStage,
  IArc3dGraphicAttribute,
  IArcGraphicAttribute,
  IAreaGraphicAttribute,
  ICircleGraphicAttribute,
  IGlyphGraphicAttribute,
  IGroupGraphicAttribute,
  IImageGraphicAttribute,
  ILineGraphicAttribute,
  IPathGraphicAttribute,
  IPolygonGraphicAttribute,
  IPyramid3dGraphicAttribute,
  IRect3dGraphicAttribute,
  IRectGraphicAttribute,
  IRichTextGraphicAttribute,
  ISymbolGraphicAttribute,
  ITextGraphicAttribute,
  REACT_TO_CANOPUS_EVENTS,
  IGraphicAttribute
} from '@visactor/vtable/es/vrender';
import { ListTable } from './ListTable';
import { BaseCellInfo, ITextStyleOption } from '@visactor/vtable/es/ts-types';
import { VTableTooltipOptions, WholeRow } from './feature/types';
import { CSSProperties } from 'react';

/** 包装组件通用 props：标准 DOM/React 属性 */
interface BaseComponentProps<T = any> {
  className?: string;
  children?: React.ReactNode;
  id?: string;
  ref?: React.Ref<T>;
  style?: CSSProperties;
}

/** useStore 内部状态：实例化后的 tableInstance 引用 */
export interface TableStore<Row extends WholeRow> {
  tableInstance: ListTable<Row> | null;
}

/** 列定义：render 接收 VTable namespace + 16 个图形构造器，输出 ICustomLayoutObj */
export type VTableColumn<Row extends WholeRow> = {
  field: string | number;
  editor?: string | IEditor | ((args: BaseCellInfo & { table: ListTable<Row> }) => string | IEditor);
  render?: (
    vTable: Omit<
      typeof VTable,
      | 'VArc'
      | 'VArc3d'
      | 'VArea'
      | 'VCircle'
      | 'VGroup'
      | 'VGlyph'
      | 'VImage'
      | 'VLine'
      | 'VPath'
      | 'VPolygon'
      | 'VPyramid3d'
      | 'VRect'
      | 'VRect3d'
      | 'VSymbol'
      | 'VText'
      | 'VRichText'
    > &
      HasEventComponent<Row>,
    cellInfo: VTable.TYPES.CustomRenderFunctionArg<ListTable<Row>>
  ) => VTable.TYPES.ICustomLayoutObj;
} & Omit<ColumnsDefine[0], 'customLayout' | 'field' | 'editor'>;

export interface MosaicOptions {
  value: string | string[];
  /** value mode requires independently authorized version values. */
  scope: 'cell' | 'value';
  color: string;
  width: number;
  height: number;
}

export type MosaicConfig = boolean | null | Partial<MosaicOptions>;

/**
 * OnChainVTable 顶层 props。在 VTable 原生 options 基础上：
 * Omit columns/menu/tooltip/records（wrapper 二次加工），加 OnChain 专属字段
 */
export interface OnChainVTableProps<Row extends WholeRow>
  extends Omit<VTable.TYPES.ListTableConstructorOptions, 'columns' | 'menu' | 'tooltip' | 'records'>,
    BaseComponentProps {
  /** 行唯一键；构造时同步成 string 存到 ListTable.rowKey */
  rowKey: string | (() => string);
  /** 默认启用，false/null 禁用，对象合并默认配置。 */
  mosaic?: MosaicConfig;
  columns: VTableColumn<Row>[];
  /** 右键菜单 + 列头下拉菜单高亮配置 */
  menu?: Menu;
  records?: Row[];
  /** 实例命名空间；多个 OnChainVTable 共存时用于隔离 */
  namespace?: string | (() => string);
  /** 自渲染 tooltip：format 和 template 均使用 Ant Design Tooltip */
  tooltip?: VTableTooltipOptions;
  /** 单元格统一样式，generateColumns 注入到每列 style */
  cellStyles?: ITextStyleOption;
  /** 额外钩子：onCreated 在 ListTable 构造完成后回调 */
  extra?: {
    onCreated?: (param: { tableInstance: ListTable<Row> }) => void;
  };
  /** 图标地址，传true时默认: /font/iconfont.js */
  iconfont?: string | boolean;
}

/** VTable 所有原生事件名（mousemove_cell / sort_click / change_cell_value 等） */
type CustomEventName = keyof TableEventHandlersEventArgumentMap;
/** 图形 attribute.event 上的事件 map；this 是 ListTable；返回 false 阻断冒泡 */
type CustomEvent<K extends CustomEventName, Row extends WholeRow> = {
  [P in K]?: (this: ListTable<Row>, params: Parameters<VTable.TYPES.TableEventListener<P>>[0]) => void | false;
};
/** 图形注入字段：event 让事件回流到 VTable 系统，cellInfo 提供当前单元格上下文 */
type CustomAttribute<Row extends WholeRow> = {
  event?: CustomEvent<CustomEventName, Row>;
  cellInfo?: VTable.TYPES.CustomRenderFunctionArg;
};

/** VRender 图形 props：attribute/stateProxy/children + React 风格事件 */
type IDefaultGraphicParamsType<T extends Partial<IGraphicAttribute> = Partial<IGraphicAttribute>> = {
  attribute?: T;
  stateProxy?: (stateName: string, targetStates?: string[]) => Partial<T>;
  children?: any;
  name?: string;
  id?: string;
} & IEventParamsType<T>;

/** VRender 多坐标系下的点（canvas/client/global/layer/movement/offset/page/screen/viewprot） */
type Coordinate = { x: number; y: number };

/** VRender 的 onClick/onMouseMove 等 React 风格事件；this 是绑定的 IGraphic<T> */
type IEventParamsType<T extends Partial<IGraphicAttribute> = Partial<IGraphicAttribute>> = {
  [t in keyof typeof REACT_TO_CANOPUS_EVENTS]?: (
    this: IGraphic<T>,
    event: {
      currentTarget: IGraphic;
      target: IStage;
      canvas: Coordinate;
      client: Coordinate;
      global: Coordinate;
      layer: Coordinate;
      movement: Coordinate;
      offset: Coordinate;
      page: Coordinate;
      screen: Coordinate;
      viewprot: Coordinate;
    }
  ) => void;
};
/** 列 render 可用的 16 个图形构造器：VRender 图形 + CustomAttribute<Row> 钩子 */
interface HasEventComponent<Row extends WholeRow> {
  VArc(params: IDefaultGraphicParamsType<IArcGraphicAttribute & CustomAttribute<Row>>): any;
  VArc3d(params: IDefaultGraphicParamsType<IArc3dGraphicAttribute & CustomAttribute<Row>>): any;
  VArea(params: IDefaultGraphicParamsType<IAreaGraphicAttribute & CustomAttribute<Row>>): any;
  VCircle(params: IDefaultGraphicParamsType<ICircleGraphicAttribute & CustomAttribute<Row>>): any;
  VGroup(params: IDefaultGraphicParamsType<IGroupGraphicAttribute & CustomAttribute<Row>>): any;
  VGlyph(params: IDefaultGraphicParamsType<IGlyphGraphicAttribute & CustomAttribute<Row>>): any;
  VImage(params: IDefaultGraphicParamsType<IImageGraphicAttribute & CustomAttribute<Row>>): any;
  VLine(params: IDefaultGraphicParamsType<ILineGraphicAttribute & CustomAttribute<Row>>): any;
  VPath(params: IDefaultGraphicParamsType<IPathGraphicAttribute & CustomAttribute<Row>>): any;
  VPolygon(params: IDefaultGraphicParamsType<IPolygonGraphicAttribute & CustomAttribute<Row>>): any;
  VPyramid3d(params: IDefaultGraphicParamsType<IPyramid3dGraphicAttribute & CustomAttribute<Row>>): any;
  VRect(params: IDefaultGraphicParamsType<IRectGraphicAttribute & CustomAttribute<Row>>): any;
  VRect3d(params: IDefaultGraphicParamsType<IRect3dGraphicAttribute & CustomAttribute<Row>>): any;
  VSymbol(params: IDefaultGraphicParamsType<ISymbolGraphicAttribute & CustomAttribute<Row>>): any;
  VText(params: IDefaultGraphicParamsType<ITextGraphicAttribute & CustomAttribute<Row>>): any;
  VRichText(params: IDefaultGraphicParamsType<IRichTextGraphicAttribute & CustomAttribute<Row>>): any;
}

type BasisMenu = Required<VTable.TYPES.ListTableConstructorOptions>['menu'];
/** 菜单项叠加 show?:false 用于"隐藏默认项"（见 VTableFeatureUtils.mergeMenu） */
type CanHideTypeMenu = VTable.TYPES.MenuListItem & { show?: false };
interface Menu extends BasisMenu {
  /**
   * 右键菜单项：与默认菜单合并；同 menuKey 覆盖默认项；show:false 隐藏默认项。
   * 静态数组全单元格追加；函数形式按 (field,row,col) 动态生成
   */
  contextMenuItems?: CanHideTypeMenu[] | ((field: string, row: number, col: number) => CanHideTypeMenu[]);
  /** 列头下拉菜单高亮选中 */
  dropDownMenuHighlight?: { field: string; menuKey: string }[];
}
