import type { ReactElement } from 'react';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { createEditStyleGraphic } from '../edit-style';
import { nonNegativeSize, positiveSize, resolveRenderOption } from '../render-utils';
import type { RenderCellInfo, RenderValue, RenderOption } from '../render-utils';

export interface StatusDotProps {
  cellInfo: RenderCellInfo;
  /** 不返回颜色即隐藏；状态值含义和配色由业务层提供。 */
  color: RenderOption<string | undefined | null>;
  size?: number;
  borderColor?: RenderOption<string>;
  borderWidth?: number;
  align?: 'left' | 'center' | 'right';
}

export default function StatusDot({ attribute }: { attribute: StatusDotProps }): ReactElement {
  const { cellInfo, color, align } = attribute;
  const size = positiveSize(attribute.size, 10);
  const getColor = (value: RenderValue) => {
    if (value == null || value === '') return undefined;
    return resolveRenderOption(color, value, cellInfo);
  };

  // 隐藏状态是合法业务值（例如未签出），不应留下一个空的对比行。
  let editStyleInfo = cellInfo.editStyleInfo;
  if (editStyleInfo?.lineCount === 2) {
    const hasLatest = !!getColor(editStyleInfo.latestValue);
    const hasPrevious = !!getColor(editStyleInfo.compareValue);
    if (!hasLatest && !hasPrevious) {
      editStyleInfo = undefined;
    } else if (hasLatest !== hasPrevious) {
      editStyleInfo = { ...editStyleInfo, lineCount: 1, isDeletion: !hasLatest };
    }
  }

  const group = createEditStyleGraphic({
    cellInfo: { ...cellInfo, editStyleInfo },
    graphicSize: size,
    fitContent: true,
    align,
    renderValue: ({ value, maxLineWidth }) => {
      const fill = getColor(value);
      const diameter = Math.min(size, maxLineWidth);
      if (!fill || diameter <= 0) return graphicCreator.group({ width: 0, height: 0, pickable: false });
      // 留出红线两端，红色状态点也能看清删除标记。
      const overhang = Math.min(2, Math.max(0, (maxLineWidth - diameter) / 2));
      const stroke = resolveRenderOption(attribute.borderColor, value, cellInfo);
      const border = stroke ? Math.min(nonNegativeSize(attribute.borderWidth, 1), diameter / 2) : 0;
      const dot = graphicCreator.group({
        width: diameter + overhang * 2,
        height: diameter,
        pickable: false,
        childrenPickable: false
      });
      dot.appendChild(
        graphicCreator.circle({
          x: overhang + diameter / 2,
          y: diameter / 2,
          radius: (diameter - border) / 2,
          fill,
          stroke,
          lineWidth: border,
          pickable: false
        })
      );
      return dot;
    }
  });
  return group as unknown as ReactElement;
}
