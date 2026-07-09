import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue2'
import { resolve } from 'path'

export default defineConfig(({ mode }) => {
  const isLib = mode !== 'development'

  return {
    plugins: [vue()],
    server: {
      port: 5180,
      strictPort: true, // 固定端口；被占用时直接报错，不自动顺延
      open: true
    },
    build: isLib
      ? {
          lib: {
            entry: resolve(__dirname, 'src/index.js'),
            name: 'QuickSelect',
            fileName: 'quick-select',
            formats: ['es', 'umd']
          },
          rollupOptions: {
            // Do not bundle peer deps; the host app provides them.
            external: ['vue', 'element-ui'],
            output: {
              globals: {
                vue: 'Vue',
                'element-ui': 'ELEMENT'
              },
              // Emit a single predictable css file: dist/quick-select.css
              assetFileNames: 'quick-select.[ext]'
            }
          }
        }
      : undefined
  }
})
