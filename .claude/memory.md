# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.

## 2026-12-06 : arrêt des publications sur @pourquoitufaisca2026 (cette discussion)
- L'utilisateur : « Ne publie plus sur le compte pourquoitufaisca2026 ». Le Reel halo du 5/12 devait aller sur le compte finance (@le_25_du_mois).
- Tâches désactivées (pas supprimées) : Reel quotidien 9 h 45 (trig_012dWgYCz8h9DKYVtrdNNkwD) et tous les carrousels programmés (7, 9, 14, 18, 21, 27, 28 déc., 2 et 4 janv.).
- Ne rien publier sur @le_25_du_mois sans que l'utilisateur dise quoi et quand.
- Même jour : l'utilisateur veut des **Reels finance** pour @le_25_du_mois (Composio instagram_ruer-sence, ig 29333763639608452). Tâche 9 h 45 réactivée pour ça, publication 20 h 30 après ok. Planning : instagram/reels-finance/planning.md (psychologie de l'argent). Script.json : "compte": "finance".

## Périmètre de cette conversation (9 déc. 2026)
- Cette conversation s'occupe UNIQUEMENT du compte finance @le_25_du_mois (« tu restes sur ton sujet, le 25 du mois, c'est tout »).
- Le compte psycho @pourquoitufaisca2026 est géré par une autre conversation : ne pas y toucher, ne pas en parler.
- Depuis le 8 déc., les publications programmées de @le_25_du_mois sont en pause ; ne republier que sur ok explicite, au cas par cas.

- 9 déc. 2026 : Reel animé « 5 € par jour » publié sur @le_25_du_mois (https://www.instagram.com/reel/DguWZtXtWN2/). Le 31 déc. : Reel animé « 3 gestes avant minuit » (instagram/reels-finance/2026-12-31-avant-minuit-anim, commit a2ce3da) approuvé, programmé le 31/12 à 11 h 45 Paris (trig_013xCN741GxvUWPyoDi4ic5A). Il remplace le carrousel, qui n'est pas publié. L'utilisateur aime le format Reel animé (compteurs, cartes, confettis).
- 09/12 : Reel ",99" publié (https://www.instagram.com/reel/DgvbnRSRIz7/). L'utilisateur a pris Hugging Face Pro (~20 clips/jour) ; token enregistré comme secret réseau pour zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space. Appeler gradio_client localement SANS token (le proxy l'injecte). Bonhomme mèche longue animé : 2026-12-09-cinq-euros-bonhomme/reel-bonhomme-meche-longue.mp4, en attente de validation.
- Préférence utilisateur (09/12) : chaque Reel doit commencer par un hook percutant qui retient l'attention dès la 1re seconde ; proposer plusieurs sujets avec leur hook avant de produire.
- Hugging Face : tokens enregistrés (secrets réseau) pour Wan, Qwen et FLUX Kontext. Économie : images avec FLUX Kontext (70 s) plutôt que Qwen (240 s), Wan en 4 étapes. Ne jamais lire de clé dans le Drive de l'utilisateur : toujours passer par le formulaire sécurisé. Scripts : instagram/reels-finance/outils-hf/.
