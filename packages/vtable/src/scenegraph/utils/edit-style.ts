import { isEmptyValue } from '../../tools/util';
import { getEditStyleFieldEntry, resolveRecordField } from '../../data/DataSource';
import type { CellRange, FieldData } from '../../ts-types';
import { isPromise } from '../../tools/helper';

const isEmptyEditValue = (value: unknown) => isEmptyValue(value) || (Array.isArray(value) && value.length === 0);
import type { BaseTableAPI } from '../../ts-types/base-table';

export interface CellLatestInfo {
  latestValue: FieldData;
  compareValue: FieldData;
  isDeletion: boolean; // 上层空（仅显示下行，需要删除线）
  lineCount: 1 | 2; // 1 = 单行；2 = 两行
  primaryColor?: string;
  decorationColor?: string;
}

// 两边都空、或值相等，都视为无变化
export function isLatestChanged(oldValue: any, latestValue: any): boolean {
  if (isEmptyEditValue(latestValue) && isEmptyEditValue(oldValue)) return false;
  if (isEmptyEditValue(latestValue) || isEmptyEditValue(oldValue)) return true;
  if (Array.isArray(latestValue) && Array.isArray(oldValue)) {
    return latestValue.length !== oldValue.length || latestValue.some((value, index) => isLatestChanged(oldValue[index], value));
  }
  return latestValue !== oldValue;
}

/**
 * 读取单元格的 editStyle latest/saved 信息。
 * 复用于：createCellContent 自动两行渲染、customRender/customLayout 透传给用户、computeLatestRowMinHeight 计算行高。
 *
 * latest/saved 必须读**当前** record（getCellRawRecord 返回的是首次编辑前的 snapshot，没有 latest 写入，永远拿不到）。
 *
 * 有指这个对象内有key存在;
 * 无指这个对象内无key存在;
 * 空是指 undefined、null、""，注意数值0、布尔false都算有值
 * saved和original不会出现===的情况，因为在latest就要出来，saved就是保存后的latest，所以latest要处理好是否真实修改的这种情况
 * 1. latest有 saved无  original有 => 算修改，但是没保存，另外latest === original的话，不算修改，算7
 * 2. latest有 saved无  original无 => 算新建，但是没保存
 * 3. latest有 saved有  original有 => 算修改，但是之前有保存过修改，另外latest === saved的话，不算修改，算5
 * 4. latest有 saved有  original无 => 算修改，但是之前有保存过新建，另外latest === saved的话，不算修改，算6
 * 5. latest无 saved有  original有 => 算保存过的修改
 * 6. latest无 saved有  original无 => 算保存过的新建
 * 7. latest无 saved无  original有 => 无变化
 * 8. latest无 saved有空  original有 => 算保存过的删除
 * 9. latest有 saved有空  original有 => 算新建，但是之前有保存过的删除
 * 10. latest有空 saved无  original有 => 算删除
 * 11. latest有空 saved有  original有 => 算删除，但是之前有保存过修改
 * 12. latest有空 saved有  original无 => 算删除，但是之前有保存过新建立
 * 13. latest有空 saved无  original无 => 无变化
 */
export function getCellLatestInfo(
  table: BaseTableAPI,
  col: number,
  row: number,
  range: CellRange | undefined,
  rowRecord?: Record<string, unknown>
): CellLatestInfo | undefined {
  const editStyle = table?.options?.editStyle;
  if (!editStyle || (!editStyle.latest && !editStyle.saved)) return undefined;
  const layoutMap = table.internalProps?.layoutMap;
  if (!layoutMap || layoutMap.isHeader(col, row) || layoutMap.isSeriesNumber(col, row) || layoutMap.isAggregation(col, row)) {
    return undefined;
  }

  const sourceCol = range?.start?.col ?? col;
  const sourceRow = range?.start?.row ?? row;
  const record = rowRecord ?? table.getCellOriginRecord(sourceCol, sourceRow);
  if (isPromise(record)) return undefined;
  if (!record || typeof record !== 'object') return undefined;

  const latestMap = editStyle.latest ? record[editStyle.latest] : undefined;
  const savedMap = editStyle.saved ? record[editStyle.saved] : undefined;
  if (!latestMap && !savedMap) return undefined;
  const field = resolveRecordField(record, table.getBodyColumnDefine(sourceCol, sourceRow)?.field, sourceCol, table);
  if (field == null) return undefined;
  const latest = getEditStyleFieldEntry(latestMap, field);
  const saved = getEditStyleFieldEntry(savedMap, field);
  if (!latest && !saved) {
    return undefined;
  }
  const baseline = saved ? saved.value : table.getCellEditStyleOriginalValue(sourceCol, sourceRow);
  const showLatest = latest && isLatestChanged(latest.value, baseline);
  const upperValue = showLatest ? latest.value : saved?.value;
  const compareValue = showLatest ? baseline : saved && table.getCellEditStyleOriginalValue(sourceCol, sourceRow);
  if (!showLatest && (!saved || !isLatestChanged(upperValue, compareValue))) {
    return undefined;
  }

  const decorationColor = editStyle.decorationColor;
  const primaryColor = showLatest ? editStyle.latestColor ?? '#229633' : editStyle.savedColor ?? '#FF5600';

  if (isEmptyEditValue(upperValue)) {
    return { latestValue: null, compareValue, isDeletion: true, lineCount: 1, primaryColor, decorationColor };
  }
  if (isEmptyEditValue(compareValue)) {
    return { latestValue: upperValue, compareValue: null, isDeletion: false, lineCount: 1, primaryColor };
  }
  return { latestValue: upperValue, compareValue, isDeletion: false, lineCount: 2, primaryColor, decorationColor };
}
