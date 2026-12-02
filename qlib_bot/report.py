"""Self-contained HTML report (charts embedded as PNG) explaining the results in French."""

from __future__ import annotations

import base64
import html
import io
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

IC_ROLLING_WINDOW = 20
QUANTILE_COLORS = ("#d64545", "#e8894a", "#c9b458", "#6fb36f", "#2f8f5b")


def _png(fig) -> str:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=110, bbox_inches="tight")
    plt.close(fig)
    return base64.b64encode(buf.getvalue()).decode()


def _ic_chart(ic: pd.Series, rank_ic: pd.Series) -> str:
    fig, ax = plt.subplots(figsize=(9, 3))
    ax.bar(ic.index, ic.values, width=1.5, color="#9db8d9", label="IC journalier")
    ax.plot(rank_ic.rolling(IC_ROLLING_WINDOW).mean(), color="#1f4e8c", lw=2,
            label=f"Rank IC (moyenne {IC_ROLLING_WINDOW} j)")
    ax.axhline(0, color="#555", lw=0.8)
    ax.set_title("Information Coefficient")
    ax.legend(loc="upper left", frameon=False)
    return _png(fig)


def _quantile_chart(quantiles: pd.DataFrame) -> str:
    fig, ax = plt.subplots(figsize=(9, 3.5))
    cumulative = (1 + quantiles.fillna(0)).cumprod()
    for col, color in zip(cumulative.columns, QUANTILE_COLORS):
        ax.plot(cumulative.index, cumulative[col], color=color, lw=1.6, label=col)
    ax.set_title("Rendement cumulé par quantile de score (Q5 = meilleurs scores)")
    ax.legend(loc="upper left", frameon=False, ncol=5)
    return _png(fig)


def _equity_chart(report: pd.DataFrame) -> str:
    strat = (1 + report["return"] - report["cost"]).cumprod()
    bench = (1 + report["bench"]).cumprod()
    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(9, 5), sharex=True,
                                   gridspec_kw={"height_ratios": [3, 1]})
    ax1.plot(strat, color="#1f4e8c", lw=2, label="Stratégie (après frais)")
    ax1.plot(bench, color="#888", lw=1.5, label="S&P 500")
    ax1.set_title("Backtest TopK-Dropout")
    ax1.legend(loc="upper left", frameon=False)
    ax2.fill_between(strat.index, strat / strat.cummax() - 1, 0, color="#d64545", alpha=0.5)
    ax2.set_ylabel("Drawdown")
    return _png(fig)


def _pct(x: float) -> str:
    return f"{x * 100:.2f} %"


def _verdict(results: dict) -> str:
    mean_ic = results["rank_ic"]["mean"]
    excess = results["backtest"]["excess"]["annual_return"]
    if mean_ic > 0.03 and excess > 0:
        return "Signal exploitable en backtest. Étape suivante : paper trading pendant plusieurs mois."
    if mean_ic > 0.01:
        return "Signal faible : à améliorer (features, univers, horizon) avant tout trading."
    return "Pas de signal fiable : ne pas trader cette configuration."


def render_report(results, ic, rank_ic, quantiles, report, path) -> Path:
    bt = results["backtest"]
    rows = "".join(
        f"<tr><td>{name}</td><td>{_pct(s['annual_return'])}</td><td>{_pct(s['annual_volatility'])}</td>"
        f"<td>{s['sharpe']:.2f}</td><td>{_pct(s['max_drawdown'])}</td></tr>"
        for name, s in (("Stratégie", bt["strategy"]), ("S&P 500", bt["benchmark"]), ("Excès", bt["excess"]))
    )
    ric = results["rank_ic"]
    page = f"""<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Rapport Qlib</title>
<style>body{{font-family:system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#1b1b1b}}
table{{border-collapse:collapse}}td,th{{border:1px solid #ddd;padding:6px 10px;text-align:right}}
td:first-child{{text-align:left}}img{{max-width:100%}}.v{{background:#eef3fa;padding:12px;border-radius:6px}}</style>
</head><body>
<h1>Rapport : LightGBM sur Alpha158 (S&amp;P 500)</h1>
<p class="v"><b>Verdict :</b> {html.escape(_verdict(results))}</p>
<h2>1. Qualité du signal (IC)</h2>
<p>L'IC mesure, chaque jour, la corrélation entre le score du modèle et le rendement réel des actions.
Le <b>Rank IC</b> utilise les classements, plus robuste aux valeurs extrêmes.
Un Rank IC moyen stable au-dessus de 0,03 est considéré comme intéressant.</p>
<ul><li>Rank IC moyen : <b>{ric['mean']:.4f}</b> (IC : {results['ic']['mean']:.4f})</li>
<li>ICIR (moyenne / écart-type) : <b>{ric['icir']:.2f}</b></li>
<li>Jours avec IC positif : <b>{_pct(ric['positive_ratio'])}</b> sur {ric['n_days']} jours</li></ul>
<img src="data:image/png;base64,{_ic_chart(ic, rank_ic)}" alt="IC">
<h2>2. Rendements par quantile</h2>
<p>Chaque jour, les actions sont réparties en 5 groupes selon leur score. Si le modèle est bon,
les courbes sont bien ordonnées : Q5 en haut, Q1 en bas.</p>
<img src="data:image/png;base64,{_quantile_chart(quantiles)}" alt="Quantiles">
<h2>3. Backtest</h2>
<p>Stratégie : détenir les 50 meilleures actions et en remplacer au plus 5 par jour, avec frais de 0,05 %.</p>
<table><tr><th></th><th>Rendement annuel</th><th>Volatilité</th><th>Sharpe</th><th>Drawdown max</th></tr>{rows}</table>
<p>Rotation quotidienne moyenne : {_pct(bt['avg_daily_turnover'])}</p>
<img src="data:image/png;base64,{_equity_chart(report)}" alt="Backtest">
<h2>Limites</h2>
<ul><li>Univers S&amp;P 500 actuel : biais du survivant (les sociétés sorties de l'indice manquent).</li>
<li>Données Yahoo gratuites, imparfaites. Exécution simulée au cours de clôture.</li>
<li>Un backtest n'est pas une promesse de résultats futurs. Ceci n'est pas un conseil financier.</li></ul>
</body></html>"""
    path = Path(path)
    path.write_text(page, encoding="utf-8")
    return path
