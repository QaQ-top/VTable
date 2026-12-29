import React, { useState } from 'react';
import { ConfigProvider } from 'antd';
import Icon from './component/icon';
import OnChainVTable from './table';
import type { ListTable } from './table/ListTable';
import { VTableColumn } from './table/types';
import type { OnChainVTableProps } from './table/types';
import { EditorSymbol } from '@/const';
import Link from './component/link';
import Cell from './component/cell';
import useStore from '@/utils/useStore';
import useLatest from '@/utils/useLatest';
import { EditStyle } from './component';
import { SelectEditor } from './table/editor';
import { VTableFeatureUtils } from './table/feature';

const records = [
  {
    230517143221027: 'CA-2018-156720',
    230517143221030: 'JM-15580',
    230517143221032: '',
    230517143221023: 'Office Supplies',
    230517143221034: 'Fasteners',
    230517143221037: 'West',
    230517143221024: 'Loveland',
    230517143221029: '2018-12-30',
    230517143221042: '3',
    230517143221040: '3.024',
    230517143221041: '-0.605',
    latestValue: {
      230517143221027: 'DA-2026-236570',
      230517143221030: '~#~',
      altIcons: '1'
    }
  },
  {
    230517143221027: '',
    230517143221030: 'EB-13975',
    230517143221032: '',
    230517143221023: 'Office Supplies',
    230517143221034: 'Binders',
    230517143221037: 'West',
    230517143221024: 'Fairfield',
    230517143221029: '2018-12-30',
    230517143221042: '2',
    230517143221040: '20.72',
    230517143221041: '6.475',
    latestValue: {
      230517143221032: 'Office Supplies ++++',
      altIcons: '~#~'
    },
    savedValue: {
      230517143221032: 'Office Supplies ++++',
      230517143221041: 45.3,
      230517143221024: '',
      230517143221027: '~#~'
    }
  },
  {
    230517143221027: '~#~',
    230517143221030: 'EB-13975',
    230517143221032: 'Cardinal Slant-D Ring Binder, Heavy Gauge Vinyl',
    230517143221023: 'Office Supplies',
    230517143221034: 'Binders',
    230517143221037: 'West',
    230517143221024: 'Fairfield',
    230517143221029: '2018-12-30',
    230517143221042: '2',
    230517143221040: '13.904',
    230517143221041: '4.519',
    latestValue: {
      230517143221027: null,
      altIcons: null,
      230517143221032: 'Cardinal Slant-D Ring Binder',
      230517143221040: 6.45,
      230517143221042: 9
    }
  },
  {
    230517143221027: 'CA-2018-143259',
    230517143221030: 'PO-18865',
    230517143221032: 'Wilson Jones Legal Size Ring Binders',
    230517143221023: 'Office Supplies',
    230517143221034: 'Binders',
    230517143221037: 'East',
    230517143221024: 'New York City',
    230517143221029: '2018-12-30',
    230517143221042: '3',
    230517143221040: '52.776',
    230517143221041: '19.791',
    latestValue: {
      230517143221027: '~#~',
      230517143221032: '',
      altIcons: '~#~'
    }
  },
  {
    230517143221027: 'CA-2018-143259',
    230517143221030: 'PO-18865',
    230517143221032: 'Gear Head AU3700S Headset',
    230517143221023: 'Technology',
    230517143221034: 'Phones',
    230517143221037: 'East',
    230517143221024: 'New York City',
    230517143221029: '2018-12-30',
    230517143221042: '7',
    230517143221040: '90.93',
    230517143221041: '2.728'
  },
  {
    230517143221027: '~#~',
    230517143221030: '~#~',
    230517143221032: 'Bush Westfield Collection Bookcases, Fully Assembled',
    230517143221023: 'Furniture',
    230517143221034: 'Bookcases',
    230517143221037: 'East',
    230517143221024: 'New York City',
    230517143221029: '2018-12-30',
    230517143221042: '4',
    230517143221040: '323.136',
    230517143221041: '12.118',
    latestValue: { 230517143221027: 'CA-2018-143259', 230517143221030: 'PO-18865', altIcons: '3' }
  },
  {
    230517143221027: 'CA-2018-126221',
    230517143221030: 'CC-12430',
    230517143221032: 'Eureka The Boss Plus 12-Amp Hard Box Upright Vacuum, Red',
    230517143221023: 'Office Supplies',
    230517143221034: 'Appliances',
    230517143221037: 'Central',
    230517143221024: 'Columbus',
    230517143221029: '2018-12-30',
    230517143221042: '2',
    230517143221040: '209.3',
    230517143221041: '56.511'
  },
  {
    230517143221027: 'US-2018-158526',
    230517143221030: 'KH-16360',
    230517143221032: 'Harbour Creations Steel Folding Chair',
    230517143221023: 'Furniture',
    230517143221034: 'Chairs',
    230517143221037: 'South',
    230517143221024: 'Louisville',
    230517143221029: '2018-12-29',
    230517143221042: '3',
    230517143221040: '258.75',
    230517143221041: '77.625'
  },
  {
    230517143221027: 'US-2018-158526',
    230517143221030: 'KH-16360',
    230517143221032: 'Global Leather and Oak Executive Chair, Black',
    230517143221023: 'Furniture',
    230517143221034: 'Chairs',
    230517143221037: 'South',
    230517143221024: 'Louisville',
    230517143221029: '2018-12-29',
    230517143221042: '1',
    230517143221040: '300.98',
    230517143221041: '87.284'
  },
  {
    230517143221027: 'US-2018-158526',
    230517143221030: 'KH-16360',
    230517143221032: 'Panasonic KP-350BK Electric Pencil Sharpener with Auto Stop',
    230517143221023: 'Office Supplies',
    230517143221034: 'Art',
    230517143221037: 'South',
    230517143221024: 'Louisville',
    230517143221029: '2018-12-29',
    230517143221042: '1',
    230517143221040: '34.58',
    230517143221041: '10.028'
  },
  {
    230517143221027: 'US-2018-158526',
    230517143221030: 'KH-16360',
    230517143221032: 'GBC ProClick Spines for 32-Hole Punch',
    230517143221023: 'Office Supplies',
    230517143221034: 'Binders',
    230517143221037: 'South',
    230517143221024: 'Louisville',
    230517143221029: '2018-12-29',
    230517143221042: '1',
    230517143221040: '12.53',
    230517143221041: '5.889'
  },
  {
    230517143221027: 'US-2018-158526',
    230517143221030: 'KH-16360',
    230517143221032: 'DMI Arturo Collection Mission-style Design Wood Chair',
    230517143221023: 'Furniture',
    230517143221034: 'Chairs',
    230517143221037: 'South',
    230517143221024: 'Louisville',
    230517143221029: '2018-12-29',
    230517143221042: '8',
    230517143221040: '1207.84',
    230517143221041: '314.038'
  },
  {
    230517143221027: 'CA-2018-130631',
    230517143221030: 'BS-11755',
    230517143221032: 'Hand-Finished Solid Wood Document Frame',
    230517143221023: 'Furniture',
    230517143221034: 'Furnishings',
    230517143221037: 'West',
    230517143221024: 'Edmonds',
    230517143221029: '2018-12-29',
    230517143221042: '2',
    230517143221040: '68.46',
    230517143221041: '20.538'
  },
  {
    230517143221027: 'CA-2018-130631',
    230517143221030: 'BS-11755',
    230517143221032: 'Acco Glide Clips',
    230517143221023: 'Office Supplies',
    230517143221034: 'Fasteners',
    230517143221037: 'West',
    230517143221024: 'Edmonds',
    230517143221029: '2018-12-29',
    230517143221042: '5',
    230517143221040: '19.6',
    230517143221041: '9.604'
  },
  {
    230517143221027: 'CA-2018-146626',
    230517143221030: 'BP-11185',
    230517143221032: 'Nu-Dell Executive Frame',
    230517143221023: 'Furniture',
    230517143221034: 'Furnishings',
    230517143221037: 'West',
    230517143221024: 'Anaheim',
    230517143221029: '2018-12-29',
    230517143221042: '8',
    230517143221040: '101.12',
    230517143221041: '37.414'
  },
  {
    230517143221027: 'CA-2018-158673',
    230517143221030: 'KB-16600',
    230517143221032: 'Xerox 1915',
    230517143221023: 'Office Supplies',
    230517143221034: 'Paper',
    230517143221037: 'Central',
    230517143221024: 'Grand Rapids',
    230517143221029: '2018-12-29',
    230517143221042: '2',
    230517143221040: '209.7',
    230517143221041: '100.656'
  },
  {
    230517143221027: 'US-2018-102638',
    230517143221030: 'MC-17845',
    230517143221032: 'Ideal Clamps',
    230517143221023: 'Office Supplies',
    230517143221034: 'Fasteners',
    230517143221037: 'East',
    230517143221024: 'New York City',
    230517143221029: '2018-12-29',
    230517143221042: '3',
    230517143221040: '6.03',
    230517143221041: '2.955'
  },
  {
    230517143221027: 'CA-2018-118885',
    230517143221030: 'JG-15160',
    230517143221032: 'Adtran 1202752G1',
    230517143221023: 'Technology',
    230517143221034: 'Phones',
    230517143221037: 'West',
    230517143221024: 'Los Angeles',
    230517143221029: '2018-12-29',
    230517143221042: '3',
    230517143221040: '302.376',
    230517143221041: '22.678'
  },
  {
    230517143221027: 'CA-2018-118885',
    230517143221030: 'JG-15160',
    230517143221032: 'Global High-Back Leather Tilter, Burgundy',
    230517143221023: 'Furniture',
    230517143221034: 'Chairs',
    230517143221037: 'West',
    230517143221024: 'Los Angeles',
    230517143221029: '2018-12-29',
    230517143221042: '4',
    230517143221040: '393.568',
    230517143221041: '-44.276'
  }
].map((i, idx) => {
  return {
    ...i,
    id: String(idx),
    // 单色 icon-front-frameworkupdate（无 fill，走 opts.fill） / 多色 icon-front-word（蓝底白字蓝字）
    altIcons: idx === 1 ? null : idx === 2 || idx === 4 || idx === 5 ? '~#~' : idx % 2 === 0 ? '2' : '3',
    ...(idx === 4 ? { 230517143221027: '~#~', 230517143221030: '~#~', 230517143221037: '~#~' } : {})
  };
});

