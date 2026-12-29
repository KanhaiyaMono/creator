import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The page calls /api, and Vite passes it on to the server.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
});
