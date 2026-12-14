import { staticFile } from 'remotion';

/**
 * Polices Inter : utilisées depuis le système si elles sont installées (rendu le plus fiable),
 * sinon chargées depuis public/fonts via @font-face (sans bloquer le rendu).
 */
const css = [
  ['InterDisplay', 'InterDisplay-Black.otf', 900],
  ['InterDisplay', 'InterDisplay-Bold.otf', 700],
  ['Inter', 'Inter-Bold.otf', 700],
  ['Inter', 'Inter-SemiBold.otf', 600],
  ['Inter', 'Inter-Medium.otf', 500],
]
  .map(([f, file, w]) => `@font-face{font-family:'${f}';src:local('${f}'),url('${staticFile(`fonts/${file}`)}') format('opentype');font-weight:${w};font-display:block;}`)
  .join('\n');

if (typeof document !== 'undefined' && !document.getElementById('inter-fonts')) {
  const style = document.createElement('style');
  style.id = 'inter-fonts';
  style.textContent = css;
  document.head.appendChild(style);
}
