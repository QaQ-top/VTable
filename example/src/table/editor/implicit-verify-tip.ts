import type { CellAddress, CellRange } from '@visactor/vtable/es/ts-types';
import type { ListTable } from '../ListTable';
import type { WholeRow } from '../feature/types';
import Styles from './index.module.less';

const tips = new WeakMap<ListTable<any>, ImplicitVerifyTip<any>>();
const namespace = 'http://www.w3.org/2000/svg';
let filterId = 0;

export class ImplicitVerifyTip<Row extends WholeRow> {
  private readonly element = document.createElementNS(namespace, 'svg');
  private readonly path = document.createElementNS(namespace, 'path');
  private readonly outline = document.createElementNS(namespace, 'path');
  private readonly ranges = new Map<string, CellRange>();
  private readonly scrollEventId: number;
  private frameId?: number;
  private restart = false;

  private constructor(private readonly table: ListTable<Row>) {
    this.element.setAttribute('aria-hidden', 'true');
    this.element.classList.add(Styles['implicit-verify-tip']);
    // The native selection stroke is centered on the cell edge. Expand the union
    // by half its line width, then subtract the interior so the red covers that stroke.
    const selectionWidth = this.table.theme.selectionStyle?.cellBorderLineWidth;
    const widths = Array.isArray(selectionWidth) ? selectionWidth : [selectionWidth];
    const radius = Math.ceil(Math.max(2, ...widths.map(width => typeof width === 'number' ? width : 0)) / 2);
    const filter = document.createElementNS(namespace, 'filter');
    const id = 'vtable-verify-outline-' + ++filterId;
    filter.id = id;
    filter.setAttribute('filterUnits', 'userSpaceOnUse');
    filter.setAttribute('x', '0');
    filter.setAttribute('y', '0');
    filter.setAttribute('width', '100%');
    filter.setAttribute('height', '100%');
    const dilate = document.createElementNS(namespace, 'feMorphology');
    dilate.setAttribute('in', 'SourceGraphic');
    dilate.setAttribute('operator', 'dilate');
    dilate.setAttribute('radius', String(radius));
    dilate.setAttribute('result', 'exterior');
    const erode = document.createElementNS(namespace, 'feMorphology');
    erode.setAttribute('in', 'SourceAlpha');
    erode.setAttribute('operator', 'erode');
    erode.setAttribute('radius', String(radius));
    erode.setAttribute('result', 'interior');
    const boundary = document.createElementNS(namespace, 'feComposite');
    boundary.setAttribute('in', 'exterior');
    boundary.setAttribute('in2', 'interior');
    boundary.setAttribute('operator', 'out');
    filter.append(dilate, erode, boundary);
    const defs = document.createElementNS(namespace, 'defs');
    defs.appendChild(filter);
    this.path.setAttribute('fill-opacity', '0.18');
    this.outline.setAttribute('filter', 'url(#' + id + ')');
    this.element.append(defs, this.path, this.outline);
    this.element.addEventListener('animationend', () => { if (!this.restart) this.remove(); });
    this.table.container.appendChild(this.element);
    this.scrollEventId = this.table.on('scroll', () => this.scheduleUpdate());
  }

  static show<Row extends WholeRow>(table: ListTable<Row>, address: CellAddress) {
    if (table.isReleased) return;
    let tip = tips.get(table);
    if (!tip) {
      tip = new ImplicitVerifyTip(table);
      tips.set(table, tip);
    }
    const range = table.getCellRange(address.col, address.row);
    tip.ranges.set(this.key(range), range);
    tip.scheduleUpdate(true);
  }

  static clear<Row extends WholeRow>(table: ListTable<Row>, address?: CellAddress) {
    const tip = tips.get(table);
    if (!tip) return;
    if (!address) {
      tip.remove();
      return;
    }
    tip.ranges.delete(this.key(table.getCellRange(address.col, address.row)));
    if (!tip.ranges.size) tip.remove();
    else tip.scheduleUpdate();
  }

  static refresh<Row extends WholeRow>(table: ListTable<Row>) {
    tips.get(table)?.scheduleUpdate();
  }

  private static key(range: CellRange) {
    return [range.start.col, range.start.row, range.end.col, range.end.row].join('-');
  }

  private scheduleUpdate(restart = false) {
    this.restart ||= restart;
    if (this.frameId !== undefined) return;
    this.frameId = requestAnimationFrame(() => {
      this.frameId = undefined;
      if (this.table.isReleased) return this.remove();
      this.render();
      if (this.restart) {
        this.restart = false;
        this.element.classList.remove(Styles['tip-show']);
        // Restart only once per frame, even if a batch contains many failed cells.
        this.element.getBoundingClientRect();
        this.element.classList.add(Styles['tip-show']);
      }
    });
  }

  private render() {
    const table = this.table;
    const paths = [];
    for (const range of this.ranges.values()) {
      const rect = table.getCellRangeRelativeRect(range);
      // Range coordinates include the table frame offset; clipping must use the same coordinate space.
      const left = Math.max(rect.left, table.tableX +
        (range.start.col >= table.frozenColCount ? table.getFrozenColsWidth() : 0));
      const top = Math.max(rect.top, table.tableY +
        (range.start.row >= table.frozenRowCount ? table.getFrozenRowsHeight() : 0));
      const right = Math.min(rect.right, table.tableX + table.tableNoFrameWidth -
        (range.end.col < table.colCount - table.rightFrozenColCount ? table.getRightFrozenColsWidth() : 0));
      const bottom = Math.min(rect.bottom, table.tableY + table.tableNoFrameHeight -
        (range.end.row < table.rowCount - table.bottomFrozenRowCount ? table.getBottomFrozenRowsHeight() : 0));
      if (right <= left || bottom <= top) continue;
      // One opaque SVG path composites the union once; adjacent and overlapping rects have no internal outline.
      paths.push(`M${left} ${top}H${right}V${bottom}H${left}Z`);
    }
    const d = paths.join(' ');
    this.path.setAttribute('d', d);
    this.outline.setAttribute('d', d);
  }

  private remove() {
    if (this.frameId !== undefined) cancelAnimationFrame(this.frameId);
    if (!this.table.isReleased) this.table.off(this.scrollEventId);
    this.element.remove();
    if (tips.get(this.table) === this) tips.delete(this.table);
  }
}
