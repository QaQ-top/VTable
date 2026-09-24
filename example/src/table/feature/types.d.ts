import * as VTable from '@visactor/vtable';
import { TooltipOptions } from '@visactor/vtable/es/ts-types/tooltip';
import { Placement } from '@/const';

export type WholeRow = Record<string, any> & {
  /** 临时修改数据的类型 */ 
  dataType?: 'add' | 'del' | 'update';
  /** 只有 update 会有 newVal */
  newVal?: Record<string, any>;
  /** 服务端数据类型 */
  optType?: 'add' | 'del' | 'update' | 'replace';
  inProcess?: Record<string, any>;
};

export type VTableTooltipOptions = Omit<TooltipOptions, 'content' | 'position' | 'referencePosition' | 'style'> & {
  format?: (cellInfo: Omit<VTable.TYPES.MousePointerCellEvent, 'target'> & { targetText?: string }) => string;
  template?: (
    cellInfo: Omit<VTable.TYPES.MousePointerCellEvent, 'target'> & { targetText?: string }
  ) => React.ReactNode;
  referencePosition?: {
    placement?: Placement;
  };
  style?: {
    bgColor?: string;
    fontSize?: number;
    fontFamily?: string;
    color?: string;
    padding?: number[];
    maxWidth?: number;
    maxHeight?: number;
  };
};
