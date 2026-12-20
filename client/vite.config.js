import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Read the shared .env at the repository root (one level up).
  const env = loadEnv(mode, '..', '');
  const apiTarget = `http://localhost:${env.PORT || 5000}`;

  return {
    plugins: [react()],
    envDir: '..',
    build: { chunkSizeWarningLimit: 900 }, // Recharts is a large library
    server: {
      port: 5173,
      // In development, "/api/..." requests are forwarded to the Express server.
      proxy: { '/api': apiTarget },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.js',
    },
  };
});
