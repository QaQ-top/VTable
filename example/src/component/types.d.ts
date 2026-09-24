import { WholeRow } from '../table/feature/types';
import { CustomAttribute, VTableColumn } from '../table/types';
import { IDefaultGraphicParamsType, IGroupGraphicAttribute } from '@visactor/vtable/es/vrender';

export type Render<Row extends WholeRow> = VTableColumn<Row>['render'];
export type RenderParams<Row> = Parameters<Render<Row>>;
export type RenderComponents<Row> = Parameters<Render<Row>>[0];
export type RenderCellInfo<Row> = Parameters<Render<Row>>[1];
export type RenderReturn = VTable.TYPES.ICustomLayoutObj;

type CellInfo<Row> = Omit<Required<CustomAttribute<Row>>, 'event'>;

export type CellProps<Row> = IDefaultGraphicParamsType<IGroupGraphicAttribute & CellInfo<Row>>;

export type FCParams<T> = Parameters<React.FC<T & { children?: React.ReactNode }>>[0];