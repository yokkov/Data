/**
 * Schematic illustrations (viewBox 0 0 360 200). Classes:
 *  .o outline (ink), .m muted, .a accent stroke, .af accent fill, .t teal.
 */
const phoneTop = '<rect class="o" x="110" y="30" width="140" height="150" rx="18"/>';

export const FIGURES = {
  power: `
    <rect class="o" x="135" y="20" width="90" height="165" rx="16"/>
    <rect class="m" x="143" y="32" width="74" height="141" rx="8"/>
    <path class="a" d="M180 78v22"/><path class="a" d="M166 88a20 20 0 1 0 28 0"/>
    <rect class="af" x="225" y="62" width="5" height="26" rx="2"/>
    <path class="a dash" d="M240 75h40"/><text x="286" y="79" class="lbl">Éteindre</text>
    <rect class="t" x="40" y="70" width="58" height="30" rx="5"/><rect class="t" x="98" y="80" width="5" height="10" rx="1"/>
    <rect class="tf" x="44" y="74" width="12" height="22" rx="2"/>
    <text x="34" y="122" class="lbl">&lt; 25 %</text>`,
  heat: `
    ${phoneTop}
    <rect class="m" x="122" y="42" width="116" height="126" rx="10"/>
    <path class="a wave" d="M150 196c6-8-6-12 0-20s-6-12 0-20"/>
    <path class="a wave" d="M180 196c6-8-6-12 0-20s-6-12 0-20"/>
    <path class="a wave" d="M210 196c6-8-6-12 0-20s-6-12 0-20"/>
    <rect class="af soft" x="110" y="150" width="140" height="30" rx="10"/>
    <text x="262" y="160" class="lbl">≈ 80 °C</text><text x="262" y="176" class="lbl m2">1 à 2 min</text>`,
  suction: `
    ${phoneTop}
    <rect class="m" x="122" y="42" width="116" height="126" rx="10"/>
    <ellipse class="a" cx="180" cy="148" rx="30" ry="9"/>
    <path class="a" d="M170 140v-30h20v30"/><path class="a" d="M180 110V82"/><path class="a" d="m170 92 10-10 10 10"/>
    <path class="af" d="M60 172 118 160l2 8-58 12z"/><text x="40" y="160" class="lbl">médiator</text>`,
  slice: `
    <rect class="o" x="40" y="96" width="280" height="16" rx="6"/>
    <rect class="m" x="40" y="86" width="280" height="10" rx="4"/>
    <path class="af" d="M150 92 210 60l8 10-60 30z"/>
    <path class="a dash" d="M110 100h-50"/><path class="a dash" d="M240 100h60"/><path class="a" d="m290 94 10 6-10 6"/>
    <text x="40" y="140" class="lbl">Écran</text><text x="40" y="160" class="lbl m2">Châssis — ne pas enfoncer à plus de 3 mm</text>`,
  book: `
    <rect class="o" x="60" y="40" width="110" height="140" rx="14"/>
    <rect class="m" x="72" y="52" width="86" height="116" rx="6"/>
    <rect class="t" x="84" y="64" width="62" height="70" rx="4"/>
    <rect class="af soft" x="110" y="120" width="26" height="10" rx="2"/>
    <path class="o" d="M190 40l110 -12v168l-110-16z"/>
    <path class="a dash" d="M175 60c10-18 10-18 20-20"/><path class="a" d="m188 34 8 6-8 6"/>
    <text x="214" y="112" class="lbl">charnière</text>`,
  screws: `
    <rect class="o" x="80" y="50" width="200" height="100" rx="12"/>
    <rect class="m" x="120" y="74" width="120" height="52" rx="6"/>
    <g class="a"><circle cx="104" cy="74" r="9"/><path d="M98 74h12M104 68v12"/></g>
    <g class="a"><circle cx="256" cy="74" r="9"/><path d="M250 74h12M256 68v12"/></g>
    <g class="a"><circle cx="104" cy="126" r="9"/><path d="M99 121l10 10M109 121l-10 10"/></g>
    <g class="a"><circle cx="256" cy="126" r="9"/><path d="M256 117v9l7 5M256 126l-7 5"/></g>
    <text x="40" y="180" class="lbl">Notez l'emplacement de chaque vis — longueurs différentes !</text>`,
  connector: `
    <rect class="m" x="40" y="70" width="280" height="80" rx="10"/>
    <rect class="o" x="150" y="96" width="60" height="28" rx="4"/>
    <path class="o" d="M150 110H70"/>
    <path class="af" d="M226 140 290 60l8 6-62 82z"/>
    <path class="a" d="M214 104l12-12"/><path class="a" d="m216 92 10 0 0 10"/>
    <text x="40" y="180" class="lbl">Soulevez à la verticale, jamais en biais</text>`,
  battery: `
    <rect class="o" x="90" y="40" width="180" height="120" rx="14"/>
    <path class="a" d="m182 80-14 22h24l-14 22"/>
    <path class="af" d="M110 160h20v34h-20z"/><path class="af" d="M230 160h20v34h-20z"/>
    <path class="a dash" d="M120 196v-0"/>
    <text x="270" y="190" class="lbl">tirettes</text>
    <text x="96" y="30" class="lbl m2">Tirez lentement, à plat, à faible angle</text>`,
  port: `
    <rect class="o" x="60" y="70" width="240" height="70" rx="35"/>
    <rect class="m" x="90" y="92" width="180" height="26" rx="13"/>
    <path class="tf" d="M100 110c20-6 40 4 60-2s40 6 60-2 30 2 40 0v6H100z"/>
    <path class="af" d="M300 20 196 104l-6-6L294 14z"/>
    <text x="60" y="170" class="lbl">Peluche tassée au fond du port</text>`,
  camera: `
    <rect class="o" x="110" y="40" width="140" height="120" rx="16"/>
    <circle class="o" cx="160" cy="84" r="22"/><circle class="a" cx="160" cy="84" r="10"/>
    <circle class="o" cx="160" cy="128" r="18"/><circle class="m" cx="160" cy="128" r="7"/>
    <circle class="af" cx="214" cy="80" r="5"/>
    <path class="a dash" d="M250 84h40"/><text x="292" y="88" class="lbl">module</text>`,
  speaker: `
    <rect class="o" x="80" y="80" width="200" height="60" rx="10"/>
    <g class="m">${Array.from({ length: 9 }, (_, i) => `<circle cx="${120 + i * 15}" cy="110" r="4"/>`).join('')}</g>
    <path class="a" d="M296 96a20 20 0 0 1 0 28"/><path class="a" d="M308 86a34 34 0 0 1 0 48"/>
    <text x="80" y="170" class="lbl">Grille et joint d'étanchéité</text>`,
  reassemble: `
    <rect class="o" x="135" y="20" width="90" height="165" rx="16"/>
    <rect class="t" x="143" y="32" width="74" height="141" rx="8"/>
    <circle class="af" cx="180" cy="102" r="22"/><path class="ink" d="m170 102 7 7 14-14"/>
    <text x="240" y="100" class="lbl">Testez avant</text><text x="240" y="116" class="lbl">de recoller</text>`,
} as const;

export type FigureName = keyof typeof FIGURES;
