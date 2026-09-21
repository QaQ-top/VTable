enum EditorSymbol {
  Input = 'Input',
  Number = 'Number',
}

/** 右键菜单 menuKey */
enum RightClickMenuKey {
  Copy = 'copy',
  Shear = 'shear',
  Paste = 'paste',
  Delete = 'delete',
  InsertDown = 'insert_down',
  InsertDownEmpty = 'insert_down_empty',
  DeleteRow = 'delete_row',
}

enum Placement {
  top = 'top',
  bottom = 'bottom',
  left = 'left',
  right = 'right',
}

enum RecordResult {
  Termination = 'termination',
}

enum RecordType {
  Update = 'update',
  Raw = 'Raw',
  Delete = 'delete',
}

const DeleteCellSymbol = new String('');

export { RightClickMenuKey, EditorSymbol, Placement, RecordResult, RecordType, DeleteCellSymbol };