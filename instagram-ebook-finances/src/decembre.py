"""Génère src/decembre.html (nouveaux carrousels de décembre) à partir de données structurées.

Types de slides :
  ("cover", titre_html, sous_titre)           slide foncée d'accroche
  ("num", numero, titre, [paragraphes])       grand numéro doré + titre + texte
  ("text", titre, [paragraphes])              titre + texte
  ("list", titre, [elements], debut=1)       liste numérotée
  ("end", titre_html, [paragraphes], appel)   slide foncée de fin
"""
from html import escape
from pathlib import Path

MARQUE = "Le 25 du Mois"

POSTS = {
    "noel-budget": [
        ("cover", "Noël sans<br>exploser<br><span>ton compte</span>", "Le plan en 4 étapes, à faire cette semaine."),
        ("num", "01", "Fixe un montant total", ["Avant d'acheter quoi que ce soit : combien peux-tu dépenser <b>sans toucher à ton épargne de sécurité</b> ?"]),
        ("num", "02", "Fais la liste", ["Écris chaque personne et un montant à côté. Le total doit rentrer dans ton budget.", "Ajoute le repas, les déplacements et la déco : on les oublie toujours."]),
        ("num", "03", "Paie avec une seule carte", ["Mets ton budget de Noël sur un compte ou une carte à part. Quand c'est vide, c'est fini."]),
        ("end", "Et l'an<br><span>prochain ?</span>", ["Divise ce que tu as dépensé par 12 et mets ce montant de côté chaque mois. Noël 2027 sera déjà payé."], "📌 Enregistre · 📤 Partage à quelqu'un qui stresse pour ses cadeaux"),
    ],
    "cadeaux-malins": [
        ("cover", "7 cadeaux<br>qui font plaisir<br><span>sans se ruiner</span>", "Parce que ce qui compte, c'est l'attention."),
        ("list", "Faits maison", ["Un pot de biscuits ou de confiture", "Un album photo de souvenirs communs", "Une lettre écrite à la main"]),
        ("list", "Des moments", ["Un bon pour un repas cuisiné par toi", "Une journée ou une sortie ensemble", "Un service : babysitting, déménagement, bricolage"], 4),
        ("num", "07", "Le Secret Santa", ["En famille ou entre amis : chacun tire <b>une</b> personne au sort et fixe un plafond. Un seul cadeau à acheter au lieu de dix."]),
        ("end", "Le meilleur<br><span>cadeau ?</span>", ["Celui qui ne te met pas dans le rouge en janvier."], "💬 Ton idée de cadeau pas cher préférée ? En commentaire 👇"),
    ],
    "payer-plusieurs-fois": [
        ("cover", "Payer en<br>3 ou 4 fois :<br><span>le piège</span>", "Surtout pendant les fêtes."),
        ("text", "Pourquoi c'est<br>tentant", ["Le prix paraît divisé par 4. Le cerveau ne retient que la petite mensualité.", "Mais tu dois bien payer la totalité."]),
        ("text", "Le vrai<br>problème", ["Un paiement en 4 fois, ça va. Trois ou quatre en même temps, c'est une <b>deuxième facture</b> chaque mois.", "Et en cas de retard, des frais peuvent s'ajouter."]),
        ("text", "La règle<br>simple", ["Si tu ne peux pas le payer en une fois aujourd'hui, c'est que ce n'est pas dans ton budget.", "Exception possible : un vrai besoin, <b>sans frais</b>, et un seul à la fois."]),
        ("end", "Combien<br><span>en cours ?</span>", ["Compte tes paiements fractionnés en cours. Tu pourrais être surpris(e)."], "📌 Enregistre · 📤 Envoie à quelqu'un qui « paie en 4 fois » tout le temps"),
    ],
    "depenses-annuelles": [
        ("cover", "Les dépenses<br>qui ruinent<br><span>ton mois</span>", "Elles ne sont pas imprévues. Juste oubliées."),
        ("list", "Elles reviennent chaque année", ["Assurance auto ou habitation", "Taxe foncière, impôts", "Rentrée scolaire", "Cadeaux de Noël et anniversaires", "Révision ou contrôle technique"]),
        ("text", "La technique<br>du lissage", ["Additionne toutes ces dépenses sur un an.", "Divise par 12.", "Mets ce montant de côté <b>chaque mois</b>, sur un livret « Projets »."]),
        ("text", "Exemple", ["Assurance 480 € + cadeaux 360 € + rentrée 300 € + contrôle technique 80 €", "= 1 220 € par an", "÷ 12 = <b>environ 102 € par mois</b>"]),
        ("end", "Résultat :<br><span>plus de mauvaise surprise.</span>", ["Quand la facture arrive, l'argent est déjà là."], "📌 Enregistre et fais ton calcul ce week-end"),
    ],
    "aides": [
        ("cover", "Ces aides<br>auxquelles tu as<br><span>peut-être droit</span>", "Beaucoup de gens ne les demandent jamais."),
        ("num", "01", "La prime d'activité", ["Pour les personnes qui travaillent avec des revenus modestes, salariées ou indépendantes. Ça se demande à la CAF ou à la MSA."]),
        ("num", "02", "Les aides au logement", ["Pour une partie de ton loyer, selon tes revenus et ta situation. Simulation sur le site de la CAF."]),
        ("num", "03 · 04", "Santé et énergie", ["La Complémentaire santé solidaire, une mutuelle gratuite ou à petit prix selon tes revenus.", "Le chèque énergie, pour aider à payer tes factures."]),
        ("end", "Comment<br><span>savoir ?</span>", ["Le simulateur officiel <b>mesdroitssociaux.gouv.fr</b> te dit en quelques minutes à quoi tu as droit. Gratuit et anonyme."], "📤 Partage : ça peut vraiment aider quelqu'un"),
    ],
    "point-du-dimanche": [
        ("cover", "Le rituel<br>de 10 minutes<br><span>du dimanche</span>", "Celui qui change tout, sans tableau Excel."),
        ("num", "01", "Ouvre ton appli bancaire", ["Regarde ce qui reste sur ton compte « Quotidien »."]),
        ("num", "02", "Divise par les jours restants", ["150 € et 10 jours avant la paie ? Tu as <b>15 € par jour</b>. Simple et concret."]),
        ("num", "03", "Repère 1 dépense à éviter", ["Une livraison, un achat en ligne… Une seule suffit pour la semaine."]),
        ("end", "Bloque-le<br><span>dans ton agenda.</span>", ["Dimanche, 19 h, 10 minutes. C'est tout."], "💬 Tu le fais déjà ? Dis-moi en commentaire 👇"),
    ],
    "arnaques": [
        ("cover", "5 signes<br>que c'est<br><span>une arnaque</span>", "Les fêtes sont la saison préférée des escrocs."),
        ("num", "01", "Un gain « garanti » élevé", ["Un rendement élevé et sans risque, ça n'existe pas. Plus c'est beau, plus c'est louche."]),
        ("num", "02", "On te presse", ["« Offre limitée », « réponds aujourd'hui »… L'urgence sert à t'empêcher de réfléchir."]),
        ("num", "03", "Un faux conseiller bancaire", ["Ta banque ne te demandera <b>jamais</b> un code reçu par SMS ni de valider une opération au téléphone. Raccroche et rappelle ta banque toi-même."]),
        ("num", "04 · 05", "Contact inconnu et paiement bizarre", ["Un message privé sur les réseaux, puis un paiement en cryptos, en cartes cadeaux ou à l'étranger : <b>stop</b>."]),
        ("end", "Un doute ?<br><span>Vérifie.</span>", ["Les listes noires de l'AMF (amf-france.org) recensent les sites et offres frauduleux."], "📤 Partage à tes proches, surtout aux plus âgés"),
    ],
    "interets-composes": [
        ("cover", "100 € par mois<br>pendant 20 ans,<br><span>ça donne quoi ?</span>", "La force des intérêts composés, expliquée simplement."),
        ("text", "Le principe", ["Tes gains produisent eux-mêmes des gains. Avec le temps, ça s'accélère.", "Le facteur le plus puissant n'est pas le montant : c'est <b>le temps</b>."]),
        ("text", "L'exemple", ["100 € par mois pendant 20 ans = <b>24 000 € versés</b>.", "Avec un rendement moyen hypothétique de 5 % par an : <b>environ 41 000 €</b>."]),
        ("text", "Attention", ["Ce calcul est théorique : aucun rendement n'est garanti, et les marchés montent et baissent. Investir comporte un risque de perte."]),
        ("end", "Avant<br><span>d'investir</span>", ["D'abord une épargne de sécurité, et plus de dettes chères. Ensuite seulement, on investit sur le long terme."], "📌 Enregistre · Contenu éducatif, pas un conseil personnalisé"),
    ],
    "apres-noel": [
        ("cover", "Après Noël :<br><span>4 réflexes</span><br>malins", "Pour bien commencer janvier."),
        ("num", "01", "Échange ou revends", ["Un cadeau en double ou qui ne te va pas ? Échange-le, ou revends-le en ligne. Mieux qu'un placard."]),
        ("num", "02", "Fais tes comptes", ["Combien as-tu vraiment dépensé pour les fêtes ? Note-le : c'est ton budget de base pour l'an prochain."]),
        ("num", "03 · 04", "Attends avant les soldes et reprends ton budget", ["Fais ta liste avant les soldes : seulement ce dont tu avais déjà besoin.", "Et dès la prochaine paie, reprends tes virements automatiques."]),
        ("end", "Janvier,<br><span>c'est long.</span>", ["Le mois le plus dur de l'année se prépare maintenant."], "📌 Enregistre pour le 1er janvier"),
    ],
    "patrimoine-net": [
        ("cover", "Le seul chiffre<br><span>qui compte</span><br>vraiment", "Et ce n'est pas ton salaire."),
        ("text", "Le patrimoine<br>net", ["Ce que tu <b>possèdes</b> (épargne, placements, voiture…)", "<b>moins</b> ce que tu <b>dois</b> (crédits, découvert…)."]),
        ("text", "Exemple", ["Épargne 2 500 € + voiture 6 000 € = 8 500 €", "Crédit auto 4 000 € + crédit conso 1 500 € = 5 500 €", "Patrimoine net = <b>3 000 €</b>"]),
        ("text", "Négatif ?<br>Pas de panique.", ["C'est un point de départ, pas un jugement.", "L'important, c'est qu'il <b>monte</b> d'un mois sur l'autre."]),
        ("end", "Calcule-le<br><span>le 31 décembre.</span>", ["Et refais le calcul dans 3 mois. Tu verras le chemin parcouru."], "📌 Enregistre ce post"),
    ],
    "bilan-2026": [
        ("cover", "Bilan 2026 :<br><span>5 questions</span><br>à se poser", "Avec un café, 15 minutes, sans culpabiliser."),
        ("list", "Regarde en arrière", ["Quel achat m'a rendu vraiment heureux(se) ?", "Quelle dépense je regrette ?", "Ai-je réussi à mettre de côté, même un peu ?"]),
        ("list", "Regarde devant", ["Quelle dépense je veux réduire en 2027 ?", "Quel projet je veux financer : voyage, permis, déménagement ?"], 4),
        ("text", "Écris les<br>réponses", ["Sur papier ou dans tes notes. Ce qui est écrit a beaucoup plus de chances d'arriver."]),
        ("end", "Demain :<br><span>le plan pour 2027.</span>", ["On passe des questions à l'action."], "💬 Ta réponse à la question 1 ? En commentaire 👇"),
    ],
    "objectifs-2027": [
        ("cover", "2027 :<br>reprends le contrôle<br><span>en 90 jours</span>", "Un objectif par mois, pas 50 résolutions."),
        ("num", "Janvier", "Voir clair", ["Où part ton argent ? Un budget simple, des comptes séparés, et le grand ménage dans les abonnements."]),
        ("num", "Février", "Se protéger", ["Commencer l'épargne de sécurité et lancer le plan de remboursement des dettes."]),
        ("num", "Mars", "Construire", ["Tout automatiser, regarder comment augmenter ses revenus, et faire le bilan des 90 jours."]),
        ("end", "Tout le plan,<br><span>semaine par semaine.</span>", ["C'est le guide <b>Le Plan 90 Jours</b> : budget, épargne, dettes, et 5 fiches à remplir."], "👉 Lien en bio"),
    ],
}

