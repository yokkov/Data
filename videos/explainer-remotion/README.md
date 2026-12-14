# Vidéo explicative : « Quel écran iPhone poser ? »

Vidéo animée verticale 1080×1920, 60 i/s, environ 77 s. Elle est faite avec **Remotion** (React + TypeScript) sur la voix-off clonée « Voix Stéphane » d'ElevenLabs (modèle `eleven_v3`, une seule prise). Les sous-titres sont synchronisés mot à mot.

## Structure

```
ecrans-video/
├── package.json            scripts preview / render / still
├── remotion.config.ts      réglages d'export (H.264, CRF 18, yuv420p)
├── narration.txt           texte de la voix-off (envoyé à ElevenLabs)
├── narration.srt           sous-titres prêts à importer (TikTok, CapCut, YouTube)
├── public/
│   ├── voix.mp3            voix-off ElevenLabs
│   └── fonts/              polices Inter (de secours si Inter n'est pas installée)
├── scripts/
│   ├── words.json          timing mot à mot de la voix (Whisper)
│   └── make_timing.py      words.json → src/timing.json + narration.srt
└── src/
    ├── index.ts / Root.tsx composition « Explainer »
    ├── Explainer.tsx       enchaînement des scènes, audio, barre de progression
    ├── timing.json         début des scènes, repères d'animation, sous-titres
    ├── theme.ts            couleurs (#0A0A0C, #141418, bleu, violet, vert…)
    ├── anim.ts             helpers (temps de la voix, ressorts, fondus)
    ├── components/         Phone, icônes, cartes, sous-titres, fond animé
    └── scenes/             Hook, Lumiere, Techs, LcdOnOled, Decoupe, Gammes, Questions, Atelier
```

## Commandes

```bash
npm install
npm run preview          # aperçu interactif (Remotion Studio) sur http://localhost:3000
npm run render           # vidéo finale → out/ecrans-iphone-916.mp4
npm run still            # une image de contrôle → out/frame.png
```

## Changer la voix ou le texte

1. Modifier `narration.txt`, puis régénérer `public/voix.mp3` avec ElevenLabs. Utiliser la même voix et les mêmes réglages : stabilité 0,5, similarité 0,8, en une seule prise.
2. Transcrire la nouvelle voix mot à mot, avec faster-whisper par exemple, dans `scripts/words.json` (format `[{"w","s","e"}]`).
3. Ajuster dans `scripts/make_timing.py` les index de mots des scènes et des repères (`scenes`, `cues`), puis lancer `python3 scripts/make_timing.py`.
4. Lancer `npm run render`.

Toutes les animations sont calées sur `timing.json` : si la voix change, l'image suit automatiquement.

## Licence Remotion

Remotion est gratuit pour un particulier ou une entreprise de 3 personnes au plus. Au-delà, une licence entreprise est nécessaire (remotion.pro).
