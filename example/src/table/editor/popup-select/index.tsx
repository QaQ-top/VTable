import { EditorSymbol } from '@/const';
import type { WholeRow } from '../../feature/types';
import { SelectionDialogEditor } from '../selection-dialog';

export class PopupSelectEditor<Row extends WholeRow> extends SelectionDialogEditor<Row> {
  static Name = EditorSymbol.PopupSelect;
  protected transfer = false;
}
