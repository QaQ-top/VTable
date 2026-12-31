// Re-export as namespaces to avoid TS2308 ambiguous re-export between TYPES/version.

export * as VTable from '@visactor/vtable';
export * as VTableSheet from '@visactor/vtable-sheet';
export * as VTableEditors from '@visactor/vtable-editors';
export * as VTablePlugins from '@visactor/vtable-plugins';

export { RightClickMenuKey, EditorSymbol, Placement } from './const';
export { Image, Thumbnail, Badge, Tag, HighlightText, StatusDot } from './component';
export type { ImageProps, BadgeProps, TagProps, HighlightTextProps, StatusDotProps, RenderOption, RenderValue, RenderCellInfo, TextAppearance, ContentAlign } from './component';
