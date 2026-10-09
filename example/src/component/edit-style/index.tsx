import { graphicCreator } from '@visactor/vtable/es/vrender';
import { REACT_TO_CANOPUS_EVENTS } from '@visactor/vrender-kits/jsx/graphicType';
import type * as VTable from '@visactor/vtable';
import type { Bounds, Matrix } from '@visactor/vutils';
import Cell from '../cell';
import Icon from '../icon';
import { ICON_DEFAULT_COLOR, ICON_DEFAULT_SIZE } from '@/const';
import { DEFAULT_DECORATION_COLOR, LATEST_TEXT_LINE_GAP } from '@visactor/vtable';
import { SelectProps } from 'antd';

// vrender IGraphic 上没声明但 EditStyle 内部需要的字段；用一个窄接口包一层，
// 避免在 hook 里反复 `as any`。
type EditStyleTextGraphic = {
  on(event: string, handler: () => void): void;
  attribute?: {
    fill?: string;
    underline?: number;
    text?: string | number;
    [k: string]: any;
  };
  stage?: { dirtyBounds: Bounds; dirty(b: Bounds): void };
  AABBBounds: Bounds;
  globalTransMatrix: Matrix;
  addUpdateShapeAndBoundsTag?(): void;
  tryUpdateAABBBounds?(): Bounds;
};

// 透传组件，把传入的 group 原样返回；不传 children 时外层 children 不会被 append，避免双重渲染
function EditStyleOnly(props: { attribute: { group: any }; children?: any }): any {
  return props.attribute.group;
}

// 从 children.props.attribute 抠出 size/color/hoverColor/activeColor；识别 children.type === Icon
function pickUserIconProps(children: any): { props: Record<string, any>; isIcon: boolean } {
  if (!children) return { props: {}, isIcon: false };
  const baseAttr = (children.props && children.props.attribute) || {};
  const out: Record<string, any> = {};
  for (const k of ['size', 'color', 'hoverColor', 'activeColor']) {
    if (typeof baseAttr[k] !== 'undefined') out[k] = baseAttr[k];
  }
  return { props: out, isIcon: children.type === Icon };
}

// pickable:false → 删除线不拾取，鼠标穿透到底下 VText
function buildStrikethrough(x: number, y: number, width: number, stroke: string): any {
  return graphicCreator.line?.({
    points: [
      { x, y },
      { x: x + width, y }
    ],
    stroke,
    lineWidth: 1,
    pickable: false
  }) as any;
}

