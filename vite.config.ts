import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';

export default defineConfig({
  optimizeDeps: { include: ['jspdf'] },
  plugins: [
    stylex.vite({ useCSSLayers: { before: ['reset', 'base'], prefix: 'stylex' } }),
    react(),
  ],
});