type Record = (typeof records)[0];
type Records = Record[];

const columns: VTableColumn<Record>[] = [
  {
    field: '230517143221027',
    title: 'Order ID',
    width: 'auto',
    minWidth: 160,
    render: (...params) => {
      return {
        rootContainer: (
          <Link attribute={{ cellInfo: params[1], onClick: event => console.log(event, '1 onClick'), src: 'https://example.com/' }} />
        ),
        renderDefault: false
      };
    },
    sort: true,
    dropDownMenu: [
      { text: 'ere', menuKey: 'aki' },
      { text: 'FSZdz', menuKey: 'zdz' }
    ],
    editor: EditorSymbol.Input
  },
  {
    field: '230517143221030',
    title: 'Customer ID',
    width: 'auto',
    minWidth: 120,
    editor: EditorSymbol.Input
  },
  {
    field: '230517143221032',
    title: 'Product Name',
    width: 'auto',
    minWidth: 180,
    editor: EditorSymbol.Input
  },
  {
    field: '230517143221023',
    title: 'Category',
    width: 'auto',
    minWidth: 100,
    editor: EditorSymbol.Input
  },
  {
    field: '230517143221034',
    title: 'Sub-Category',
    width: 'auto',
    minWidth: 100
  },
  {
    field: '230517143221037',
    title: 'Region',
    width: 'auto',
    minWidth: 80
  },
  {
    field: '230517143221024',
    title: 'City',
    width: 'auto',
    minWidth: 120
  },
  {
    field: '230517143221029',
    title: 'Order Date',
    width: 'auto',
    minWidth: 100,
    editor: EditorSymbol.DatePicker
  },
  {
    field: '230517143221042',
    title: 'Quantity',
    width: 'auto',
    minWidth: 80,
    editor: EditorSymbol.Number
  },
  {
    field: '230517143221040',
    title: 'Sales',
    width: 'auto',
    minWidth: 100
  },
  {
    field: '230517143221041',
    title: 'Profit',
    width: 'auto',
    minWidth: 100
  },
  {
    field: 'altIcons',
    title: 'Status Icon',
    width: 120,
    minWidth: 120,
    style: { padding: [4, 5, 4, 5] },
    editor: ({ table }) =>
      new SelectEditor(table, {
        props: {
          options: [
            { label: 'front-assistant', value: '1' },
            { label: 'front-frameworkupdate', value: '2' },
            { label: 'front-word', value: '3' }
          ]
        }
      }),
    render: (...[, cellInfo]) => {
      const options = VTableFeatureUtils.getEditorOptions(cellInfo);
      const type = VTableFeatureUtils.getEditorLabel(options, cellInfo.value);
      return {
        rootContainer: (
          <EditStyle attribute={{ cellInfo, options }}>
            <Icon
              attribute={{
                type,
                size: 36,
                color: '#666666',
                hoverColor: '#1a73e8',
                activeColor: '#024780',
                onClick: () => console.log('[Icon] click', type),
                onHover: h => console.log('[Icon] hover', type, h)
              }}
            />
          </EditStyle>
        ),
        renderDefault: false
      };
    }
  }
];

