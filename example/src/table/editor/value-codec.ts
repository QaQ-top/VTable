import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

export type ListValueFormat = 'array' | 'json' | 'comma';
export type OptionValue = string | number;

export function decodeList(value: unknown, format: ListValueFormat, separator = ','): unknown[] | undefined {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) return value.slice();
  if (typeof value !== 'string') return undefined;
  if (format === 'comma') return value.split(separator);
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch { return undefined; }
}

export function encodeList(value: unknown[], format: ListValueFormat, separator = ','): any {
  if (format === 'array') return value.slice();
  if (format === 'comma') return value.join(separator);
  return JSON.stringify(value);
}

export function flattenOptions(options: readonly any[] = [], valueKey = 'value', labelKey = 'label', childrenKey = 'children'): { value: any; label: any; disabled?: boolean }[] {
  return options.flatMap(option => [
    { value: option[valueKey], label: option[labelKey] ?? option.title ?? option[valueKey], disabled: option.disabled },
    ...flattenOptions(option[childrenKey] ?? [], valueKey, labelKey, childrenKey)
  ]);
}

export function matchOption(value: unknown, options: ReturnType<typeof flattenOptions>, allowLabel = false) {
  // Preserve string/number identity; coercion and label matching only when unambiguous.
  const exact = options.find(option => option.value === value);
  if (exact) return exact;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const byValue = options.filter(option => String(option.value) === String(value));
  if (byValue.length === 1) return byValue[0];
  if (byValue.length > 1 || !allowLabel) return undefined;
  const byLabel = options.filter(option => typeof option.label === 'string' && option.label === value);
  return byLabel.length === 1 ? byLabel[0] : undefined;
}

export function formatOption(value: unknown, options: ReturnType<typeof flattenOptions>): string {
  const label = matchOption(value, options)?.label;
  return typeof label === 'string' || typeof label === 'number' ? String(label) : String(value ?? '');
}

export function dateFormat(props: any, fallback = 'YYYY-MM-DD') {
  return typeof props?.format === 'string' ? props.format : props?.showTime ? 'YYYY-MM-DD HH:mm:ss' : fallback;
}
export function parseDate(value: any, format: string) {
  if (value == null || value === '') return null;
  if (dayjs.isDayjs(value)) return value.isValid() ? value : null;
  const date = dayjs(value, format, true);
  return date.isValid() ? date : null;
}

/** Invalid input must never be interpreted as clearing an optional cell. */
export const INVALID_PASTE = Symbol('invalid-paste');

type Choice = ReturnType<typeof flattenOptions>[number];

export function pastedOptionMatches(value: unknown, options: Choice[], explicit = false): Choice[] {
  if (typeof value !== 'string' && typeof value !== 'number') return [];
  const exact = options.filter(option => option.value === value);
  if (explicit && exact.length) return exact;
  const text = String(value);
  return options.filter(option => String(option.value) === text ||
    ((typeof option.label === 'string' || typeof option.label === 'number') && String(option.label) === text));
}

export function pastedOption(value: unknown, options: Choice[], explicit = false, tags = false): unknown {
  const matches = pastedOptionMatches(value, options, explicit);
  if (!matches.length && tags && (typeof value === 'string' || typeof value === 'number')) return value;
  return matches.length === 1 && !matches[0].disabled ? matches[0].value : INVALID_PASTE;
}

/** Try all meaningful separator positions, including separators that are part of a label.
 * Refuse ambiguous or excessively complex input rather than guessing a different ID. */
export function parseOptionText(
  value: string,
  separator: string,
  resolve: (segment: string, path: unknown[]) => unknown[],
  complete: (path: unknown[]) => boolean = () => true,
  maxSegmentLength = Infinity
): unknown[] | typeof INVALID_PASTE | undefined {
  const parts = value.split(separator);
  const results: unknown[][] = [];
  let attempts = 0;
  let tooDeep = false;
  const visit = (start: number, path: unknown[]) => {
    if (results.length > 1 || attempts > 4096 || tooDeep) return;
    if (path.length > 256) { tooDeep = true; return; }
    if (start === parts.length) {
      if (complete(path) && !results.some(result => JSON.stringify(result) === JSON.stringify(path))) results.push(path);
      return;
    }
    for (let end = start + 1; end <= parts.length && results.length < 2; end++) {
      const segment = parts.slice(start, end).join(separator).trim();
      // Any longer join cannot match a known label or ID either.
      if (segment.length > maxSegmentLength) break;
      if (++attempts > 4096) return;
      if (!segment) continue;
      for (const id of resolve(segment, path)) visit(end, [...path, id]);
    }
  };
  visit(0, []);
  return results.length > 1 || attempts > 4096 || tooDeep ? INVALID_PASTE : results[0];
}

export function pastedOptionList(value: unknown, options: Choice[], isProtected: (value: unknown) => boolean, tags = false): unknown[] | undefined {
  const maxLength = options.reduce((max, option) => Math.max(max, String(option.value).length,
    typeof option.label === 'string' || typeof option.label === 'number' ? String(option.label).length : 0), 0);
  const parseText = (text: string, allowTags = false) => parseOptionText(text, ',', segment => {
    if (isProtected(segment)) return [];
    const matches = pastedOptionMatches(segment, options);
    return matches.length ? matches.map(option => option.value) : allowTags ? [segment] : [];
  }, undefined, allowTags ? Infinity : maxLength);
  const explicit = decodeList(value, 'array');
  if (explicit) {
    const result = explicit.map(item => isProtected(item) ? INVALID_PASTE : pastedOption(item, options, true, tags));
    if (result.includes(INVALID_PASTE)) return undefined;
    // A displayed label may itself look like JSON. Do not silently choose a different ID.
    if (typeof value === 'string' && value !== '') {
      const display = parseText(value);
      if (display === INVALID_PASTE || (display && JSON.stringify(display) !== JSON.stringify(result))) return undefined;
    }
    return result;
  }
  if (typeof value !== 'string') return undefined;
  const parsed = parseText(value, tags);
  // Tags still may not select a disabled or protected option.
  if (!Array.isArray(parsed) || parsed.some(item => isProtected(item) || pastedOption(item, options, true, tags) === INVALID_PASTE)) return undefined;
  return parsed;
}

/** Parse the target's format first, then the common date/date-time clipboard formats. */
export function normalizeDatePaste(value: unknown, format: string): unknown {
  if (typeof value !== 'string' || !value.trim()) return value;
  const text = value.trim();
  const parsed = [format, 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD'].map(source => parseDate(text, source)).find(Boolean);
  return parsed ? parsed.format(format) : value;
}
