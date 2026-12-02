/*
 * "Stratégie candidate" card: fetches Coinbase PAXG-USD H1 through TinyFish, replays the candidate
 * strategy (js/candidate.js) and keeps a forward paper record from the activation date.
 * Paper only: nothing here touches the main paper account or places real orders.
 */
(function (root) {
  'use strict';

  const K = root.XauCandidate;
  const L = root.XauLive;
  const REFRESH_MS = 15 * 60 * 1000;
  const $ = (id) => document.getElementById(id);
  const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '--');
  const sR = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + ' R';

  function start(ctx) {
    // ctx: { log(tag, msg), spot() → number|null, eventTimes: number[], store: XauStore }
    let chunks = [null, null, null];
    let result = null;
    let record = null;
    let saver = null;
    const announced = new Set();

    function basis() {
      const spot = ctx.spot();
      return result && result.ready && Number.isFinite(spot) ? spot - result.last.c : 0;
    }

    function render() {
      const r = result;
      const x = (p) => f2(p + basis());
      $('cd-ref').textContent = K.REFERENCE.trades + ' trades · ' + sR(K.REFERENCE.expectancyR) + '/trade · PF ' + K.REFERENCE.profitFactor;
      if (!r) { $('cd-status').textContent = 'Connexion à Coinbase (via TinyFish)…'; return; }
      if (!r.ready) { $('cd-status').textContent = r.reason; $('cd-status').className = 'muted'; return; }
      const p = r.position;
      if (p) {
        $('cd-status').textContent = 'POSITION ' + p.direction + ' (' + p.tag + ') @ ' + x(p.entry) + ' · stop ' + x(p.stop) + (p.tp1Hit ? ' · 50 % encaissés, stop suiveur' : ' · TP1 ' + x(p.tp1));
        $('cd-status').className = 'mono ' + (p.direction === 'LONG' ? 'pos' : 'neg');
      } else if (r.pending) {
        $('cd-status').textContent = K.describeEvent({ type: 'SIGNAL', signal: r.pending }, basis()).replace('🧪 ', '');
        $('cd-status').className = 'mono pos';
      } else {
        $('cd-status').textContent = 'Aucune position · attente d’une prise de liquidité dans le sens de la tendance H4.';
        $('cd-status').className = 'muted';
      }
      const fw = record ? record.trades : [];
      const total = fw.reduce((a, t) => a + t.r, 0);
      $('cd-forward').textContent = record
        ? fw.length + ' trade(s) depuis le ' + new Date(record.activatedAt).toISOString().slice(0, 10) + (fw.length ? ' · ' + sR(total) + ' au total' : '')
        : '--';
    }

    function announce(events) {
      events.forEach((ev) => {
        const key = ev.type + ':' + result.last.t;
        if (announced.has(key)) return;
        announced.add(key);
        ctx.log('CANDIDATE', K.describeEvent(ev, basis()).replace('🧪 ', ''));
      });
    }

    function update() {
      if (chunks.some((c) => !c)) return;
      result = K.analyze(K.mergeCandles(chunks, Date.now()), ctx.eventTimes, Date.now());
      if (result.ready) {
        announce(result.events);
        if (record) {
          const merged = K.mergeForward(record, result.trades);
          if (merged !== record && saver) saver.save(merged);
          record = merged;
        }
      }
      render();
    }

    async function connect() {
      const claude = root.claude;
      const mcp = claude && typeof claude.use === 'function' ? await claude.use('mcp') : null;
      if (!mcp) { result = { ready: false, reason: 'Connecteur TinyFish indisponible dans cette vue.' }; render(); return; }
      K.coinbaseUrls(Date.now()).forEach((url, idx) => {
        mcp.watchTool('TinyFish', 'fetch_content', { urls: [url], format: 'markdown', ttl: 0 }, (ev) => {
          if (ev.type === 'error') {
            result = { ready: false, reason: 'Coinbase : ' + L.errorText(ev.error, 'TinyFish') };
            return render();
          }
          const list = K.parseCoinbase(L.payloadOf(ev.result));
          if (!list) return;
          chunks = chunks.map((c, j) => (j === idx ? list : c));
          update();
        }, Object.assign({ cache: { staleTime: REFRESH_MS / 2, gcTime: 2 * 60 * 60 * 1000 } }, idx === 0 ? { refetchInterval: REFRESH_MS } : {}));
      });
    }

    ctx.store.open(() => ctx.log('ALERT', 'Sauvegarde du suivi candidate impossible.'), 'candidate').then(async (opened) => {
      saver = opened;
      const saved = await opened.load();
      record = saved && Number.isFinite(saved.activatedAt) && Array.isArray(saved.trades) ? saved : { activatedAt: Date.now(), trades: [] };
      if (!saved) opened.save(record);
      update();
      render();
    });
    render();
    connect();
    setInterval(render, 60 * 1000);
  }

  root.XauCandidateUI = { start };
})(window);
