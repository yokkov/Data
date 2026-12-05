"""Février : « Toi vs ton cerveau » x « Ton cerveau amoureux ». Usage : python3 scripts_fevrier_a.py"""
from kit_love import bubble, buddy, cerveau, duo, hearts, outro, reel, scene, title, toi
from scripts import write

REELS = [
    reel(59, "coup-de-foudre",
         "Toi vs ton cerveau : le coup de foudre 💘\n\nTrois secondes suffisent pour que ton cerveau s'emballe. Ton cœur accélère (adrénaline), tu te sens attiré, et le circuit de la récompense s'allume (dopamine).\n\nMais un coup de foudre, c'est une impression, pas une preuve : ton cerveau remplit les blancs avec ce qu'il espère. Profite de l'étincelle… et prends le temps de connaître la vraie personne.\n\nÇa t'est déjà arrivé ? 👇",
         [
             duo(title("TOI VS TON CERVEAU :", "LE COUP DE FOUDRE"),
                 toi("J'ai croisé quelqu'un. Trois secondes.", "Juste 3 secondes 👀"),
                 cerveau("Trop tard. J'ai déjà prévu le mariage.", "Mariage prévu 💍"),
                 bmood="love"),
             duo(title("ALERTE", "GÉNÉRALE"),
                 toi("Pourquoi mon cœur bat aussi vite ?", "Mon cœur ?! 💓"),
                 cerveau("Adrénaline ! Mains moites, et tu vas dire n'importe quoi.", "Adrénaline 🚨"),
                 tmood=-1, bmood="smug"),
             duo(title("PLAN", "INFAILLIBLE"),
                 toi("Bon. Je vais juste dire bonjour.", "Juste bonjour 🙂"),
                 cerveau("Parfait. Je débranche la partie logique.", "Logique : OFF 🔌"),
                 bmood="love"),
             scene(title("CE QUI SE PASSE", "VRAIMENT"),
                   "En vrai, ton cerveau juge un visage en une fraction de seconde. Et l'attirance allume le circuit de la récompense : la dopamine.",
                   [buddy("love"), *hearts(("💘", 220, 780, 120, 0.35), ("✨", 860, 760, 100, 0.5))]),
             scene(title("MAIS C'EST", "UNE IMPRESSION"),
                   "Mais un coup de foudre, c'est une impression, pas une preuve. Ton cerveau remplit les blancs avec ce qu'il espère.",
                   [buddy("smug"), bubble("Fan de chats, c'est sûr 🐱\n(aucune idée en fait)", y=700, color="#FF8FB4", size=46, at=0.45)]),
             outro(title("PROFITE DE L'ÉTINCELLE,", "PRENDS TON TEMPS"),
                   "L'astuce : profite de l'étincelle, mais prends le temps de connaître la vraie personne.",
                   hearts(("💞", 540, 860, 200, 0.2))),
         ]),
]

if __name__ == "__main__":
    write(REELS)
