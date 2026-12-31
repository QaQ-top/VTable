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
