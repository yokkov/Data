// Console "Live Execution & Signal Tape" : journal horodaté défilant (texte uniquement, pas de HTML injecté).
import { formatClock } from './time.js';

const MAX_LINES = 250;

export function createTape(listEl) {
  const append = (kind, tag, message, at = Date.now()) => {
    const li = document.createElement('li');
    li.className = `log-${kind}`;
    const ts = document.createElement('span');
    ts.className = 'ts';
    ts.textContent = `[${formatClock(at)}] `;
    const tg = document.createElement('span');
    tg.className = 'tag';
    tg.textContent = `${tag} `;
    li.append(ts, tg, document.createTextNode(`— ${message}`));
    listEl.append(li);
    while (listEl.children.length > MAX_LINES) listEl.removeChild(listEl.firstElementChild);
    listEl.scrollTop = listEl.scrollHeight;
  };
  return {
    scan: (msg) => append('scan', 'SCAN', msg),
    alert: (tag, msg) => append('alert', tag, msg),
    setup: (msg) => append('setup', 'SETUP VALIDATED', msg),
    info: (tag, msg) => append('info', tag, msg),
    clear: () => listEl.replaceChildren(),
  };
}
