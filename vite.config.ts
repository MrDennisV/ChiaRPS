import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'path';
import { existsSync, readFileSync } from 'fs';

// Plugin to serve files from dist folder
function serveDistPlugin(): Plugin {
  return {
    name: 'serve-dist',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/dist/')) {
          const filePath = resolve(__dirname, req.url.slice(1));
          if (existsSync(filePath)) {
            const content = readFileSync(filePath);
            // Set appropriate content type
            if (req.url.endsWith('.chiagame')) {
              res.setHeader('Content-Type', 'application/octet-stream');
            }
            res.end(content);
            return;
          }
        }
        next();
      });
    }
  };
}

export default defineConfig({
  root: '.',
  publicDir: 'assets',
  plugins: [serveDistPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    port: 5173,
    open: '/test-harness/',
    fs: {
      allow: ['..', 'dist']
    }
  },
  resolve: {
    alias: {
      '@sdk': resolve(__dirname, 'sdk'),
      '@src': resolve(__dirname, 'src')
    }
  }
});
