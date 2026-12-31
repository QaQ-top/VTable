enum EditorSymbol {
  Input = 'Input',
  TextArea = 'TextArea',
  Number = 'Number',
  Select = 'Select',
  DatePicker = 'DatePicker',
  RangePicker = 'RangePicker',
  Cascader = 'Cascader',
  TreeSelect = 'TreeSelect',
  Composite = 'Composite',
  PopupSelect = 'PopupSelect',
  TransferSelect = 'TransferSelect',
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


/** Icon 默认尺寸/颜色：业务不传时 Icon 与依赖方（如 editStyle 算行高）共用同一份值 */
const ICON_DEFAULT_SIZE = 16;
const ICON_DEFAULT_COLOR = '#666666';

export {
  RightClickMenuKey,
  EditorSymbol,
  Placement,
  RecordResult,
  RecordType,
  ICON_DEFAULT_SIZE,
  ICON_DEFAULT_COLOR
};