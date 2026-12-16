# Préfiltre de domaines expirés

Le bot « Chasseur de Domaines Expirés » lance ce script et ne lit que la shortlist, au lieu d'envoyer des milliers de domaines bruts au modèle.

Depuis la racine du dépôt :

```bash
python -m domaines --sans-vus export.bin webexpire.html dropcatch.txt
```

Avec la mémoire des domaines déjà proposés (fichier facultatif `.state/domaines-vus.json`) :

```bash
python -m domaines --taux 0.92 export.bin webexpire.html dropcatch.txt
```

Formats lus, sans navigateur et sans connexion à un compte : lignes DropCatch `domaine | temps restant | type | high bid | nb enchères`, liste texte (un domaine par ligne, comme l'export `.fr`) et page HTML d'enchères (WebExpire). Une URL `http` ou `https` publique peut être ajoutée ; elle est lue en GET, sans identifiant. ExpiredDomains.net exige un compte : ne pas lui passer l'URL. Enregistrer la page ou l'export, puis passer le fichier.

Sortie, sur la sortie standard uniquement :

- exactement `RAS` si aucun nom ne passe ;
- sinon au plus 5 lignes, meilleurs d'abord : `domaine | coût | source/statut` quand la source ou le statut est connu (ex. `dropcatch/Pre-Release`, `webexpire/enchère`).

Le coût est en euros. `inconnu` veut dire qu'aucun prix n'était écrit : rien n'est inventé (ni prix, ni métrique SEO, ni domaine absent du fichier). Un montant en dollars est converti avec `--taux` (défaut `0.92`, soit 1 USD = 0,92 EUR). C'est un taux indicatif arrondi, pas un cours en direct. Le plafond est 50 €. Les frais ne sont ajoutés que s'ils figurent dans la source.

Ordre : plus de mots de niche, puis prix connu le plus bas (`inconnu` après), puis nom le plus court. Les niches (finance, immobilier, énergie, santé, droit, IA, B2B, artisanat) et les mots associés sont dans `lexique.py`.
