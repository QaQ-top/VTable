import { graphicCreator } from '@visactor/vtable/es/vrender';
import type * as VTable from '@visactor/vtable';
import Cell from '../cell';
import Icon from '../icon';
import { ICON_DEFAULT_COLOR, ICON_DEFAULT_SIZE } from '@/const';
import { DEFAULT_DECORATION_COLOR, LATEST_TEXT_LINE_GAP } from '@visactor/vtable';

// inner 组件：把传入的 VGroup 直接返回。如果传了 children，decodeReactDom 会把
// children 追加到这个 group 上面；如果没传 children，外层 EditStyle 的 children
// 不会被追加进来（避免双重渲染）。
function EditStyleOnly(props: { attribute: { group: any }; children?: any }): any {
  return props.attribute.group;
}

// 把 children.props.attribute 里的 size / color / hoverColor 等字段抠出来用。
// 同时看 children.type 是不是 Icon：是 Icon 时用户传的 size 就当作「图标真实尺寸」
// 拿去算行高/划线；否则交给 VText，VText 的真实 bbox 要等 stage 渲染后才有。
function pickUserIconProps(children: any): { props: Record<string, any>; isIcon: boolean } {
  if (!children) return { props: {}, isIcon: false };
  const baseAttr = (children.props && children.props.attribute) || {};
  const out: Record<string, any> = {};
  for (const k of ['size', 'color', 'hoverColor', 'activeColor']) {
    if (typeof baseAttr[k] !== 'undefined') out[k] = baseAttr[k];
  }
  return { props: out, isIcon: children.type === Icon };
}

function buildStrikethrough(x: number, y: number, width: number, stroke: string): any {
  return graphicCreator.line?.({
    points: [
      { x, y },
      { x: x + width, y }
    ],
    stroke,
    lineWidth: 1
  }) as any;
}

// 把值渲染成可放入 group 的图形：children 是 Icon 时用 Icon 组件并显式
// setAttribute('x','y')（Icon 内部不读 attribute.x/y）；children 是 VText 时
// 走 VText，继承 themeText 的字号/行高/fill。返回 node 真实 height 给上层算
// 行高和划线 y 坐标，width 给划线 x 长度。
function renderValue(
  value: any,
  x: number,
  y: number,
  userIconProps: Record<string, any>,
  isIcon: boolean,
  cellStyle: Record<string, any>,
  themeText: Record<string, any>,
  maxLineWidth: number
): { node: any; height: number; isIcon: boolean; width: number } {
  if (isIcon) {
    const size = userIconProps.size ?? ICON_DEFAULT_SIZE;
    const color = userIconProps.color ?? ICON_DEFAULT_COLOR;
    const iconGroup = Icon({
      attribute: {
        type: value,
        size,
        color,
        ...(userIconProps.hoverColor ? { hoverColor: userIconProps.hoverColor } : {}),
        ...(userIconProps.activeColor ? { activeColor: userIconProps.activeColor } : {})
      }
    }) as any;
    iconGroup.setAttribute('x', x);
    iconGroup.setAttribute('y', y);
    return { node: iconGroup, height: size, isIcon: true, width: size };
  }

  const fontSize: number = cellStyle.fontSize ?? themeText.fontSize ?? 14;
  const lineHeight: number = cellStyle.lineHeight ?? themeText.lineHeight ?? fontSize;
  const fontFamily: string | undefined = cellStyle.fontFamily ?? themeText.fontFamily;
  const fillColor: string | undefined = cellStyle.color ?? themeText.fill;
  const t = graphicCreator.text({
    fontSize,
    lineHeight,
    fontFamily,
    fill: fillColor,
    textBaseline: 'top' as const,
    textAlign: 'left' as const,
    maxLineWidth,
    heightLimit: -1,
    whiteSpace: 'no-wrap' as const,
    lineClamp: undefined,
    text: String(value ?? ''),
    x,
    y
  } as any);
  // 文本宽度先按字符数粗估（VText 在 stage 渲染前拿不到精确 bbox）：
  // ASCII 按 fontSize*0.55，CJK 按 fontSize*1.0。后续 VTable 重渲时会按真实
  // VText AABB 重算（computeRowHeight 调用 customRender.expectedHeight）。
  const textStr = String(value ?? '');
  let approxWidth = 0;
  for (const ch of textStr) {
    approxWidth += ch.charCodeAt(0) > 0x7f ? fontSize * 1.0 : fontSize * 0.55;
  }
  return { node: t, height: lineHeight, isIcon: false, width: approxWidth };
}

