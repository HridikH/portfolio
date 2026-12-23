import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        viewer: resolve(__dirname, 'viewer.html'),
        glasses: resolve(__dirname, 'glasses.html'),
        k1: resolve(__dirname, 'k1.html'),
        projects: resolve(__dirname, 'projects.html'),
        geoaudit: resolve(__dirname, 'geoaudit.html'),
        anyskin: resolve(__dirname, 'anyskin.html'),
      },
    },
    chunkSizeWarningLimit: 1200,
  },
});
