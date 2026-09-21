import * as VTable from '@visactor/vtable';
import { TooltipOptions } from '@visactor/vtable/es/ts-types/tooltip';
import { Placement } from '@/const';

export type WholeRow = Record<string, any> & { __type?: 'title' | 'button' | 'empty' };

export type VTableTooltipOptions = Omit<TooltipOptions, 'content' | 'position' | 'referencePosition' | 'style'> & {
  format?: (cellInfo: Omit<VTable.TYPES.MousePointerCellEvent, 'target'> & { targetText?: string }) => string;
  template?: (cellInfo: Omit<VTable.TYPES.MousePointerCellEvent, 'target'> & { targetText?: string }) => React.ReactNode;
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