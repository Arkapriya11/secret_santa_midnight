import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import wasm from 'vite-plugin-wasm';
import topLevelAwait from 'vite-plugin-top-level-await';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    wasm(),
    topLevelAwait(),
    nodePolyfills({
      include: ['buffer', 'process', 'stream', 'crypto', 'util', 'events', 'string_decoder', 'sys', 'io', 'vm'],
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
    }),
    viteStaticCopy({
      targets: [
        {
          src: '../contract/dist/managed/secret_santa/zkir/*.bzkir',
          dest: 'zkir'
        },
        {
          src: '../contract/dist/managed/secret_santa/keys/*',
          dest: 'keys'
        }
      ]
    })
  ],
  define: {
    'global': 'globalThis',
    'process.env': {},
    'process.version': '""',
  },
  resolve: {
    alias: {
      "@midnight-ntwrk/compact-runtime": path.resolve(__dirname, "../node_modules/@midnight-ntwrk/compact-runtime/dist/index.js"),
      "@midnight-ntwrk/ledger": path.resolve(__dirname, "../node_modules/@midnight-ntwrk/ledger/dist/index.js"),
      "isomorphic-ws": path.resolve(__dirname, "src/shims/isomorphic-ws.js"),
      "stream": "stream-browserify",
      "crypto": "crypto-browserify",
      "util": "util",
      "buffer": "buffer",
    }
  },
  optimizeDeps: {
    include: ['object-inspect', 'buffer', 'stream-browserify', 'crypto-browserify'],
    exclude: [
      '@midnight-ntwrk/ledger-wasm-node',
      '@midnight-ntwrk/compact-runtime',
    ],
    esbuildOptions: {
      target: 'esnext',
      define: {
        global: 'globalThis',
      },
    },
  },
  build: {
    target: 'esnext',
    sourcemap: false,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: ['..'],
    },
    proxy: {
      '/api/proof-server': {
        target: 'http://localhost:6300',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/proof-server/, ''),
        secure: false,
      },
      '/check': {
        target: 'http://localhost:6300',
        changeOrigin: true,
        secure: false,
      },
      '/prove': {
        target: 'http://localhost:6300',
        changeOrigin: true,
        secure: false,
      }
    }
  },
});
