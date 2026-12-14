"""Construit src/timing.json et narration.srt à partir de scripts/words.json (sortie Whisper)."""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 60
TAIL = 2.6  # secondes après le dernier mot
words = json.loads((ROOT / 'scripts/words.json').read_text())

# Corrections orthographiques (Whisper -> texte du script), par index de mot
FIX = {3: 'poser', 9: 'attend !', 17: 'pas juste', 33: 'noirs', 34: 'grisés,', 46: 'Noirs', 47: 'profonds,',
       115: 'puis', 121: 'ReLife :', 129: 'BOLT,', 133: 'SPARK,', 135: 'LTPS', 137: 'PRIME :', 138: '« Pièce',
       139: 'réutilisée »', 143: '« Pièce', 144: 'inconnue ».', 151: 'récent ?', 152: 'ReLife.', 156: "'image ?",
       157: 'BOLT.', 158: '« Pièce', 159: 'inconnue »', 160: 'le gêne ?', 161: 'PRIME.', 162: 'Sinon :',
       163: 'SPARK.', 179: 'True Tone,', 192: 'rassuré !', 120: 'gammes :', 165: 'atelier :'}

toks = []
for i, w in enumerate(words):
    t = FIX.get(i, w['w'])
    if t in ('?', '!') and toks:
        toks[-1]['w'] += ' ' + t; toks[-1]['e'] = w['e']; continue
    if t[:1] in ("'", '-') and toks:
        toks[-1]['w'] += t; toks[-1]['e'] = w['e']; continue
    toks.append({'w': t, 's': w['s'], 'e': w['e'], 'i': i})

NB = '\u00a0'
for t in toks:
    t['w'] = t['w'].replace('« ', '«' + NB).replace(' »', NB + '»').replace(' ?', NB + '?').replace(' !', NB + '!')

# Découpage en sous-titres : fin de phrase, ou virgule après 5 mots
chunks, cur = [], []
for t in toks:
    cur.append(t)
    end = re.search(r'[.?!:]»?$|»\.$', t['w'])
    if end or (len(cur) >= 5 and t['w'].endswith(',')) or len(cur) >= 8:
        chunks.append(cur); cur = []
if cur: chunks.append(cur)
subs = []
for k, c in enumerate(chunks):
    nxt = chunks[k + 1][0]['s'] if k + 1 < len(chunks) else c[-1]['e'] + 1.2
    subs.append({'s': c[0]['s'], 'e': min(nxt, c[-1]['e'] + 0.9), 'words': [{'w': t['w'], 's': t['s']} for t in c]})

T = lambda i: words[i]['s']
scenes = {'hook': 0, 'lumiere': 20, 'techs': 51, 'lcdOled': 75, 'decoupe': 101, 'gammes': 119, 'questions': 145, 'atelier': 164}
cues = {
    'icons': 10, 'keyIdea': 17, 'lcd': 24, 'oled': 41, 'oledNote': 48,
    'techLcd': 53, 'techHard': 60, 'techSoft': 64,
    'c1': 86, 'c2': 88, 'c3': 93,
    'cutout': 104, 'light': 110, 'dark': 116,
    'relife': 121, 'bolt': 129, 'spark': 133, 'prime': 137, 'primeMsg': 138,
    'q1': 150, 'r1': 152, 'q2': 153, 'r2': 157, 'q3': 158, 'r3': 161, 'q4': 162, 'r4': 163,
    'i1': 166, 'i2': 170, 'i3': 173, 'i4': 181, 'white': 183, 'gray': 184, 'black': 186, 'outro': 187,
}
duration = words[-1]['e'] + TAIL
timing = {
    'fps': FPS, 'duration': round(duration, 2), 'voiceDelay': 0.4,
    'scenes': [{'id': k, 'start': max(0, round(T(i) - 0.35, 2)) if i else 0} for k, i in scenes.items()],
    'cues': {k: T(i) for k, i in cues.items()},
    'subs': subs,
}
(ROOT / 'src/timing.json').write_text(json.dumps(timing, ensure_ascii=False, indent=1))

def ts(x):
    x += timing['voiceDelay']; h, r = divmod(x, 3600); m, s = divmod(r, 60)
    return f'{int(h):02}:{int(m):02}:{int(s):02},{int(round((s % 1) * 1000)):03}'
srt = [f"{k + 1}\n{ts(s['s'])} --> {ts(s['e'])}\n{' '.join(w['w'] for w in s['words'])}\n" for k, s in enumerate(subs)]
(ROOT / 'narration.srt').write_text('\n'.join(srt))
print(len(subs), 'sous-titres, durée', round(duration, 2), 's')
