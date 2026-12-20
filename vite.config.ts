import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the build works on the default GitHub Pages URL
// (/etalii-fix/) and later under etalii.net/fix without changes.
export default defineConfig({
  plugins: [react()],
  base: './',
})