// children 是 Icon 用 Icon 组件 + 显式 setAttribute('x','y')；其他走 VText。
// isDisableListeners 只控制事件（双行删除行不响应 onXxx）；
// attribute（fill/cursor/underline/...）任何时候都从 children.props.attribute 全展开透传，跟事件独立。
function renderValue(
  value: any,
  x: number,
  y: number,
  userIconProps: Record<string, any>,
  isIcon: boolean,
  cellStyle: Record<string, any>,
  themeText: Record<string, any>,
  maxLineWidth: number,
  isDisableListeners: boolean = false,
  children?: any,
  options?: SelectProps['options']
): { node: any; height: number; isIcon: boolean; width: number } {
  if (options) {
    const matched = options.find(o => o.value === value);
    if (matched) value = matched.label;
  }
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
    if (isDisableListeners) {
      iconGroup.removeAllListeners?.();
      // event-manager 不冒泡 cursor，group 和子 path 都要设 default
      const setCursorDefault = (n: any) => n?.setAttribute?.('cursor', 'default');
      setCursorDefault(iconGroup);
      const children = (iconGroup as any).children as any[] | undefined;
      if (children) {
        for (const c of children) setCursorDefault(c);
      }
      // 包一层 add：拦截 iconfont 异步 fillGroup 后加入的 path
      const origAdd = iconGroup.add?.bind(iconGroup);
      if (typeof origAdd === 'function') {
        iconGroup.add = (g: any) => {
          setCursorDefault(g);
          const sub = (g as any)?.children as any[] | undefined;
          if (sub) for (const c of sub) setCursorDefault(c);
          return origAdd(g);
        };
      }
    }
    return { node: iconGroup, height: size, isIcon: true, width: size };
  }

  const fontSize: number = cellStyle.fontSize ?? themeText.fontSize;
  const lineHeight: number = cellStyle.lineHeight ?? themeText.lineHeight ?? fontSize;
  const fontFamily: string | undefined = cellStyle.fontFamily ?? themeText.fontFamily;
  const childProps = (children && children.props) || {};
  const userAttr = childProps?.attribute ?? {};
  // children.props.attribute 全展开传给 VText，业务组件传的 fill/cursor/underline/... 都生效；
  // EditStyle 自己负责的字段（fontSize/text/x/y 等）后写覆盖用户值。
  // isDisableListeners（双行删除行）强制 cursor:default，避免业务组件传过来的 pointer 穿透到底层
  const t = graphicCreator.text({
    ...userAttr,
    ...(isDisableListeners ? { cursor: 'default' as const } : {}),
    fontSize,
    lineHeight,
    fontFamily,
    textBaseline: 'top' as const,
    textAlign: 'left' as const,
    maxLineWidth,
    heightLimit: -1,
    whiteSpace: 'no-wrap' as const,
    lineClamp: undefined,
    text: String(value ?? ''),
    x,
    y
  });
  // children.props 里的 onXxx 绑到自建 VText（currentTarget = t）；
  // isDisableListeners（双行删除行）只摘事件，attribute（fill/cursor/underline）不受影响。
  if (!isDisableListeners) {
    for (const k of Object.keys(childProps)) {
      const en = REACT_TO_CANOPUS_EVENTS[k];
      const fn = childProps[k];
      if (!en || typeof fn !== 'function' || typeof t.on !== 'function') continue;
      t.on(en, fn);
    }
  }
  // 修复 hover 下划线不显示：
  //   vrender 的 AABB 缓存快分支（updateHorizontalMultilineAABBBounds cache 命中时
  //   直接用 layoutData.bbox 重设 _AABBBounds）不包含 underline 像素行；
  //   fill/underline/text 走 setAttribute 时 cache 不失效，stage 默认不会 dirty
  //   underline 像素行 → 被 dirtyBounds clip 掉。
  //   在 afterAttributeUpdate 里用单字段 key 比对，仅当 fill/underline/text
  //   真的变化时 stage.dirty 一次扩展后的 AABB（含 underline 行余量）。
  const tg = t as unknown as EditStyleTextGraphic;
  if (typeof tg.on === 'function') {
    let prevKey = '';
    tg.on('afterAttributeUpdate', () => {
      const attr = tg.attribute;
      const key = attr ? `${attr.fill}|${attr.underline}|${attr.text}` : '';
      if (key === prevKey) return;
      prevKey = key;
      const stage = tg.stage;
      if (!stage || !stage.dirtyBounds) return;
      const lb = tg.AABBBounds;
      const gtm = tg.globalTransMatrix;
      if (!lb || !gtm) return;
      const expand = (attr?.underline || 0) + 2;
      const dirty = lb.clone();
      dirty.setValue(lb.x1, lb.y1, lb.x2, lb.y2 + expand);
      dirty.transformWithMatrix(gtm);
      if (!dirty.empty()) stage.dirty(dirty);
    });
  }
  // 文本宽度先粗估：ASCII fontSize*0.55，CJK fontSize*1.0
  const textStr = String(value ?? '');
  let approxWidth = 0;
  for (const ch of textStr) {
    approxWidth += ch.charCodeAt(0) > 0x7f ? fontSize * 1.0 : fontSize * 0.55;
  }
  // 强制算 AABB 取真实可见宽度（被 maxLineWidth 截断后到 ... 结束）；
  // 否则划线会按 approxWidth 一路画到 cell 右边缘，跟源代码里用 AABBBounds.width() 不一致
  tg.addUpdateShapeAndBoundsTag?.();
  tg.tryUpdateAABBBounds?.();
  const realWidth = tg.AABBBounds?.width() > 0 ? tg.AABBBounds.width() : approxWidth;
  return { node: t, height: lineHeight, isIcon: false, width: realWidth };
}

type EditStyleProps = {
  attribute: { cellInfo?: VTable.TYPES.CustomRenderFunctionArg; options?: SelectProps['options'] } & Record<
    string,
    any
  >;
  children?: any;
};

// 算本单元格最小高度，可作为 customRender 的 expectedHeight，让 VTable 把行撑高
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
  const fontSize: number = cellStyle.fontSize ?? themeText.fontSize;
  const lineHeight: number = cellStyle.lineHeight ?? themeText.lineHeight ?? fontSize;
  const padding: number[] = cellStyle.padding ?? themeText.padding;

  const rowH = isIcon ? userIconProps.size ?? ICON_DEFAULT_SIZE : lineHeight;
  if (info.lineCount === 2) {
    return rowH * 2 + LATEST_TEXT_LINE_GAP + padding[0] + padding[2];
  }
  return Math.max(cellHeight, rowH + padding[0] + padding[2]);
}

