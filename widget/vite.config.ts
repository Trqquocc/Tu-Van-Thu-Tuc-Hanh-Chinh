import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
  },
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.tsx'),
      name: 'TTHCChat',
      fileName: 'tthc-chat',
      formats: ['iife'],
    },
    rollupOptions: {
      // Bundle React into the widget (self-contained)
      external: [],
      output: {
        // Rename tthc-chat.iife.js → tthc-chat.js
        entryFileNames: 'tthc-chat.js',
        assetFileNames: 'tthc-chat.[ext]',
      },
    },
    cssCodeSplit: false,
  },
});
