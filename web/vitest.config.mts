import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  // aliases explícitos abaixo (o Vite 8 dispensa o plugin vite-tsconfig-paths)
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    exclude: ['tests/e2e/**'],

    setupFiles: ['./tests/integration/setup.ts'],

    alias: [
      { 
        find: '@/backend',
        replacement: resolve(import.meta.dirname, './src/app/(backend)') 
      },
      {
        find: '@/frontend',
        replacement: resolve(import.meta.dirname, './src/app/(frontend)')
      },
      {
        find: '@',
        replacement: resolve(import.meta.dirname, './src')
      },
    ],
  
  coverage: {
    reporter: ['text', 'json', 'html'],
    reportsDirectory: './tests/coverage',
    include: [
      'src/**/*.{ts,tsx}',
    ],
    exclude: [
      'src/generated/**',       // exclude prisma-generated files
      'src/components/ui/**',   // exclude shadcn components
      '**/*.d.ts',              // exclude type defs
    ],
  },

  server: {
    deps: {
      inline: ['next']
    }
  },
  }
})