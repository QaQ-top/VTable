import { VTableFeatureUtils } from '../table/feature';
import { WholeRow } from '../table/feature/types';
import Cell from './cell';
import { RenderParams } from './types';

export default function Link<Row extends WholeRow>(...[{ VText }, cellInfo]: RenderParams<Row>): any {
  const cellStyles = VTableFeatureUtils.getCellTextStyles(cellInfo);
  return (
    <Cell<Row> attribute={{ cellInfo }}>
      <VText
        attribute={{
          ...cellStyles,
          text: cellInfo.value,
          fill: '#0568b9',
          textBaseline: 'top',
          ellipsis: true,
          lineHeight: '150%',
          disableAutoClipedPoptip: true,
          cellInfo,
        }}
        stateProxy={(stateName) => {
          if (stateName == 'hover') {
            return {
              cursor: 'pointer',
              fill: '#0568b9',
              underline: 1,
            };
          }
          if (stateName == 'down') {
            return {
              fill: '#024780',
            };
          }

          return {};
        }}
        onClick={(e) => {
          console.log(e, '1 onClick');
        }}
        onMouseDown={({ currentTarget }) => {
          currentTarget.addState('down', true, false);
          currentTarget.stage?.renderNextFrame();
        }}
        onMouseUp={({ currentTarget }) => {
          currentTarget.removeState('down', false);
          currentTarget.stage?.renderNextFrame();
        }}
        onMouseEnter={({ currentTarget }) => {
          currentTarget.addState('hover', true, false);
          currentTarget.stage?.renderNextFrame();
        }}
        onMouseLeave={function (params) {
          const { currentTarget } = params;
          currentTarget.removeState('hover', false);
          currentTarget.removeState('down', false);
          currentTarget.stage?.renderNextFrame();
        }}
      />
    </Cell>
  );
}