// 树结构 demo 数据：按 Category 分层（Category -> Sub-Category -> 行）
type TreeRecord = {
  id: string;
  category: string;
  subCategory: string;
  productName: string;
  sales: number;
  children?: TreeRecord[];
};

const treeRecords: TreeRecord[] = [
  {
    id: 'office',
    category: 'Office Supplies',
    subCategory: '',
    productName: '',
    sales: 0,
    children: [
      {
        id: 'binders',
        category: 'Office Supplies',
        subCategory: 'Binders',
        productName: '',
        sales: 0,
        children: [
          {
            id: 'b1',
            category: 'Office Supplies',
            subCategory: 'Binders',
            productName: 'Wilson Jones Legal Size Ring Binders',
            sales: 52.776
          },
          {
            id: 'b2',
            category: 'Office Supplies',
            subCategory: 'Binders',
            productName: 'Cardinal Slant-D Ring Binder',
            sales: 13.904
          }
        ]
      },
      {
        id: 'fasteners',
        category: 'Office Supplies',
        subCategory: 'Fasteners',
        productName: '',
        sales: 0,
        children: [
          { id: 'f1', category: 'Office Supplies', subCategory: 'Fasteners', productName: 'Ideal Clamps', sales: 6.03 },
          {
            id: 'f2',
            category: 'Office Supplies',
            subCategory: 'Fasteners',
            productName: 'Acco Glide Clips',
            sales: 19.6
          }
        ]
      },
      {
        id: 'paper',
        category: 'Office Supplies',
        subCategory: 'Paper',
        productName: '',
        sales: 0,
        children: [
          { id: 'p1', category: 'Office Supplies', subCategory: 'Paper', productName: 'Xerox 1915', sales: 209.7 }
        ]
      }
    ]
  },
  {
    id: 'furniture',
    category: 'Furniture',
    subCategory: '',
    productName: '',
    sales: 0,
    children: [
      {
        id: 'chairs',
        category: 'Furniture',
        subCategory: 'Chairs',
        productName: '',
        sales: 0,
        children: [
          {
            id: 'c1',
            category: 'Furniture',
            subCategory: 'Chairs',
            productName: 'Global Leather and Oak Executive Chair',
            sales: 300.98
          },
          {
            id: 'c2',
            category: 'Furniture',
            subCategory: 'Chairs',
            productName: 'DMI Arturo Collection Wood Chair',
            sales: 1207.84
          }
        ]
      },
      {
        id: 'bookcases',
        category: 'Furniture',
        subCategory: 'Bookcases',
        productName: '',
        sales: 0,
        children: [
          {
            id: 'bc1',
            category: 'Furniture',
            subCategory: 'Bookcases',
            productName: 'Bush Westfield Collection Bookcases',
            sales: 323.136
          }
        ]
      }
    ]
  },
  {
    id: 'technology',
    category: 'Technology',
    subCategory: '',
    productName: '',
    sales: 0,
    children: [
      {
        id: 'phones',
        category: 'Technology',
        subCategory: 'Phones',
        productName: '',
        sales: 0,
        children: [
          {
            id: 't1',
            category: 'Technology',
            subCategory: 'Phones',
            productName: 'Gear Head AU3700S Headset',
            sales: 90.93
          },
          { id: 't2', category: 'Technology', subCategory: 'Phones', productName: 'Adtran 1202752G1', sales: 302.376 }
        ]
      }
    ]
  }
];

