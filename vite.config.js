import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_DEV_PROXY_TARGET;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
              { name: 'charts', test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|es-toolkit|@reduxjs|immer|reselect)[\\/]/ },
              { name: 'maps', test: /node_modules[\\/](leaflet|react-leaflet|@react-leaflet)[\\/]/ },
              { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
              // Everything else — except the Excel/PDF export libraries, which stay in their own
              // lazy chunks (loaded only when someone clicks Excel / PDF)
              {
                name: 'vendor',
                test: /node_modules[\\/](?!(write-excel-file|jspdf|jspdf-autotable|fflate|fast-png|iobuffer|pako|canvg|html2canvas|dompurify|stackblur-canvas|rgbcolor|svg-pathdata|core-js|raf|performance-now)[\\/])/,
              },
            ],
          },
        },
      },
    },
    server: {
      // port: 5174,
      // Optional: proxy /api to the backend in dev to avoid CORS.
      // Set VITE_DEV_PROXY_TARGET and leave VITE_API_BASE_URL empty.
      proxy: proxyTarget ? { '/api': { target: proxyTarget, changeOrigin: true } } : undefined,
    },
  };
});
