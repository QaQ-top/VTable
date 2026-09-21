import { graphicCreator } from '@visactor/vtable/es/vrender';
import { CellProps, FCParams } from './types';
import React from 'react';
import { WholeRow } from '../table/feature/types';
import { VTableFeatureUtils } from '../table/feature';

export default function Cell<Row extends WholeRow>(props: FCParams<CellProps<Row>>): React.ReactElement {
  const { attribute } = props;
  const cellInfo = attribute!.cellInfo;
  const cellStyles = VTableFeatureUtils.getCellGroupStyles(cellInfo);
  return (graphicCreator.group?.(
    Object.assign(
      { display: 'flex', alignItems: 'center', justifyContent: 'flex-start', ...cellStyles },
      cellInfo ? { width: cellInfo.rect?.width, height: cellInfo.rect?.height } : { undefined },
      attribute,
    ),
  ) as unknown) as React.ReactElement;
}