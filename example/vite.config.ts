import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';

/**
 * Strategy:
 * 1. Local monorepo packages (vtable-sheet / vtable / vtable-plugins / vtable-editors) point to source.
 * 2. VTable internal aliases (@src/*, @vutils-extension) point to vtable source.
 * 3. @visactor/* packages are NOT aliased here.
 *    We created a symlink: monorepo-root/node_modules/@visactor -> example/node_modules/@visactor.
 *    So monorepo source 'import "@visactor/xxx"' finds them via Node's upward module resolution
 *    and sub-paths are resolved correctly via package.json exports.
 *    (Aliasing them here would cause vite/rolldown to skip exports and fs-read the raw sub-path.)
 * 4. Tool npm packages (lodash/exceljs/...) DO need sub-path aliases because they have no exports.
 * 5. Source files use the build-time constant __VERSION__ (declared in global.d.ts);
 *    we inject it here so the browser runtime resolves it.
 * 6. Lib mode (`pnpm build:lib`): produces example/dist/onchain-v-table.js + .cjs + .umd.cjs
 *    so the package can be `pnpm pack`-ed and consumed by downstream apps.
 */

const monorepoRoot = path.resolve(__dirname, '..');
const exampleNm = path.resolve(__dirname, 'node_modules');

function readVersion(pkgName: string): string {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(monorepoRoot, `packages/${pkgName}/package.json`), 'utf-8'));
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export default defineConfig(({ mode }) => {
  const isLibBuild = mode === 'lib';

  return {
    server: {
      host: '0.0.0.0',
      port: 5173,
    },
    resolve: {
      dedupe: [
        '@visactor/vutils',
        '@visactor/vutils-extension',
        '@visactor/vdataset',
        '@visactor/vscale',
        '@visactor/vrender',
        '@visactor/vrender-core',
        '@visactor/vrender-kits',
        '@visactor/vrender-components',
        '@visactor/vrender-animate'
      ],
      alias: [
        { find: '@', replacement: path.resolve(__dirname, 'src') },
        // Local monorepo packages -> source
        { find: /^@visactor\/vtable\/es\/(.*)/, replacement: path.resolve(monorepoRoot, 'packages/vtable/src/$1') },
        { find: '@visactor/vtable-sheet', replacement: path.resolve(monorepoRoot, 'packages/vtable-sheet/src/index.ts') },
        { find: '@visactor/vtable-editors', replacement: path.resolve(monorepoRoot, 'packages/vtable-editors/src/index.ts') },
        { find: '@visactor/vtable-plugins', replacement: path.resolve(monorepoRoot, 'packages/vtable-plugins/src/index.ts') },
        { find: '@visactor/vtable', replacement: path.resolve(monorepoRoot, 'packages/vtable/src/index.ts') },

        // VTable internal aliases (from packages/vtable/tsconfig.json paths)
        { find: '@src/vrender', replacement: path.resolve(monorepoRoot, 'packages/vtable/src/vrender.ts') },
        { find: /^@src\/(.*)/, replacement: path.resolve(monorepoRoot, 'packages/vtable/src/$1') },
        { find: '@src', replacement: path.resolve(monorepoRoot, 'packages/vtable/src') },
        { find: '@vutils-extension', replacement: path.resolve(monorepoRoot, 'packages/vtable/src/vutil-extension-temp') },

        // The 4.0.7 ESM build reads a loop-local variable after it goes out of scope in removeListener.
        { find: /^eventemitter3$/, replacement: path.join(exampleNm, 'eventemitter3/index.js') },

        // Tool npm packages sub-path aliases (no exports, must alias)
        { find: /^lodash(\/.*)?$/, replacement: path.join(exampleNm, 'lodash$1') },
        { find: /^exceljs(\/.*)?$/, replacement: path.join(exampleNm, 'exceljs$1') },
        { find: /^file-saver(\/.*)?$/, replacement: path.join(exampleNm, 'file-saver$1') },
        { find: /^big\.js(\/.*)?$/, replacement: path.join(exampleNm, 'big.js$1') },
        { find: /^cssfontparser(\/.*)?$/, replacement: path.join(exampleNm, 'cssfontparser$1') },
        { find: /^gifuct-js(\/.*)?$/, replacement: path.join(exampleNm, 'gifuct-js$1') },
        { find: /^inversify(\/.*)?$/, replacement: path.join(exampleNm, 'inversify$1') },
        { find: /^axios(\/.*)?$/, replacement: path.join(exampleNm, 'axios$1') }
      ]
    },
    plugins: [react()],
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        '@visactor/vutils',
        '@visactor/vscale',
        '@visactor/vdataset',
        '@visactor/vrender',
        '@visactor/vrender-core',
        '@visactor/vrender-kits',
        '@visactor/vrender-components',
        '@visactor/vrender-animate',
        '@visactor/vutils-extension',
        'lodash',
        'exceljs',
        'file-saver',
        'big.js',
        'cssfontparser',
        'gifuct-js',
        'inversify',
        'axios',
        'dayjs'
      ],
      exclude: [
        '@visactor/vtable-sheet',
        '@visactor/vtable',
        '@visactor/vtable-plugins',
        '@visactor/vtable-editors'
      ]
    },
    define: {
      __VERSION__: JSON.stringify(readVersion('vtable')),
      __VTableSheet_VERSION__: JSON.stringify(readVersion('vtable-sheet')),
      __VTablePlugins_VERSION__: JSON.stringify(readVersion('vtable-plugins')),
      __VTableEditors_VERSION__: JSON.stringify(readVersion('vtable-editors'))
    },
    // Only emit lib bundles when invoked with `--mode lib` (or `build:lib` script).
    ...(isLibBuild
      ? {
          build: {
            outDir: 'dist',
            emptyOutDir: true,
            cssCodeSplit: false,
            sourcemap: true,
            lib: {
              entry: path.resolve(__dirname, 'src/entry.ts'),
              name: 'OnchainVTable',
              fileName: (format) => (format === 'es' ? 'onchain-v-table.js' : `onchain-v-table.${format}.cjs`),
              formats: ['es', 'cjs', 'umd']
            },
            rollupOptions: {
              external: [
                'react',
                'react-dom',
                'react/jsx-runtime',
                /^@visactor\//,
                'lodash',
                'exceljs',
                'file-saver',
                'big.js',
                'cssfontparser',
                'gifuct-js',
                'inversify',
                'axios'
              ],
              output: {
                globals: {
                  react: 'React',
                  'react-dom': 'ReactDOM',
                  'react/jsx-runtime': 'jsxRuntime'
                }
              }
            }
          }
        }
      : {})
  };
});
