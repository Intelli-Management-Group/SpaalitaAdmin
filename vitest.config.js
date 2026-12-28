import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './tests/setup.jsx',
    include: ['tests/**/*.test.{js,jsx}'],
    // Never let tests reach a real server
    env: { VITE_API_BASE_URL: 'http://api.test/api' },
    testTimeout: 15000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx,ts,tsx}'],
      reporter: ['text', 'html'],
    },
  },
});
