import * as VTable from '@visactor/vtable';
import { editors } from '@visactor/vtable/es/edit/editors';
import type { ListTable } from '../ListTable';
import type { WholeRow } from '../feature/types';
import { Editor } from './base';
import { InputEditor } from './input';
import { TextAreaEditor } from './text-area';
import { NumberEditor } from './number';
import { SelectEditor } from './select';
import { TreeSelectEditor } from './tree-select';
import { CascaderEditor } from './cascader';
import { DatePickerEditor } from './date-picker';
import { RangePickerEditor } from './range-picker';
import { CompositeEditor } from './composite';
import { CustomEditor } from './custom';
import { PopupSelectEditor } from './popup-select';
import { TransferSelectEditor } from './transfer-select';

export type { EditorOptions } from './base';
export type { SelectionDialogProps } from './selection-dialog';

function registerAll<Row extends WholeRow>(tableInstance: ListTable<Row>) {
  const registrations = [NumberEditor, InputEditor, TextAreaEditor, DatePickerEditor, RangePickerEditor, SelectEditor, CascaderEditor, TreeSelectEditor, CompositeEditor, PopupSelectEditor, TransferSelectEditor].map(Editor => {
    const name = `${Editor.Name}/${tableInstance.namespace}`;
    const editor = new Editor(tableInstance, { required: true });
    VTable.register.editor(name, editor);
    return { name, editor };
  });
  return () => {
    for (const { name, editor } of registrations) {
      if (editors[name] === editor) delete editors[name];
    }
  };
}

export { registerAll, Editor, InputEditor, TextAreaEditor, NumberEditor, SelectEditor, CascaderEditor, TreeSelectEditor, DatePickerEditor, RangePickerEditor, CompositeEditor, CustomEditor, PopupSelectEditor, TransferSelectEditor };
