// Widget TradingView XAUUSD (chargé à la demande). En cas de blocage réseau/CSP, affiche un lien de repli.
const TV_SCRIPT = 'https://s3.tradingview.com/tv.js';
const CONTAINER_ID = 'tv-xauusd';
const TV_LINK = 'https://www.tradingview.com/chart/?symbol=OANDA%3AXAUUSD';

let mounted = false;

function fallback(panel, tape) {
  const box = document.createElement('div');
  box.className = 'tv-fallback';
  const msg = document.createElement('p');
  msg.textContent = 'Le widget TradingView ne peut pas être chargé dans cet environnement.';
  const link = document.createElement('a');
  link.href = TV_LINK;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Ouvrir OANDA:XAUUSD sur TradingView ↗';
  box.append(msg, link);
  panel.replaceChildren(box);
  tape.alert('TRADINGVIEW', 'Widget indisponible (réseau ou politique de sécurité) — lien externe proposé');
}

function createWidget() {
  // eslint-disable-next-line no-new, no-undef
  new window.TradingView.widget({
    container_id: CONTAINER_ID,
    autosize: true,
    symbol: 'OANDA:XAUUSD',
    interval: '15',
    timezone: 'America/New_York',
    theme: 'dark',
    style: '1',
    locale: 'fr',
    backgroundColor: '#080410',
    gridColor: 'rgba(184,41,234,0.10)',
    hide_side_toolbar: false,
    allow_symbol_change: false,
    studies: ['VWAP@tv-basicstudies'],
  });
}

/** Monte le widget une seule fois dans le panneau. */
export function mountTradingView(panel, tape) {
  if (mounted) return;
  mounted = true;
  const container = document.createElement('div');
  container.id = CONTAINER_ID;
  container.style.height = '100%';
  panel.replaceChildren(container);
  const script = document.createElement('script');
  script.src = TV_SCRIPT;
  script.async = true;
  script.onload = () => {
    try {
      createWidget();
      tape.info('TRADINGVIEW', 'Graphique OANDA:XAUUSD M15 chargé (flux TradingView, lecture visuelle uniquement)');
    } catch {
      fallback(panel, tape);
    }
  };
  script.onerror = () => fallback(panel, tape);
  document.head.append(script);
}
