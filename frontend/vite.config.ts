import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      // The API is proxied so the refresh cookie stays same-origin in development.
      proxy: { '/api': { target: env.VITE_API_PROXY ?? 'http://localhost:4000', changeOrigin: true } },
    },
    // 'hidden': maps are generated for debugging but not referenced from the shipped files.
    build: { sourcemap: 'hidden', chunkSizeWarningLimit: 1500 },
  };
});