type EditStyleProps = {
  attribute: { cellInfo?: VTable.TYPES.CustomRenderFunctionArg } & Record<string, any>;
  children?: any;
};

// 按 editStyleInfo 算本单元格所需最小高度（不依赖 VTable 内部计算），可由外部
// customRender 函数作为 expectedHeight 返回，让 VTable 把这一行撑高。
export function computeExpectedHeight(
  cellInfo: VTable.TYPES.CustomRenderFunctionArg,
  userIconProps: Record<string, any> = {},
  isIcon: boolean = false
): number {
  const info = (cellInfo as any)?.editStyleInfo;
  const cellHeight = cellInfo?.rect?.height ?? 0;
  if (!info) return cellHeight;

  const cellStyle: Record<string, any> = (cellInfo as any)?.table?._getCellStyle?.(cellInfo.col, cellInfo.row) ?? {};
  const themeText: Record<string, any> = (cellInfo as any)?.table?.theme?.text ?? {};
  const fontSize: number = cellStyle.fontSize ?? themeText.fontSize ?? 14;
  const lineHeight: number = cellStyle.lineHeight ?? themeText.lineHeight ?? fontSize;
  const padding: number[] = cellStyle.padding ?? themeText.padding ?? [0, 0, 0, 0];

  const rowH = (isIcon ? userIconProps.size ?? ICON_DEFAULT_SIZE : lineHeight);
  if (info.lineCount === 2) {
    return rowH * 2 + LATEST_TEXT_LINE_GAP + padding[0] + padding[2];
  }
  return Math.max(cellHeight, rowH + padding[0] + padding[2]);
}

