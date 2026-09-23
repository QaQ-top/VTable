import { Placement } from '@/const';
import { ConfigProvider, ConfigProviderProps, Tooltip } from 'antd';
import { VTableTooltipOptions } from '@/table/feature/types';
import React, { useEffect } from 'react';

export const VTableTooltip: React.FC<{
  configProviderProps?: ConfigProviderProps;
  placement?: Placement;
  minWidth?: string | number;
  options?: VTableTooltipOptions;
  children?: React.ReactNode;
}> = (props) => {
  const styles = props.options?.style;

  useEffect(() => {
    if (styles) {
      const tooltip = document.querySelector<HTMLDivElement>('.v_table_tooltip');
      if (tooltip) {
        tooltip.style.cssText = `
          ${tooltip.style.cssText}
          ${styles.bgColor ? ` background-color:${styles.bgColor} !important;` : ''}
          ${styles.padding ? `padding:${styles.padding.join('px ')}px;` : ''}
        `;
      }
    }
  }, []);

  return (
    <ConfigProvider {...props.configProviderProps}>
      <Tooltip
        title={props.children}
        placement={props.placement || 'bottom'}
        open={true}
        arrow={false}
        mouseEnterDelay={0}
        align={{ offset: [0, 0] }}
        classNames={{
          container: `${props.options?.className ?? ''} v_table_tooltip`,
        }}
        
        styles={{
          root: {
            // pointerEvents: 'none',
            minWidth: props.minWidth,
            maxWidth: styles?.maxWidth,
            maxHeight: styles?.maxHeight,
          },
          container: {
            ...styles,
            padding: undefined,
          },
        }}
      >
        <div style={{ height: '100%', width: '100%', pointerEvents: 'none', opacity: 0, visibility: 'hidden' }}></div>
      </Tooltip>
    </ConfigProvider>
  );
};