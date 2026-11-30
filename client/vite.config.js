import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Only VITE_* variables are exposed to the browser. Never put secrets in them.
export default defineConfig({
  plugins: [react()],
  envDir: path.resolve(import.meta.dirname, '..'),
  server: { port: 5173, host: true }
});