const treeColumns: VTableColumn<TreeRecord>[] = [
  {
    field: 'category',
    title: 'Category / Sub-Category / Product',
    width: 280,
    tree: true
  },
  {
    field: 'productName',
    title: 'Product Name',
    width: 'auto'
  },
  {
    field: 'subCategory',
    title: 'Sub-Category',
    width: 140
  },
  {
    field: 'sales',
    title: 'Sales',
    width: 100
  }
];

export const ListTableDemo: React.FC = () => {
  const [tableInstance, setTableInstance] = useState<ListTable<Record> | null>(null);
  const latestTableInstance = useLatest(tableInstance);

  const { setStore, store } = useStore<{
    columns: VTableColumn<Record>[];
    records: Records;
  }>(() => ({
    columns,
    records
  }));

  const onCreated = ({ tableInstance: instance }: { tableInstance: ListTable<Record> }) => {
    setTableInstance(instance);
    instance.on('sort_click', (params: any) => {
      console.log(params, 'params');
      return true;
    });
    instance.on('change_cell_value', (params: any) => {
      console.log(params, 'params');
    });
    instance.on('scroll', () => {
      // no-op
    });
    void latestTableInstance;
  };

  const baseProps = {
    mosaic: { value: '~#~', scope: 'value' },
    widthMode: 'adaptive',
    heightMode: 'autoHeight',
    defaultRowHeight: 30,
    cellStyles: { padding: [0, 5, 0, 5] as number[], fontSize: 12 },
    rowSeriesNumber: {
      cellType: 'text',
      title: '序号',
      width: 'auto',
      dragOrder: true,
      headerStyle: { color: '#666' },
      disableColumnResize: true
    },
    hover: { highlightMode: 'row', disableHeaderHover: true },
    keyboardOptions: { copySelected: true, pasteValueToCell: true },
    select: { disableHeaderSelect: true },
    theme: {
      frameStyle: { borderLineWidth: 0 },
      defaultStyle: { borderColor: '#E4E4E4' },
      headerStyle: { bgColor: '#ECECEC', fontWeight: 'normal', fontSize: 12, padding: [5, 5, 5, 5], color: '#666' },
      selectionStyle: { cellBorderColor: '#0563b2' }
    },
    tooltip: {
      format(cellInfo: any) {
        return cellInfo.targetText || cellInfo.value;
      },
      template(cellInfo: any) {
        const value = cellInfo.targetText || cellInfo.value;
        return value ? <div>{value}</div> : null;
      },
      className: 'defineTooltip',
      style: { bgColor: 'black', color: 'white', padding: [4, 5, 6, 7] as number[] }
    },
    menu: {
      dropDownMenuHighlight: [{ field: '230517143221027', menuKey: 'aki' }]
    },
    excelOptions: { fillHandle: true },
    dragOrder: { dragHeaderMode: 'all', frozenColDragHeaderMode: 'adjustFrozenCount' }
  } satisfies Partial<OnChainVTableProps<Record>>;

  return (
    <ConfigProvider theme={{ token: { colorPrimary: '#0563b2' } }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Section title="① 基础表格（标准 ListTable）">
          <OnChainVTable<Record>
            {...baseProps}
            rowKey={'id'}
            columns={store.columns}
            records={store.records}
            style={{ width: '100%', height: 480 }}
            extra={{ onCreated }}
            iconfont="//at.alicdn.com/t/c/font_3188056_7mgyuy2v9j9.js"
            editStyle={{
              latest: 'latestValue',
              saved: 'savedValue'
            }}
          />
          )
        </Section>

        <Section title="② 分组表（VTable 原生 groupBy）">
          <OnChainVTable<Record>
            {...baseProps}
            rowKey={'id'}
            columns={store.columns}
            records={store.records}
            style={{ width: '100%', height: 480 }}
            groupConfig={{
              groupBy: '230517143221023',
              titleFieldFormat: (record: any) => {
                const name = record?.vtableMergeName ?? '(empty)';
                const count = record?.children?.length ?? 0;
                return `${name}（${count} 条）`;
              },
              enableTreeStickCell: true
            }}
          />
          )
        </Section>

        <Section title="③ 树结构表（column.tree + records.children）">
          <OnChainVTable<TreeRecord>
            {...baseProps}
            rowKey={'id'}
            columns={treeColumns}
            records={treeRecords}
            style={{ width: '100%', height: 480 }}
          />
          )
        </Section>
      </div>
    </ConfigProvider>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section
    style={{
      border: '1px solid #d9d9d9',
      borderRadius: 4,
      overflow: 'hidden'
    }}
  >
    <header
      style={{
        padding: '8px 12px',
        background: '#fafafa',
        borderBottom: '1px solid #d9d9d9',
        fontWeight: 500
      }}
    >
      {title}
    </header>
    <div style={{ padding: 12 }}>{children}</div>
  </section>
);

export default ListTableDemo;
