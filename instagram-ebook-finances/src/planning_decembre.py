"""Assemble un dossier prêt à publier par jour (images + légende) et le planning de décembre."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIS = ROOT / "instagram" / "visuels"
OUT = ROOT / "instagram" / "DECEMBRE"

TAGS = {
    "budget": "#budget #financespersonnelles #epargne #argent #gestionbudget",
    "eco": "#economiser #budget #astucesargent #financespersonnelles #argent",
    "noel": "#noel #budgetnoel #cadeaux #economiser #financespersonnelles",
}

# (date, heure, slug, titre, [images relatives à visuels/], légende)
PLANNING = [
    ("2026-12-08", "18:45", "cinq-appels", "5 appels qui rapportent", [f"carrousel-b-{i}" for i in range(1, 7)],
     "Et si tu gagnais de l'argent… en passant 5 coups de fil ? 📞\n\nBox internet, forfait mobile, assurances, banque : ce sont des dépenses qu'on ne regarde jamais. Et c'est justement là qu'on paie trop cher.\n\n✅ Tu le fais une seule fois\n✅ Tu économises tous les mois\n✅ Sans te priver de rien\n\nLe plus important : l'argent économisé, mets-le de côté tout de suite. Sinon, il disparaît.\n\n📌 Enregistre pour ton samedi matin\n📤 Envoie ce post à quelqu'un qui paie encore trop cher sa box\n\n" + TAGS["eco"]),
    ("2026-12-09", "18:45", "cinq-euros", "5 € par jour = 1 825 €", ["serie-2/05-cinq-euros-par-jour"],
     "5 € par jour, ça paraît rien. Sur un an, c'est 1 825 €. ☕🥐🛵\n\nLe but n'est pas de tout supprimer : c'est de garder ce qui te fait vraiment plaisir et de couper le reste.\n\n💬 C'est quoi, ta petite dépense quotidienne ? Pas de jugement ici 👇\n\n" + TAGS["eco"]),
    ("2026-12-10", "18:45", "dettes", "Rembourser ses dettes", [f"serie-2/08-dettes-{i}" for i in range(1, 7)],
     "Plusieurs crédits en même temps ? Le plus important, c'est d'avoir une méthode. 💪\n\nLa règle de base : tu paies le minimum partout, et tout l'argent en plus va sur UNE seule dette.\n\n🏔️ L'avalanche : la dette au taux le plus élevé d'abord → tu paies le moins d'intérêts\n⛄ La boule de neige : la plus petite dette d'abord → tu restes motivé(e)\n\nLes deux marchent. La meilleure, c'est celle que tu tiens jusqu'au bout.\n\n💬 Team avalanche ou team boule de neige ?\n📌 Enregistre pour ne pas l'oublier\n\nSi tes mensualités deviennent impossibles à payer, tu n'es pas seul(e) : les Points conseil budget sont gratuits.\n\n#rembourserdettes #credit #budget #financespersonnelles #argent"),
    ("2026-12-11", "18:45", "noel-budget", "Noël sans exploser ton compte", [f"decembre/noel-budget-{i}" for i in range(1, 6)],
     "Noël arrive… et ton compte tremble déjà ? 🎄😅\n\nLe plan simple pour faire plaisir sans finir dans le rouge en janvier :\n\n1️⃣ Fixe un montant total AVANT d'acheter\n2️⃣ Fais la liste : chaque personne + un montant (sans oublier le repas et les trajets)\n3️⃣ Paie tout avec une seule carte ou un compte à part\n4️⃣ Pour l'an prochain : divise ce que tu as dépensé par 12 et mets ce montant de côté chaque mois\n\n💬 Ton budget cadeaux cette année, plutôt serré ou large ?\n📌 Enregistre ce post avant de faire tes achats\n\n" + TAGS["noel"]),
    ("2026-12-12", "11:45", "vrai-ou-faux", "Vrai ou faux : il faut gagner beaucoup pour épargner", ["serie-2/13-vrai-ou-faux"],
     "Vrai ou faux ? 🤔\n« Il faut gagner beaucoup pour épargner. »\n\nRéponds en commentaire, la réponse arrive en story demain ! 👇\n\n#argent #epargne #financespersonnelles #budget"),
    ("2026-12-13", "11:45", "abonnements", "7 abonnements oubliés", [f"serie-2/14-abonnements-{i}" for i in range(1, 6)],
     "Combien d'abonnements tu paies sans les utiliser ? Sois honnête 👀\n\nLe test des 30 jours : pas utilisé depuis un mois → résiliation. Tu pourras toujours te réabonner.\n\n💬 Dis-moi combien tu en as trouvé 👇\n📌 Enregistre et fais le tri ce soir\n\n#abonnements #economiser #budget #astucesargent #financespersonnelles"),
    ("2026-12-14", "18:45", "cadeaux-malins", "7 cadeaux qui font plaisir sans se ruiner", [f"decembre/cadeaux-malins-{i}" for i in range(1, 6)],
     "Un beau cadeau n'a pas besoin d'être cher. 🎁\n\nFait maison, un moment partagé, un service rendu… ce sont souvent ceux dont on se souvient le plus.\n\nEt si ta famille ou tes amis sont nombreux, propose un Secret Santa : un seul cadeau par personne, avec un plafond. Tout le monde y gagne.\n\n💬 Ton idée de cadeau pas cher préférée ? Partage-la, ça va aider les autres 👇\n📤 Envoie ce post à ton groupe famille\n\n" + TAGS["noel"]),
    ("2026-12-15", "18:45", "payer-plusieurs-fois", "Payer en 3 ou 4 fois : le piège", [f"decembre/payer-plusieurs-fois-{i}" for i in range(1, 6)],
     "« Seulement 25 € par mois ! » 😇 Le paiement en plusieurs fois rend tout plus facile… surtout pendant les fêtes.\n\nLe problème, ce n'est pas UN paiement fractionné. C'est quand ils s'empilent : ça devient une deuxième facture tous les mois. Et en cas de retard, des frais peuvent s'ajouter.\n\nLa règle simple : si tu ne peux pas le payer en une fois aujourd'hui, ce n'est pas dans ton budget.\n\n💬 Combien de paiements fractionnés as-tu en cours ? Réponds en commentaire\n📌 Enregistre ce post\n\n#credit #budget #financespersonnelles #argent #noel"),
    ("2026-12-16", "18:45", "citation", "Citation budget", ["serie-2/19-citation-budget"],
     "La différence entre « je fais attention » et « j'ai un budget » ? Décider avant, plutôt que constater après. 💡\n\n📤 Partage-le à quelqu'un qui dit toujours « je ne sais pas où passe mon argent ».\n\n#budget #argent #mindset #financespersonnelles"),
    ("2026-12-17", "18:45", "depenses-annuelles", "Les dépenses qui ruinent ton mois", [f"decembre/depenses-annuelles-{i}" for i in range(1, 6)],
     "L'assurance auto qui tombe le même mois que la taxe foncière… 😩 Ces dépenses ne sont pas imprévues : elles sont juste oubliées.\n\nLa technique du lissage :\n➕ Additionne toutes tes dépenses annuelles\n➗ Divise par 12\n💰 Mets ce montant de côté chaque mois\n\nQuand la facture arrive, l'argent est déjà là.\n\n📌 Enregistre et fais ton calcul ce week-end\n\n" + TAGS["budget"]),
    ("2026-12-18", "18:45", "aides", "Les aides auxquelles tu as peut-être droit", [f"decembre/aides-{i}" for i in range(1, 6)],
     "Chaque année, beaucoup de gens passent à côté d'aides auxquelles ils ont droit, simplement parce qu'ils ne les demandent pas. 😮\n\nPrime d'activité, aides au logement, Complémentaire santé solidaire, chèque énergie… Ça dépend de ta situation et de tes revenus.\n\n👉 Le simulateur officiel mesdroitssociaux.gouv.fr te dit en quelques minutes à quoi tu as droit. Gratuit et anonyme.\n\n📤 Partage ce post : il peut vraiment aider quelqu'un autour de toi\n\n#aides #caf #financespersonnelles #budget #argent"),
    ("2026-12-19", "11:45", "defi-vendre", "Défi : vendre 10 objets", ["serie-2/28-defi-vendre-10-objets"],
     "Défi du mois 🏆 Vendre 10 objets qui dorment chez toi.\n\nC'est le moment idéal : avant Noël, tout le monde cherche des cadeaux d'occasion !\n\nVêtements, consoles, livres, jouets, petit électroménager… Tout l'argent va directement sur ton livret Sécurité.\n\n💬 Commente « DÉFI » si tu participes, et poste tes ventes en story en m'identifiant !\n\n#defi #epargne #vendre #desencombrer #budget"),
    ("2026-12-20", "11:45", "point-du-dimanche", "Le rituel de 10 minutes du dimanche", [f"decembre/point-du-dimanche-{i}" for i in range(1, 6)],
     "C'est dimanche : le moment parfait pour tester ce rituel. ☕\n\n10 minutes, une fois par semaine :\n1️⃣ Regarde ce qui reste sur ton compte « Quotidien »\n2️⃣ Divise par le nombre de jours avant la paie\n3️⃣ Repère UNE dépense à éviter cette semaine\n\nC'est tout. Pas besoin de tableau Excel.\n\n💬 Tu le fais aujourd'hui ? Dis-moi combien tu as par jour 👇\n\n" + TAGS["budget"]),
    ("2026-12-21", "18:45", "arnaques", "5 signes que c'est une arnaque", [f"decembre/arnaques-{i}" for i in range(1, 7)],
     "Les fêtes, c'est aussi la saison préférée des escrocs. ⚠️\n\nLes 5 signaux d'alerte :\n🚩 Un gain « garanti » et élevé\n🚩 On te presse de décider vite\n🚩 Un « conseiller bancaire » te demande un code ou de valider une opération\n🚩 Un inconnu te contacte en message privé\n🚩 On te demande de payer en cryptos, en cartes cadeaux ou à l'étranger\n\nTa banque ne te demandera JAMAIS un code reçu par SMS. Au moindre doute : raccroche et rappelle ta banque toi-même.\n\n📤 Partage ce post à tes proches, surtout aux plus âgés\n\n#arnaque #fraude #securite #argent #financespersonnelles"),
    ("2026-12-22", "18:45", "vrai-faux-4-fois", "Vrai ou faux : payer en 4 fois, c'est gratuit", ["decembre/vrai-faux-4-fois"],
     "Vrai ou faux ? 🤔\n« Payer en 4 fois, c'est gratuit. »\n\nRéponds en commentaire, la réponse arrive en story demain ! 👇\n\n#argent #credit #financespersonnelles #budget"),
    ("2026-12-23", "18:45", "interets-composes", "100 € par mois pendant 20 ans", [f"decembre/interets-composes-{i}" for i in range(1, 6)],
     "Le facteur le plus puissant pour faire grandir ton épargne, ce n'est pas le montant. C'est le temps. ⏳\n\nC'est la magie des intérêts composés : tes gains produisent eux-mêmes des gains.\n\n⚠️ L'exemple est théorique : aucun rendement n'est garanti et investir comporte un risque de perte. Et avant d'investir : une épargne de sécurité, et plus de dettes chères.\n\n📌 Enregistre ce post\nContenu éducatif, pas un conseil en investissement personnalisé.\n\n#investir #epargne #financespersonnelles #educationfinanciere #argent"),
    ("2026-12-24", "11:45", "noel-message", "Joyeux Noël", ["decembre/noel-message"],
     "Ce soir, on oublie les comptes. 🎄✨\n\nMerci d'être là, de lire, d'enregistrer et de partager. On se retrouve demain pour le Check du 25 !\n\nJoyeux Noël à toi et à tes proches ❤️\n\n#noel #joyeuxnoel #gratitude"),
    ("2026-12-25", "11:45", "check-du-25", "Check du 25", ["serie-2/check-du-25"],
     "C'est le 25… et c'est Noël ! 🎄 L'heure de vérité quand même.\n\nIl te reste combien sur ton compte ?\n🟢 Plus de 30 % de ton salaire\n🟡 Entre 10 et 30 %\n🔴 Moins de 10 %\n\nRéponds avec une couleur 👇 Aucun jugement : on est là pour progresser ensemble.\n\n#budget #findemois #financespersonnelles #argent"),
    ("2026-12-26", "11:45", "apres-noel", "Après Noël : 4 réflexes malins", [f"decembre/apres-noel-{i}" for i in range(1, 6)],
     "Les fêtes sont passées… place aux bons réflexes ! 🎁➡️💰\n\n1️⃣ Échange ou revends les cadeaux en double\n2️⃣ Fais tes comptes : combien as-tu vraiment dépensé ?\n3️⃣ Prépare ta liste AVANT les soldes\n4️⃣ Reprends tes virements automatiques dès la prochaine paie\n\nJanvier, c'est long : ça se prépare maintenant.\n\n📌 Enregistre pour le 1er janvier\n\n" + TAGS["budget"]),
    ("2026-12-27", "11:45", "patrimoine-net", "Le seul chiffre qui compte", [f"decembre/patrimoine-net-{i}" for i in range(1, 6)],
     "Ton salaire ne dit pas si tu t'enrichis. Ton patrimoine net, si. 📊\n\nCe que tu possèdes − ce que tu dois = ton patrimoine net.\n\nNégatif ? Ce n'est pas grave : c'est un point de départ. L'important, c'est qu'il monte.\n\n👉 Calcule-le le 31 décembre, puis refais le calcul dans 3 mois.\n\n📌 Enregistre ce post\n\n" + TAGS["budget"]),
    ("2026-12-28", "18:45", "defi-52-semaines", "Le défi des 52 semaines", [f"serie-2/20-defi-52-semaines-{i}" for i in range(1, 5)],
     "Le défi parfait pour commencer 2027 : 1 378 € mis de côté en un an. 🎯\n\n1 € la première semaine, 2 € la deuxième… jusqu'à 52 €.\n\nFais une capture de la grille (slide 3) et coche chaque semaine. Astuce : la version inversée (de 52 € à 1 €) est plus facile en fin d'année.\n\n💬 Qui commence le 1er janvier ? Commente « JE COMMENCE » 👇\n\n#defi52semaines #epargne #challenge #budget #economiser"),
    ("2026-12-29", "18:45", "bilan-2026", "Bilan 2026 : 5 questions", [f"decembre/bilan-2026-{i}" for i in range(1, 6)],
     "Avant de passer à 2027, prends 15 minutes pour faire ton bilan. ☕\n\nPas pour culpabiliser : pour comprendre ce qui a marché et ce que tu veux changer.\n\nÉcris tes réponses : ce qui est écrit a beaucoup plus de chances d'arriver.\n\n💬 Ta réponse à la question 1 : quel achat t'a rendu vraiment heureux(se) cette année ?\n\n" + TAGS["budget"]),
    ("2026-12-30", "18:45", "objectifs-2027", "2027 : reprends le contrôle en 90 jours", [f"decembre/objectifs-2027-{i}" for i in range(1, 6)],
     "Cette année, pas de liste de 50 résolutions. Juste un objectif par mois. 🎯\n\n📅 Janvier : voir clair\n📅 Février : se protéger\n📅 Mars : construire\n\nJ'ai réuni tout le plan, semaine par semaine, dans un guide : Le Plan 90 Jours. Budget, épargne, dettes, premiers pas pour investir, et 5 fiches pratiques à remplir.\n\n👉 Lien en bio\n\n💬 Ton objectif n°1 pour 2027 ? Dis-le en commentaire, ça aide à s'y tenir !\n\n" + TAGS["budget"]),
]

JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]


def assemble():
    import datetime as dt
    if OUT.exists():
        shutil.rmtree(OUT)
    lines = ["# Planning Instagram : 8 au 30 décembre 2026", "",
             "Un dossier par jour dans `DECEMBRE/` : `image-N.jpg` (pour la publication), `image-N.png`, `legende.txt`.", "",
             "| Date | Heure (Paris) | Post | Format |", "|---|---|---|---|"]
    for date, heure, slug, titre, images, legende in PLANNING:
        folder = OUT / f"{date}-{slug}"
        folder.mkdir(parents=True)
        for n, img in enumerate(images, 1):
            src = VIS / img
            jpg = src.parent / "jpg" / (src.name + ".jpg")
            shutil.copy(src.with_suffix(".png"), folder / f"image-{n}.png")
            shutil.copy(jpg, folder / f"image-{n}.jpg")
        assert len(legende) <= 2200 and legende.count("#") <= 30, slug
        (folder / "legende.txt").write_text(legende + "\n", encoding="utf-8")
        d = dt.date.fromisoformat(date)
        fmt = "Visuel unique" if len(images) == 1 else f"Carrousel {len(images)} slides"
        lines.append(f"| {JOURS[d.weekday()]} {d.day} | {heure} | {titre} | {fmt} |")
    (ROOT / "instagram" / "PLANNING-DECEMBRE.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(len(PLANNING), "posts assemblés")


if __name__ == "__main__":
    assemble()
