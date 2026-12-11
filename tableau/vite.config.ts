import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// Chemins relatifs : le site est servi sous /<dépôt>/bonplans/ sur GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react()],
});