export function EditStyle({ attribute, children }: EditStyleProps): any {
  const cellInfo = attribute?.cellInfo;
  const editStyleInfo = cellInfo?.editStyleInfo;

  if (!editStyleInfo) {
    // 无 editStyle 时也按 padding 推 x，否则 Icon 这种无 margin 元素贴 cell 左边缘
    const cellStyleForPassthrough: Record<string, any> =
      (cellInfo as any)?.table?._getCellStyle?.(cellInfo.col, cellInfo.row) ?? {};
    const themeTextForPassthrough: Record<string, any> = (cellInfo as any)?.table?.theme?.text ?? {};
    const passPadding: number[] = cellStyleForPassthrough.padding ?? themeTextForPassthrough.padding;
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
  const options = attribute?.options;

  const cellStyle: Record<string, any> = (cellInfo as any)?.table?._getCellStyle?.(cellInfo.col, cellInfo.row) ?? {};
  const themeText: Record<string, any> = (cellInfo as any)?.table?.theme?.text ?? {};
  const fontSize: number = cellStyle.fontSize ?? themeText.fontSize;
  const lineHeight: number = cellStyle.lineHeight ?? themeText.lineHeight ?? fontSize;
  const padding: number[] = cellStyle.padding ?? themeText.padding;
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
    const r = renderValue(
      latestValue,
      textX,
      textY,
      userIconProps,
      childrenIsIcon,
      cellStyle,
      themeText,
      maxLineWidth,
      false,
      children,
      options
    );
    r.node.name = 'text-new';
    if (!r.isIcon) {
      if (primaryColor) r.node.setAttribute('fill', primaryColor);
      r.node.setAttribute('fontStyle', 'italic');
    }
    group.appendChild(r.node);
  } else if (lineCount === 1 && isDeletion) {
    const textY = Math.max(0, (cellHeight - lineHeight) / 2);
    // 单行删除 = 撤销锚点，保留 children 的 cursor / 事件
    const r = renderValue(
      compareValue,
      textX,
      textY,
      userIconProps,
      childrenIsIcon,
      cellStyle,
      themeText,
      maxLineWidth,
      false,
      children,
      options
    );
    r.node.name = 'text-old';
    group.appendChild(r.node);
    const lineY = textY + r.height / 2;
    const line = buildStrikethrough(textX, lineY, Math.max(r.width, 4), stroke);
    if (line) {
      line.name = 'strikethrough';
      group.appendChild(line);
    }
  } else {
    // 用图标时按图标真实高度算行高 / 居中 / 删除线 y，保留与文本同样的视觉节奏
    const iconSize = userIconProps.size ?? ICON_DEFAULT_SIZE;
    const firstLineHeight = childrenIsIcon ? iconSize : lineHeight;
    const secondLineHeight = childrenIsIcon ? iconSize : lineHeight;
    const startY = Math.max(0, (cellHeight - firstLineHeight - LATEST_TEXT_LINE_GAP - secondLineHeight) / 2);
    const compareY = startY + firstLineHeight + LATEST_TEXT_LINE_GAP;
    const lineY = compareY + secondLineHeight / 2;

    const latestR = renderValue(
      latestValue,
      textX,
      startY,
      userIconProps,
      childrenIsIcon,
      cellStyle,
      themeText,
      maxLineWidth,
      false,
      children,
      options
    );
    latestR.node.name = 'text-new';
    if (!latestR.isIcon) {
      if (primaryColor) latestR.node.setAttribute('fill', primaryColor);
      latestR.node.setAttribute('fontStyle', 'italic');
    }
    group.appendChild(latestR.node);

    const compareR = renderValue(
      compareValue,
      textX,
      compareY,
      userIconProps,
      childrenIsIcon,
      cellStyle,
      themeText,
      maxLineWidth,
      true,
      children,
      options
    );
    compareR.node.name = 'text-old';
    group.appendChild(compareR.node);

    const line = buildStrikethrough(textX, lineY, Math.max(compareR.width, 4), stroke);
    if (line) {
      line.name = 'strikethrough';
      group.appendChild(line);
    }
  }

  return <EditStyleOnly attribute={{ group }} />;
}

export default Object.assign(EditStyle, { computeExpectedHeight });