export function EditStyle({ attribute, children }: EditStyleProps): any {
  const cellInfo = attribute?.cellInfo;
  const editStyleInfo = cellInfo?.editStyleInfo;

  if (!editStyleInfo) {
    // 无 editStyle 时也按 cellStyle/theme 的 padding 推一下 x，否则 Icon 这种
    // 没有自身 margin 的元素会贴 cell 左边缘。Cell 的 flex 容器不会自动应用 padding。
    const cellStyleForPassthrough: Record<string, any> =
      (cellInfo as any)?.table?._getCellStyle?.(cellInfo.col, cellInfo.row) ?? {};
    const themeTextForPassthrough: Record<string, any> = (cellInfo as any)?.table?.theme?.text ?? {};
    const passPadding: number[] =
      cellStyleForPassthrough.padding ?? themeTextForPassthrough.padding ?? [0, 0, 0, 0];
    const passPadX = passPadding[3] ?? 0;
    if (passPadX > 0) {
      const wrapper = graphicCreator.group?.({
        x: passPadX,
        y: passPadding[0] ?? 0,
        width: (cellInfo.rect?.width ?? 0) - passPadX - (passPadding[1] ?? 0),
        height: (cellInfo.rect?.height ?? 0) - (passPadding[0] ?? 0) - (passPadding[2] ?? 0),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start'
      } as any);
      return <EditStyleOnly attribute={{ group: wrapper }}>{children}</EditStyleOnly>;
    }
    return <Cell attribute={{ cellInfo }}>{children}</Cell>;
  }

  const { latestValue, compareValue, isDeletion, lineCount, primaryColor, decorationColor } = editStyleInfo;
  const stroke = decorationColor ?? DEFAULT_DECORATION_COLOR;
  const cellWidth = cellInfo.rect?.width ?? 0;
  const cellHeight = cellInfo.rect?.height ?? 0;

  const cellStyle: Record<string, any> = (cellInfo as any)?.table?._getCellStyle?.(cellInfo.col, cellInfo.row) ?? {};
  const themeText: Record<string, any> = (cellInfo as any)?.table?.theme?.text ?? {};
  const fontSize: number = cellStyle.fontSize ?? themeText.fontSize ?? 14;
  const lineHeight: number = cellStyle.lineHeight ?? themeText.lineHeight ?? fontSize;
  const padding: number[] = cellStyle.padding ?? themeText.padding ?? [0, 0, 0, 0];
  const maxLineWidth: number = cellWidth - (padding[1] ?? 0) - (padding[3] ?? 0);
  const textX = padding[3] ?? 0;
  const { props: userIconProps, isIcon: childrenIsIcon } = pickUserIconProps(children);

  const group = graphicCreator.group?.({
    display: 'relative',
    width: cellWidth,
    height: cellHeight,
    cellInfo
  } as any);

  if (lineCount === 1 && !isDeletion) {
    const textY = Math.max(0, (cellHeight - lineHeight) / 2);
    const r = renderValue(latestValue, textX, textY, userIconProps, childrenIsIcon, cellStyle, themeText, maxLineWidth);
    r.node.name = 'text-new';
    if (!r.isIcon) {
      if (primaryColor) r.node.setAttribute('fill', primaryColor);
      r.node.setAttribute('fontStyle', 'italic');
    }
    group.appendChild(r.node);
  } else if (lineCount === 1 && isDeletion) {
    const textY = Math.max(0, (cellHeight - lineHeight) / 2);
    const r = renderValue(compareValue, textX, textY, userIconProps, childrenIsIcon, cellStyle, themeText, maxLineWidth);
    r.node.name = 'text-old';
    group.appendChild(r.node);
    // 划线：宽度=渲染节点真实 width（图标=size，文本=粗估字符宽）
    const lineY = textY + r.height / 2;
    const line = buildStrikethrough(textX, lineY, Math.max(r.width, 4), stroke);
    if (line) {
      line.name = 'strikethrough';
      group.appendChild(line);
    }
  } else {
    // 用图标时按图标真实高度（userIconProps.size ?? ICON_DEFAULT_SIZE）算行高 / 居中 /
    // 删除线 y，保留与文本同样的视觉节奏。
    const iconSize = userIconProps.size ?? ICON_DEFAULT_SIZE;
    const firstLineHeight = childrenIsIcon ? iconSize : lineHeight;
    const secondLineHeight = childrenIsIcon ? iconSize : lineHeight;
    const startY = Math.max(0, (cellHeight - firstLineHeight - LATEST_TEXT_LINE_GAP - secondLineHeight) / 2);
    const compareY = startY + firstLineHeight + LATEST_TEXT_LINE_GAP;
    const lineY = compareY + secondLineHeight / 2;

    const latestR = renderValue(latestValue, textX, startY, userIconProps, childrenIsIcon, cellStyle, themeText, maxLineWidth);
    latestR.node.name = 'text-new';
    if (!latestR.isIcon) {
      if (primaryColor) latestR.node.setAttribute('fill', primaryColor);
      latestR.node.setAttribute('fontStyle', 'italic');
    }
    group.appendChild(latestR.node);

    const compareR = renderValue(compareValue, textX, compareY, userIconProps, childrenIsIcon, cellStyle, themeText, maxLineWidth);
    compareR.node.name = 'text-old';
    group.appendChild(compareR.node);

    // 删除线：宽度=渲染节点真实 width（图标=size，文本=粗估字符宽）
    const line = buildStrikethrough(textX, lineY, Math.max(compareR.width, 4), stroke);
    if (line) {
      line.name = 'strikethrough';
      group.appendChild(line);
    }
  }

  return <EditStyleOnly attribute={{ group }} />;
}

export default Object.assign(EditStyle, { computeExpectedHeight });