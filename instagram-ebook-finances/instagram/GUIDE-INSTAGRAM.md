# Page Instagram anonyme — « Le 25 du Mois »

Niche : finances personnelles (budget, épargne, dettes, premiers investissements), public francophone en France.
Format « faceless » : aucun visage, aucune voix obligatoire. Uniquement des carrousels, des visuels texte et des Reels en texte animé.

---

## 1. Créer le compte (10 minutes, depuis ton téléphone)

1. Crée une **adresse e-mail dédiée** (ex. Gmail ou Proton) que tu n'utilises nulle part ailleurs. C'est la clé de l'anonymat.
2. Dans Instagram : *Ajouter un compte → Créer un compte* avec cette adresse (pas ton numéro perso si tu veux rester anonyme).
3. Nom d'utilisateur : **@le25dumois** (variantes si pris : `@le.25.du.mois`, `@le25dumois.fr`, `@25dumois`).
4. Nom affiché : **Le 25 du Mois | Budget & Épargne** (le nom affiché est indexé dans la recherche, d'où les mots-clés).
5. Photo de profil : `visuels/profil.png`.
6. Passe en **compte professionnel** (*Paramètres → Type de compte → Créateur*, catégorie « Éducation » ou « Finance »). Tu auras les statistiques et le lien en bio.
7. Active la double authentification.

**Anonymat** : ne relie pas le compte à ton Facebook personnel, désactive « Suggérer le compte à d'autres » dans *Paramètres → Comptes suggérés* sur ton compte perso, et n'importe pas tes contacts.

## 2. Bio (copier-coller)

```
📅 Pour que le 25 du mois ne soit plus la galère
📊 Budget · Épargne · Zéro dette
🌱 1 astuce concrète par jour, sans jargon
👇 Le Plan 90 Jours (ebook)
```

Lien en bio : ta page de vente (Gumroad, Payhip ou Stan Store, voir section 6).

**Highlights (stories à la une)** : « Commence ici », « Budget », « Épargne », « Dettes », « Avis », « Ebook ».

## 3. Identité visuelle

| Élément | Valeur |
|---|---|
| Vert foncé (fond) | `#1F3D2B` |
| Crème (fond clair) | `#F6F1E7` |
| Or (accent) | `#B8901C` / `#F0D77A` sur fond foncé |
| Police | Sans-serif grasse (Inter, Montserrat, Helvetica) |
| Format | 1080 × 1350 px (portrait 4:5) |

Alterne une slide foncée (accroche) et des slides claires (contenu). Le modèle modifiable est dans `src/carrousels.html` : change le texte puis lance `node src/build.js` pour régénérer les PNG. Tu peux aussi refaire le même style dans Canva.

## 4. Stratégie

- **Rythme** : 4 à 5 posts par semaine (3 carrousels + 1 à 2 Reels) et 3 stories par jour (sondages, quiz, « vrai ou faux »).
- **Le rendez-vous signature : « le 25 »**. Chaque 25 du mois, publie un post « Check du 25 » : *combien il te reste sur ton compte ?* (sondage en story) et une astuce pour tenir jusqu'à la paie. Ce rituel mensuel donne du sens au nom et fidélise les abonnés.
- **Les 3 piliers** :
  1. **Éduquer** (60 %) : méthodes, explications, checklists.
  2. **Faire réagir** (25 %) : questions, « vrai ou faux », débats (« Livret A ou rembourser son crédit ? »).
  3. **Vendre** (15 %) : extraits de l'ebook, avis d'acheteurs, coulisses.
- **Ce que l'algorithme récompense** : les enregistrements et les partages. Termine chaque carrousel par « 📌 Enregistre » ou « Envoie à quelqu'un qui… ».
- **Reels faceless** : vidéo d'ambiance libre de droits (Pexels, Pixabay) + texte à l'écran + musique tendance. Durée de 7 à 15 secondes, avec l'accroche dans la première seconde.
- **Engagement** : réponds à tous les commentaires dans l'heure qui suit la publication, et passe 15 minutes par jour à commenter de façon utile chez des comptes de la même niche.
- **Mot-clé en DM** : « Commente PLAN et je t'envoie le sommaire de l'ebook ». C'est très efficace pour la portée, et ça s'automatise avec ManyChat (gratuit au début).

## 5. Calendrier : les 30 premiers posts

Les posts 1 et 2 sont déjà réalisés (`visuels/carrousel-a-*.png`, `visuels/carrousel-b-*.png`).

| # | Format | Accroche (slide 1 / texte à l'écran) | Contenu |
|---|---|---|---|
| 1 | Carrousel | Plus rien sur ton compte le 25 du mois ? | Règle 50/30/20 ✅ fait |
| 2 | Carrousel | 5 appels qui peuvent te rapporter gros | Révision des contrats ✅ fait |
| 3 | Reel | « POV : tu fais enfin tes comptes » | 3 dépenses invisibles : abonnements, café, livraisons |
| 4 | Carrousel | Combien garder de côté « au cas où » ? | Épargne de précaution : 1 000 € → 3 mois → 6 mois |
| 5 | Visuel unique | 5 € par jour = 1 800 € par an | Calcul choc (5 € × ~365 jours) |
| 6 | Carrousel | LEP, Livret A, LDDS : lequel ouvrir ? | Plafonds et pour qui (vérifier le taux en vigueur) |
| 7 | Reel | « La règle des 72 heures avant chaque achat » | Texte animé |
| 8 | Carrousel | Avalanche ou boule de neige ? | 2 méthodes pour rembourser ses dettes |
| 9 | Story + post | Sondage : « Tu sais combien tu dépenses par mois ? » | Engagement |
| 10 | Carrousel | Le système des 4 comptes | Fixes / Quotidien / Sécurité / Projets |
| 11 | Reel | « Les dépenses annuelles qui ruinent ton mois de septembre » | Taxe foncière, assurance, rentrée |
| 12 | Carrousel | Paye-toi en premier | Virement automatique le jour de la paie |
| 13 | Visuel unique | Vrai ou faux : « Il faut gagner beaucoup pour épargner » | Débat en commentaires |
| 14 | Carrousel | 7 abonnements que tu as sûrement oubliés | Checklist |
| 15 | Carrousel | J'ai lu les 90 jours de mon ebook… voici le sommaire | **Vente douce** + « Commente PLAN » |
| 16 | Reel | « 100 €/mois pendant 20 ans, ça donne quoi ? » | Intérêts composés (exemple hypothétique, avec mention du risque) |
| 17 | Carrousel | Crédit renouvelable : pourquoi c'est un piège | TAEG, coût réel |
| 18 | Carrousel | 5 habitudes de courses qui font baisser le ticket | Liste, prix au kilo, marques distributeur |
| 19 | Visuel unique | Citation : « Un budget, c'est dire à ton argent où aller. » | Partageable |
| 20 | Carrousel | Le défi des 52 semaines = 1 378 € | Grille à enregistrer |
| 21 | Reel | « Ce que je fais le dimanche soir en 10 minutes » | Le point budget |
| 22 | Carrousel | Loi Hamon et loi Lemoine expliquées simplement | Changer d'assurance |
| 23 | Carrousel | Patrimoine net : le seul chiffre qui compte | Comment le calculer |
| 24 | Carrousel | Avis / résultat d'un lecteur (avec son accord, anonymisé) | **Preuve sociale** |
| 25 | Reel | « 3 signes qu'une offre d'investissement est une arnaque » | Listes noires de l'AMF |
| 26 | Carrousel | PEA ou assurance-vie : les bases | Éducatif, sans recommandation personnalisée |
| 27 | Carrousel | Augmentation : le script pour la demander | Négociation |
| 28 | Visuel unique | Vends 10 objets ce mois-ci → ton premier 1 000 € | Défi communauté |
| 29 | Carrousel | Le plan 90 jours en 1 image | **Vente** : lien en bio |
| 30 | Reel | « Jour 1 vs jour 90 » | Récap et appel à l'action |

### Légendes types (à adapter)

**Post éducatif**
> La plupart des gens épargnent « ce qui reste » à la fin du mois. Problème : il ne reste jamais rien. 😅
> Inverse l'ordre : le jour de la paie, un virement automatique part vers ton épargne. Tu vis ensuite avec le reste.
> 📌 Enregistre ce post pour le mettre en place à ta prochaine paie.
> 💬 Tu épargnes combien par mois, en % ? Réponds en commentaire.

**Post de vente**
> J'ai réuni toute la méthode dans un guide de 36 pages : *Le Plan 90 Jours*.
> ✅ Budget qui tient vraiment
> ✅ Épargne de précaution
> ✅ Plan de remboursement des dettes
> ✅ Premiers pas vers l'investissement
> ✅ 5 fiches pratiques à remplir
> Une étape par semaine, pendant 13 semaines. 👉 Lien en bio
> Commente « PLAN » et je t'envoie le sommaire en DM.

### Hashtags (3 à 5 par post, en rotation)

`#financespersonnelles` `#budget` `#epargne` `#gestionbudget` `#argent` `#economiser` `#livreta` `#independancefinanciere` `#educationfinanciere` `#budgetfamilial` `#rembourserdettes` `#astucesargent`

## 6. Vendre l'ebook (PDF)

**Fichier** : `ebook/Le-Plan-90-Jours.pdf` (36 pages A5, 9 chapitres, 5 fiches pratiques, bonus « défi des 52 semaines »).
**Visuel produit** : `visuels/couverture-ebook.png`.

**Plateformes simples** (pas besoin de site) :
- **Payhip** : gratuit (commission sur les ventes) et gère la TVA européenne.
- **Gumroad** : très simple, commission un peu plus élevée.
- **Stan Store** : pensé pour le lien en bio Instagram (abonnement mensuel).

**Prix conseillé** : **14,90 €**, avec un lancement à **9,90 € pendant 72 h** pour les premiers abonnés.

**Texte de la page de vente**

> **Le Plan 90 Jours — Reprendre le contrôle de son argent, sans se priver de tout.**
>
> Tu gagnes correctement ta vie, mais l'argent file sans que tu saches où ? Tu as déjà essayé de faire un budget… et abandonné au bout d'une semaine ?
>
> Ce guide te donne **un ordre clair** : quoi faire en premier, et quoi laisser pour plus tard. Une étape par semaine, pendant 13 semaines.
>
> **Dedans :**
> - Comment voir où part ton argent en une soirée
> - Un budget simple qui tient dans le temps (50/30/20 adaptable)
> - La checklist des contrats à renégocier en une matinée
> - Combien garder de côté, et où le placer
> - 2 méthodes pour rembourser tes dettes plus vite
> - Le calendrier d'automatisation pour épargner sans y penser
> - Les bases pour commencer à investir (PEA, assurance-vie) sans tomber dans les arnaques
> - 5 fiches pratiques à imprimer et remplir + le défi des 52 semaines
>
> 📄 PDF de 36 pages, téléchargement immédiat.
> ⚠️ Contenu éducatif : ce n'est pas un conseil en investissement personnalisé.

## 7. Points légaux à ne pas oublier

- **Déclarer les revenus** : le plus simple est de créer une micro-entreprise (autoentrepreneur.urssaf.fr) et de déclarer le chiffre d'affaires.
- **Anonymat et mentions légales** : une boutique en ligne doit afficher l'identité du vendeur (mentions légales et CGV). Payhip et Gumroad affichent leurs propres informations comme intermédiaire, mais renseigne-toi selon la plateforme choisie. Ton nom n'a pas besoin d'apparaître sur Instagram.
- **Pas de conseil en investissement personnalisé** : reste éducatif et général. Ne recommande jamais un produit précis à une personne précise, et ne promets jamais de rendement. Le conseil en investissement est une activité réglementée (statut CIF, AMF).
- **Partenariats et affiliation** (banques, applis) : indique-les clairement comme « publicité » ou « collaboration commerciale » (loi influenceurs de 2023). Plusieurs produits financiers risqués (cryptoactifs notamment) font l'objet de restrictions de promotion : évite-les.