SINGLES = {
    "vrai-faux-4-fois": (
        '<div class="tag">VRAI OU FAUX ?</div>'
        '<h2 style="font-size:86px;margin-top:60px">« Payer en 4 fois, c\'est gratuit. »</h2>'
        "<p>Réponds en commentaire 👇<br>La réponse en story demain.</p>",
        False,
    ),
    "noel-message": (
        '<div class="citation">« Le plus beau cadeau,<br>c\'est <span>le temps passé ensemble.</span> »</div>'
        '<p style="margin-top:70px">Joyeux Noël à toute la communauté 🎄<br>On se retrouve demain pour le Check du 25.</p>',
        True,
    ),
}


def slide(post_id, index, total, spec):
    kind = spec[0]
    dark = kind in ("cover", "end")
    head = (
        f'<div class="slide{" fonce" if dark else ""}" id="{post_id}-{index}">'
        f'<div class="marque">{MARQUE}</div><div class="page">{index}/{total}</div>'
    )
    if kind == "cover":
        body = f'<div class="grand" style="font-size:96px">{spec[1]}</div><div class="sous">{escape(spec[2])}</div><div class="swipe">Glisse →</div><div class="cercle"></div>'
    elif kind == "num":
        size = " m" if len(spec[1]) > 5 else ""
        body = f'<div class="n{size}">{escape(spec[1])}</div><h2>{escape(spec[2])}</h2>' + "".join(f"<p>{p}</p>" for p in spec[3]) + '<div class="swipe">→</div>'
    elif kind == "text":
        body = f'<h2 style="margin-top:200px">{spec[1]}</h2>' + "".join(f"<p>{p}</p>" for p in spec[2]) + '<div class="swipe">→</div>'
    elif kind == "list":
        start = spec[3] if len(spec) > 3 else 1
        items = "".join(f"<li><b>{i}</b>{escape(t)}</li>" for i, t in enumerate(spec[2], start))
        body = f'<h2 style="margin-top:160px">{escape(spec[1])}</h2><ul class="liste">{items}</ul><div class="swipe">→</div>'
    elif kind == "end":
        body = f'<div class="grand" style="font-size:96px">{spec[1]}</div>' + "".join(f"<p>{p}</p>" for p in spec[2]) + f'<p class="petit">{escape(spec[3])}</p><div class="cercle"></div>'
    else:
        raise ValueError(f"type de slide inconnu : {kind}")
    return head + body + "</div>"


def build():
    parts = ['<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<link rel="stylesheet" href="style.css">\n</head>\n<body>']
    for post_id, slides in POSTS.items():
        parts.append(f"\n<!-- {post_id} -->")
        parts += [slide(post_id, i, len(slides), s) for i, s in enumerate(slides, 1)]
    for post_id, (body, dark) in SINGLES.items():
        cls = "slide fonce" if dark else "slide"
        circle = '<div class="cercle"></div>' if dark else ""
        parts.append(f'<div class="{cls}" id="{post_id}"><div class="marque">{MARQUE}</div>{body}{circle}</div>')
    parts.append("</body>\n</html>\n")
    Path(__file__).with_name("decembre.html").write_text("\n".join(parts), encoding="utf-8")


if __name__ == "__main__":
    build()
