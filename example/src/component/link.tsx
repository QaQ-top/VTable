import type { ReactElement } from 'react';
import type { BaseTableAPI, TYPES } from '@visactor/vtable';
import type { FederatedPointerEvent, IText } from '@visactor/vtable/es/vrender';
import { graphicCreator } from '@visactor/vtable/es/vrender';
import { VTableFeatureUtils } from '../table/feature';
import type { WholeRow } from '../table/feature/types';
import type { CellInfo } from './types';
import { createEditStyleGraphic } from './edit-style';

const LINK_COLOR = '#0568b9';
const PRESSED_COLOR = '#024780';
const DEFAULT_CLICK_DELAY = 350;
const TABLE_EDIT_DOUBLE_CLICK_INTERVAL = 300;

type LinkClick = (event: FederatedPointerEvent) => void;
type LinkCell = Pick<TYPES.CustomRenderFunctionArg, 'table' | 'col' | 'row'>;

interface PendingClick {
  col: number;
  row: number;
  cancel: () => void;
}

const linkClicksByTable = new WeakMap<BaseTableAPI, { pending: Set<PendingClick>; doubleClickEvent?: Event }>();

function getLinkClicks(table: BaseTableAPI) {
  let clicks = linkClicksByTable.get(table);
  if (!clicks) {
    const state = { pending: new Set<PendingClick>(), doubleClickEvent: undefined as Event | undefined };
    table.on('dblclick_cell', ({ col, row, event }) => {
      state.doubleClickEvent = event;
      for (const click of state.pending) {
        if (click.col === col && click.row === row) click.cancel();
      }
    });
    linkClicksByTable.set(table, state);
    clicks = state;
  }
  return clicks;
}

function bindLinkClick(text: IText, onClick: LinkClick, delay: number, { table, col, row }: LinkCell): void {
  const pending = new Set<PendingClick>();
  let latest: PendingClick | undefined;
  text.addEventListener('click', (event: FederatedPointerEvent) => {
    const clicks = getLinkClicks(table);
    // VTable's editing gesture can fire before the second VRender click and use a longer interval.
    if (event.detail > 1 || (event.nativeEvent && event.nativeEvent === clicks.doubleClickEvent)) {
      latest?.cancel();
      return;
    }
    if (delay === 0) {
      onClick(event);
      return;
    }

    // VRender pools events, so keep a copy for the delayed handler.
    const click = event.clone();
    click.currentTarget = event.currentTarget;
    click.detail = event.detail;
    const stage = text.stage;
    const entry = {
      col,
      row,
      cancel() {
        clearTimeout(timer);
        pending.delete(entry);
        clicks.pending.delete(entry);
        if (latest === entry) latest = undefined;
      }
    };
    const timer = setTimeout(() => {
      entry.cancel();
      if (!table.isReleased && stage && text.stage === stage) onClick(click);
    }, delay);
    pending.add(entry);
    clicks.pending.add(entry);
    latest = entry;
  });
  if (delay > 0) {
    text.onSetStage((_, stage) => {
      if (!stage) pending.forEach(click => click.cancel());
    });
  }
}

function navigateLink(src: string, event: FederatedPointerEvent): void {
  if (
    event.defaultPrevented ||
    event.nativeEvent?.defaultPrevented ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    typeof window === 'undefined' ||
    !src.trim()
  ) {
    return;
  }

  let url: URL;
  try {
    url = new URL(src, window.document.baseURI);
  } catch {
    return;
  }
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    window.location.assign(url.href);
  }
}

function bindLinkInteraction(text: IText): void {
  let idleFill = text.attribute.fill;
  let idleUnderline = text.attribute.underline ?? 0;

  function setUnderline(underline: number): void {
    const extent = Math.max(underline, text.attribute.underline ?? 0) + Math.max(0, text.attribute.underlineOffset ?? 0) + 2;
    text.setAttribute('underline', underline);
    const { stage } = text;
    if (stage?.dirtyBounds) {
      // The text bounds can omit the underline, so repaint the extra pixels on hover transitions.
      const bounds = text.globalAABBBounds;
      if (!bounds.empty()) {
        stage.dirty(bounds.clone().setValue(bounds.x1, bounds.y1, bounds.x2, bounds.y2 + extent));
      }
    }
  }

  function setFill(fill: IText['attribute']['fill']): void {
    text.setAttribute('fill', fill);
    text.stage?.renderNextFrame();
  }

  text.addEventListener('mouseenter', () => {
    idleFill = text.attribute.fill;
    idleUnderline = text.attribute.underline ?? 0;
    setUnderline(1);
    setFill(LINK_COLOR);
  });
  text.addEventListener('mouseleave', () => {
    setUnderline(idleUnderline);
    setFill(idleFill);
  });
  text.addEventListener('mousedown', () => setFill(PRESSED_COLOR));
  text.addEventListener('mouseup', () => setFill(LINK_COLOR));
}

export default function Link<Row extends WholeRow>({
  attribute: { cellInfo, src, onClick, clickDelay = DEFAULT_CLICK_DELAY }
}: {
  attribute: {
    cellInfo: CellInfo<Row>['cellInfo'];
    /** URL to navigate to after the click callback unless it prevents the default action. */
    src?: string;
    onClick?: LinkClick;
    /** 0 fires immediately. Positive delays wait at least through the table's double-click interval. */
    clickDelay?: number;
  };
}): ReactElement {
  const cellStyle = VTableFeatureUtils.getCellTextStyles(cellInfo);
  const doubleClickInterval = Math.max(
    TABLE_EDIT_DOUBLE_CLICK_INTERVAL,
    cellInfo.table.options.renderOption?.event?.clickInterval ?? 0
  );
  const delay =
    clickDelay === 0
      ? 0
      : Math.max(Number.isFinite(clickDelay) ? clickDelay : DEFAULT_CLICK_DELAY, doubleClickInterval + 20);
  const handleClick: LinkClick | undefined = src
    ? event => {
        // VRender does not reset pooled cancellation flags; delayed clicks use a fresh clone.
        if (
          delay === 0 &&
          event.defaultPrevented &&
          event.nativeEvent?.cancelable &&
          !event.nativeEvent.defaultPrevented
        ) {
          event.defaultPrevented = false;
        }
        onClick?.(event);
        navigateLink(src, event);
      }
    : onClick;
  const group = createEditStyleGraphic({
    cellInfo,
    renderValue: ({ value, interactive, edited, maxLineWidth, lineHeight }) => {
      const text = graphicCreator.text({
        ...cellStyle,
        text: String(value ?? ''),
        fill: LINK_COLOR,
        textAlign: 'left',
        textBaseline: 'top',
        ellipsis: true,
        lineHeight: edited ? lineHeight : '150%',
        maxLineWidth,
        heightLimit: -1,
        whiteSpace: 'no-wrap',
        cursor: interactive ? 'pointer' : 'default',
        pickable: true,
        disableAutoClipedPoptip: true
      });
      if (interactive) {
        bindLinkInteraction(text);
        if (handleClick) bindLinkClick(text, handleClick, delay, cellInfo);
      }
      return text;
    }
  });
  return group as unknown as ReactElement;
}
