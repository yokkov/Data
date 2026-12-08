// Génère js/config.js à partir des variables d'environnement
// SUPABASE_URL et SUPABASE_ANON_KEY (utile sur Netlify, Vercel, GitHub Pages…).
//   SUPABASE_URL=https://xyz.supabase.co SUPABASE_ANON_KEY=eyJ... node scripts/generer-config.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = process.env.SUPABASE_URL?.trim();
const cle = process.env.SUPABASE_ANON_KEY?.trim();

if (!url || !cle) {
  console.error('SUPABASE_URL et SUPABASE_ANON_KEY doivent être définies.');
  process.exit(1);
}
if (!/^https:\/\/[^\s/]+/.test(url)) {
  console.error('SUPABASE_URL doit commencer par https://');
  process.exit(1);
}

const cible = fileURLToPath(new URL('../js/config.js', import.meta.url));
const contenu = `// Généré par scripts/generer-config.mjs — ne pas éditer à la main.
export const SUPABASE_URL = ${JSON.stringify(url)};
export const SUPABASE_ANON_KEY = ${JSON.stringify(cle)};
`;
writeFileSync(cible, contenu);
console.log(`Configuration écrite dans ${cible}`);
