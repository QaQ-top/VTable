import { VText } from '@visactor/vtable';
import { VTableFeatureUtils } from '../table/feature';
import { WholeRow } from '../table/feature/types';
import Cell from './cell';
import { CellInfo, RenderParams } from './types';
import EditStyle from './edit-style';

export default function Link<Row extends WholeRow>({
  attribute: { cellInfo }
}: {
  attribute: { cellInfo: CellInfo<Row>['cellInfo'] };
}): any {
  const cellStyles = VTableFeatureUtils.getCellTextStyles(cellInfo);
  const fill = {
    current: ''
  };
  return (
    <EditStyle attribute={{ cellInfo }}>
      <VText
        attribute={{
          cellInfo,
          ...cellStyles,
          text: cellInfo?.value,
          fill: '#0568b9',
          textBaseline: 'top',
          ellipsis: true,
          lineHeight: '150%',
          cursor: 'pointer',
          disableAutoClipedPoptip: true
        }}
        onClick={e => {
          console.log(e, '1 onClick');
        }}
        onMouseDown={({ currentTarget }) => {
          currentTarget.setAttribute('fill', '#024780');
          currentTarget.stage?.renderNextFrame();
        }}
        onMouseUp={({ currentTarget }) => {
          currentTarget.setAttribute('fill', '#0568b9');
          currentTarget.stage?.renderNextFrame();
        }}
        onMouseEnter={({ currentTarget }) => {
          fill.current = currentTarget.attribute.fill;
          currentTarget.setAttribute('underline', 1);
          currentTarget.setAttribute('fill', '#0568b9');
          currentTarget.stage?.renderNextFrame();
        }}
        onMouseLeave={function (params) {
          const { currentTarget } = params;
          currentTarget.setAttribute('fill', fill.current);
          currentTarget.setAttribute('underline', 0);
          currentTarget.stage?.renderNextFrame();
          fill.current = '';
        }}
      />
    </EditStyle>
  );
}
