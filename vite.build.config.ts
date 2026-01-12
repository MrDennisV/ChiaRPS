import { defineConfig } from 'vite';
import { resolve } from 'path';

/**
 * Build configuration for creating the .chiagame bundle
 *
 * Output structure in dist/:
 * - game.js      (ES module with everything bundled)
 * - styles.css   (extracted styles)
 * - clsp/        (smart contracts)
 * - manifest.json
 */
export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'ChiaGame',
      fileName: 'game',
      formats: ['es']  // ES module for dynamic import
    },
    outDir: 'dist',
    emptyOutDir: true,
    minify: 'terser',
    cssCodeSplit: false,  // Bundle CSS into JS
    rollupOptions: {
      output: {
        // Keep everything in one file
        inlineDynamicImports: true,
        // Ensure styles are inlined
        assetFileNames: '[name][extname]'
      }
    }
  },
  resolve: {
    alias: {
      '@sdk': resolve(__dirname, 'sdk'),
      '@src': resolve(__dirname, 'src')
    }
  }
});
