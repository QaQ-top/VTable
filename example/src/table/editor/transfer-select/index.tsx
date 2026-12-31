import { EditorSymbol } from '@/const';
import type { WholeRow } from '../../feature/types';
import { SelectionDialogEditor } from '../selection-dialog';

export class TransferSelectEditor<Row extends WholeRow> extends SelectionDialogEditor<Row> {
  static Name = EditorSymbol.TransferSelect;
  protected transfer = true;
}
