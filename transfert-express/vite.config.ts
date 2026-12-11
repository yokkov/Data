import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base relative : l'app fonctionne aussi bien servie à la racine que dans un sous-dossier
// (GitHub Pages, NAS de boutique, ouverture du dossier dist/ via un serveur local).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Le cœur métier (src/domain) est pur et entièrement testable : on y exige 80 %.
    coverage: { include: ['src/domain/**/*.ts'], exclude: ['src/domain/**/*.test.ts'], thresholds: { lines: 80, functions: 80, branches: 80 } },
  },
});
