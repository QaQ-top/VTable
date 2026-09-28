import { decodeReactDom } from '../src/scenegraph/component/custom';

(globalThis as { __VERSION__?: string }).__VERSION__ = 'none';

const reactElementType = Symbol.for('react.element');

type TestGraphic = {
  type: string;
  attribute: unknown;
  on: jest.Mock;
  states?: unknown;
  sharedStateDefinitions?: unknown;
};

function createElement(type: (params: { attribute: unknown }) => TestGraphic, props: Record<string, unknown>) {
  // 真实 React 元素是 Object.freeze 过的，mock 也冻结以确保 spread 路径能扛住
  return Object.freeze({
    $$typeof: reactElementType,
    type,
    props: Object.freeze({ ...props })
  });
}

function createGraphic(type: string) {
  return ({ attribute }: { attribute: unknown }) => ({
    type,
    attribute,
    on: jest.fn()
  });
}

describe('decodeReactDom state config', () => {
  it('passes local states to graphics', () => {
    const states = {
      hover: {
        fill: 'red'
      }
    };

    const graphic = decodeReactDom(
      createElement(createGraphic('text'), {
        attribute: {
          id: 'label',
          name: 'label'
        },
        states
      })
    );

    expect(graphic.states).toBe(states);
  });

  it('passes shared state definitions to group graphics', () => {
    const sharedStateDefinitions = {
      hover: {
        patch: {
          fill: 'red'
        }
      }
    };

    const group = decodeReactDom(
      createElement(createGraphic('group'), {
        attribute: {
          id: 'owner',
          name: 'owner'
        },
        sharedStateDefinitions
      })
    );

    expect(group.sharedStateDefinitions).toBe(sharedStateDefinitions);
  });

  it('unwraps React component wrappers that return JSX', () => {
    // 模拟业务里 <Link attribute={...} /> 包一层 <Cell/> 的写法
    const Inner = createGraphic('group');
    const Wrapper = ({ attribute }: { attribute: { id: string; name: string } }) =>
      createElement(Inner, { attribute });

    const result = decodeReactDom(
      createElement(Wrapper as any, {
        attribute: { id: 'cell-1', name: 'cell-1' }
      })
    );

    expect(result.type).toBe('group');
    expect(result.attribute).toEqual({ id: 'cell-1', name: 'cell-1' });
  });

  it('forwards states from a wrapper component to the inner graphic', () => {
    const states = { hover: { fill: 'red' } };
    const Inner = createGraphic('group');
    const Wrapper = ({ attribute }: { attribute: unknown }) => createElement(Inner, { attribute });

    const result = decodeReactDom(
      createElement(Wrapper as any, {
        attribute: { id: 'cell-2' },
        states
      })
    );

    expect(result.states).toBe(states);
  });
});
