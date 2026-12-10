"""Scripts des 7 Reels psycho : écrit <slug>/reel.json et <slug>/legende.txt pour chacun.
Usage : python3 scripts.py"""
import json
from pathlib import Path

DIR = Path(__file__).parent
SUB = {"type": "button", "y": 1330, "at": 0.72, "sfx": "pop"}
TAGS = "#psychologie #cerveau #developpementpersonnel #mentalhealth #psycho"


def fig(x, y, s=1.0, **kw):
    return {"type": "fig", "x": x, "y": y, "s": s, "pop": False, **kw}


REELS = [
    {
        "slug": "01-moment-genant",
        "caption": "Ce moment gênant d'il y a 5 ans qui revient pile quand tu veux dormir… 😳\n\nTon cerveau garde en priorité les moments où tu t'es senti ridicule ou rejeté : pour nos ancêtres, être exclu du groupe était dangereux. Le soir, sans bruit ni écran, il ressort ces vieux dossiers.\n\nBonne nouvelle : les autres ont oublié depuis longtemps.\n\nC'est quoi, ton moment gênant qui revient le soir ? 👇",
        "scenes": [
            {"title": ["POURQUOI TON CERVEAU", "TE RESSORT ÇA", ["À 1 H DU MATIN ?", "o"]],
             "voice": "Pourquoi ton cerveau te ressort ce moment gênant… à une heure du matin ?",
             "els": [fig(540, 1120, pose="lie", look=-1), {"type": "clock", "x": 840, "y": 760, "from": "01:47", "red": True, "at": 0.2, "sfx": "pop"}]},
            {"title": [["« TOI AUSSI ! »", "o"], "IL Y A 5 ANS…"],
             "voice": "Tu te souviens : le serveur te dit « bon appétit », et tu réponds « toi aussi ». C'était il y a cinq ans. Et ça te fait encore grimacer.",
             "els": [fig(540, 1200, pose="lie", mood=-1, look=-1),
                     {"type": "cloud", "x": 540, "y": 790, "r": 230, "tail": True, "label": "« Toi aussi ! »", "size": 62, "at": 0.08, "sfx": "pop", "bob": True},
                     {"type": "emoji", "char": "😬", "x": 860, "y": 1030, "size": 120, "at": 0.72, "sfx": "pop"}]},
            {"title": ["TON CERVEAU", ["TE PROTÈGE.", "o"]],
             "voice": "Ton cerveau garde en priorité les moments où tu t'es senti ridicule ou rejeté. Pour nos ancêtres, être exclu du groupe, c'était dangereux.",
             "els": [{"type": "brain", "x": 540, "y": 870, "s": 0.85, "pop": False},
                     {"type": "blob", "x": 540, "y": 880, "color": "r", "angry": True, "at": 0.08, "sfx": "pop"},
                     {"type": "bubble", "text": "DANGER : EXCLUSION !", "color": "r", "x": 540, "y": 600, "at": 0.25, "sfx": "pop"},
                     {"type": "people", "x": 470, "y": 1330, "n": 4, "gap": 150, "at": 0.55},
                     fig(930, 1330, 0.55, mood=-1, at=0.6)]},
            {"title": ["LE SOIR,", "IL RESSORT", ["LES VIEUX DOSSIERS.", "o"]],
             "voice": "Le soir, quand il n'y a plus de bruit ni d'écran, ton cerveau fait le tri… et il ressort les vieux dossiers.",
             "els": [{"type": "files", "x": 540, "y": 1100, "items": ["2019 😳", "Oral de 3e", "« Toi aussi »"], "at0": 0.3, "step": 0.15, "pop": False}],
             "sfx": [{"at": 0.3, "type": "pop"}, {"at": 0.45, "type": "pop"}, {"at": 0.6, "type": "pop"}]},
            {"title": ["LES AUTRES", ["ONT OUBLIÉ.", "o"]],
             "voice": "La bonne nouvelle : les autres ont oublié depuis longtemps. Personne ne repense à ton moment gênant. Sauf toi.",
             "els": [{"type": "emoji", "char": "🤷", "x": 540, "y": 760, "size": 160, "at": 0.08, "sfx": "pop"},
                     {"type": "people", "x": 540, "y": 1300, "n": 5, "gap": 190, "marks": "?", "at": 0.25}]},
            {"title": ["NOTE-LE, ET DIS :", ["« DOSSIER CLASSÉ. »", "o"]],
             "voice": "L'astuce : écris la pensée sur un papier, et dis-toi « dossier classé ». Écrire aide ton cerveau à lâcher prise. Abonne-toi pour comprendre ton cerveau.",
             "els": [{"type": "card", "lines": [["😳 Le « toi aussi »", "#111"]], "x": 540, "y": 720, "at": 0.04, "sfx": "pop"},
                     {"type": "stamp", "x": 640, "y": 800, "s": 0.6, "at": 0.28, "sfx": "ding"},
                     {"type": "sparkles", "x": 540, "y": 720, "at": 0.3},
                     fig(540, 1060, 0.9, pose="sleep", at=0.45),
                     SUB]},
        ],
    },
    {
        "slug": "02-effet-zeigarnik",
        "caption": "L'épisode s'arrête pile au moment où tout bascule… et tu y penses toute la journée. 📺\n\nC'est l'effet Zeigarnik : ton cerveau retient mieux ce qui n'est pas terminé. Une tâche pas finie reste « ouverte », comme un onglet en arrière-plan.\n\nL'astuce : utilise-le ! Commence une tâche 2 minutes, ton cerveau voudra la finir.\n\nQuelle série t'a fait ça ? 👇",
        "scenes": [
            {"title": ["POURQUOI UNE SÉRIE", "COUPÉE EN PLEIN", ["SUSPENSE TE HANTE ?", "o"]],
             "voice": "Pourquoi une série coupée en plein suspense te reste en tête toute la journée ?",
             "els": [{"type": "tv", "x": 540, "y": 920, "text": "À SUIVRE…", "color": "o", "blink": True, "pop": False}]},
            {"title": ["TU Y PENSES", ["PARTOUT.", "o"]],
             "voice": "L'épisode s'arrête pile au moment où tout bascule. Et toi, tu y penses au travail, dans le bus, sous la douche.",
             "els": [fig(540, 1330, 0.95, look=-1),
                     {"type": "cloud", "x": 540, "y": 780, "r": 190, "tail": True, "label": "📺 ?!", "size": 96, "at": 0.08, "sfx": "pop", "bob": True},
                     {"type": "emoji", "char": "🏢", "x": 200, "y": 1050, "size": 110, "at": 0.5, "sfx": "pop"},
                     {"type": "emoji", "char": "🚌", "x": 880, "y": 1050, "size": 110, "at": 0.64, "sfx": "pop"},
                     {"type": "emoji", "char": "🚿", "x": 200, "y": 1260, "size": 110, "at": 0.78, "sfx": "pop"}]},
            {"title": ["L'EFFET", ["ZEIGARNIK.", "o"]],
             "voice": "En psychologie, on appelle ça l'effet Zeigarnik : ton cerveau retient mieux ce qui n'est pas terminé.",
             "els": [{"type": "checklist", "x": 540, "y": 930, "items": ["Épisode 1", "Épisode 2", "Épisode 3…"], "checks": [0.15, 0.3], "glowOpen": True}],
             "sfx": [{"at": 0.15, "type": "pop"}, {"at": 0.3, "type": "pop"}]},
            {"title": ["UN ONGLET", ["RESTÉ OUVERT.", "o"]],
             "voice": "Une tâche pas finie reste ouverte, comme un onglet dans ton cerveau. Il continue d'y penser, en arrière-plan.",
             "els": [{"type": "tabs", "x": 540, "y": 940, "n": 9, "start": 2, "label": "EN ARRIÈRE-PLAN…", "pop": False}],
             "sfx": [{"at": 0.2, "type": "pop"}, {"at": 0.4, "type": "pop"}, {"at": 0.6, "type": "pop"}]},
            {"title": ["LES SÉRIES", ["LE SAVENT 😏", "o"]],
             "voice": "Les séries le savent : c'est pour ça qu'elles finissent toujours sur une question.",
             "els": [{"type": "tv", "x": 540, "y": 920, "text": "Épisode suivant\ndans 5 s…", "size": 56, "pop": False},
                     {"type": "emoji", "char": "❓", "x": 850, "y": 660, "size": 120, "at": 0.4, "sfx": "pop", "bob": True}]},
            {"title": ["COMMENCE…", ["IL VOUDRA FINIR.", "o"]],
             "voice": "L'astuce : utilise-le. Commence une tâche, même deux minutes, et ton cerveau voudra la finir. Abonne-toi pour comprendre ton cerveau.",
             "els": [{"type": "timer", "x": 720, "y": 880, "from": 120, "speed": 3, "at": 0.05, "sfx": "pop"},
                     fig(300, 1180, 0.85, pose="armsup", at=0.35),
                     SUB]},
        ],
    },
    {
        "slug": "03-dire-oui",
        "caption": "Tu dis « oui, pas de souci ! »… alors que tu pensais très fort « non ». 😩\n\nTon cerveau a peur du rejet : dire non, il le vit comme un risque de décevoir et de perdre ta place dans le groupe. Résultat : oui à tout le monde, non à toi-même.\n\nL'astuce : « je regarde et je te redis ». Tu gagnes du temps pour choisir.\n\nTu dis souvent oui sans le vouloir ? 👇",
        "scenes": [
            {"title": ["POURQUOI", "TU DIS « OUI »", ["EN PENSANT « NON » ?", "o"]],
             "voice": "Pourquoi tu dis oui… alors que tu pensais non ?",
             "els": [fig(540, 1330, 1.0),
                     {"type": "bubble", "text": "OUI !", "x": 790, "y": 860, "tail": "left", "size": 60, "at": 0.1, "sfx": "pop"},
                     {"type": "cloud", "x": 300, "y": 760, "r": 130, "tail": True, "label": "NON.", "color": "r", "size": 64, "at": 0.45, "sfx": "pop"}]},
            {"title": ["« OUI, PAS", ["DE SOUCI ! »", "o"]],
             "voice": "Un ami te demande un service. Tu n'as ni le temps, ni l'envie. Et pourtant, tu t'entends dire : « oui, pas de souci ! »",
             "els": [fig(300, 1320, 0.85, pose="point"), fig(780, 1320, 0.85),
                     {"type": "bubble", "text": "Tu m'aides samedi ?", "x": 320, "y": 740, "size": 42, "at": 0.04, "sfx": "pop"},
                     {"type": "emoji", "char": "😩", "x": 900, "y": 700, "size": 100, "at": 0.35, "sfx": "pop"},
                     {"type": "bubble", "text": "Oui, pas de souci !", "color": "o", "x": 720, "y": 850, "size": 42, "at": 0.72, "sfx": "pop"}]},
            {"title": ["PEUR DE", ["DÉCEVOIR.", "o"]],
             "voice": "Ton cerveau a peur du rejet. Dire non, il le vit comme un risque : décevoir, et perdre ta place dans le groupe.",
             "els": [{"type": "brain", "x": 540, "y": 920, "s": 0.85, "pop": False},
                     {"type": "blob", "x": 540, "y": 930, "color": "r", "angry": True, "at": 0.08, "sfx": "pop"},
                     {"type": "bubble", "text": "ILS VONT T'EN VOULOIR !", "color": "r", "x": 540, "y": 650, "at": 0.3, "sfx": "pop"}]},
            {"title": ["OUI À TOUT LE MONDE,", ["NON À TOI.", "o"]],
             "voice": "Résultat : tu dis oui à tout le monde… et non à toi-même. Fatigue, frustration, agenda plein.",
             "els": [{"type": "comments", "x": 540, "y": 920, "pop": False, "zoomBad": 0.6, "items": [
                 {"t": "📅 Sam. : déménagement de Léo", "at": 0.05}, {"t": "📅 Dim. : aider Sarah", "at": 0.15},
                 {"t": "📅 Lun. : heures sup'", "at": 0.25}, {"t": "📅 Mar. : dîner chez Tom", "at": 0.35},
                 {"t": "😮‍💨 Toi : … plus de place", "at": 0.5, "bad": True}]}],
             "sfx": [{"at": 0.05, "type": "pop"}, {"at": 0.15, "type": "pop"}, {"at": 0.25, "type": "pop"}, {"at": 0.35, "type": "pop"}, {"at": 0.5, "type": "pop"}]},
            {"title": ["UN « NON » POLI", ["NE CASSE RIEN.", "o"]],
             "voice": "Pourtant, un non poli abîme rarement une relation. Et les gens respectent souvent ceux qui posent leurs limites.",
             "els": [fig(320, 1320, 0.85, mood=1), fig(760, 1320, 0.85, mood=1),
                     {"type": "bubble", "text": "Pas cette fois, désolé !", "x": 540, "y": 680, "size": 44, "at": 0.08, "sfx": "pop"},
                     {"type": "heart", "x": 540, "y": 960, "s": 1.3, "at": 0.45, "sfx": "pop"}]},
            {"title": ["« JE REGARDE", ["ET JE TE REDIS. »", "o"]],
             "voice": "L'astuce : ne réponds pas tout de suite. Dis « je regarde et je te redis ». Ça te laisse le temps de choisir. Abonne-toi pour comprendre ton cerveau.",
             "els": [fig(540, 1180, 1.0, pose="wave"),
                     {"type": "bubble", "text": "Je regarde et je te redis 😉", "color": "o", "x": 540, "y": 680, "size": 44, "at": 0.12, "sfx": "pop"},
                     SUB]},
        ],
    },
    {
        "slug": "04-telephone",
        "caption": "Tu déverrouilles ton téléphone… sans même savoir pourquoi. 📱\n\nTon cerveau adore les récompenses imprévisibles (un message, un like… ou rien). C'est le même principe que les machines à sous : il vérifie, encore et encore. Et chaque coup d'œil coupe ta concentration.\n\nL'astuce : une heure avec le téléphone dans une autre pièce.\n\nTu le regardes combien de fois par jour, à ton avis ? 👇",
        "scenes": [
            {"title": ["POURQUOI TU", "REGARDES TON", ["TÉLÉPHONE ?", "o"]],
             "voice": "Pourquoi tu regardes ton téléphone toutes les cinq minutes… même sans notification ?",
             "els": [fig(540, 1330, 1.1, pose="phone", check=True), {"type": "emoji", "char": "🔕", "x": 830, "y": 800, "size": 100, "at": 0.45, "sfx": "pop"}]},
            {"title": ["PEUT-ÊTRE…", ["UNE SURPRISE ?", "o"]],
             "voice": "Ton cerveau adore les surprises : un message, un like, une vidéo drôle… ou rien du tout. Tu ne sais jamais.",
             "els": [{"type": "emoji", "cycle": ["💬", "❤️", "😂", "🫥"], "every": 0.9, "x": 540, "y": 860, "size": 220, "pop": False},
                     fig(540, 1330, 0.8, pose="phone")],
             "sfx": [{"at": 0.05, "type": "notif"}, {"at": 0.25, "type": "notif"}, {"at": 0.45, "type": "notif"}]},
            {"title": ["COMME UNE", ["MACHINE À SOUS.", "o"]],
             "voice": "C'est ce qu'on appelle une récompense imprévisible. Le même principe que les machines à sous.",
             "els": [{"type": "slot", "x": 520, "y": 950, "stops": [0.45, 0.6, 0.75], "final": [0, 2, 4], "pop": False}],
             "sfx": [{"at": 0.02, "type": "spin", "len": 3.0}, {"at": 0.45, "type": "pop"}, {"at": 0.6, "type": "pop"}, {"at": 0.75, "type": "pop"}]},
            {"title": ["IL VÉRIFIE…", ["ENCORE.", "o"]],
             "voice": "Ton cerveau libère de la dopamine dans l'attente de la récompense. Alors il vérifie… encore… et encore.",
             "els": [{"type": "brain", "x": 540, "y": 800, "s": 0.7, "glow": True, "pop": False},
                     {"type": "text", "text": "DOPAMINE ✨", "color": "o", "size": 64, "x": 540, "y": 800, "at": 0.12, "sfx": "pop"},
                     fig(540, 1340, 0.8, pose="phone", check=True, badge=True)]},
            {"title": ["TA CONCENTRATION", ["EN MIETTES.", "o"]],
             "voice": "Et chaque coup d'œil coupe ta concentration. Ensuite, il faut du temps pour te replonger dans ce que tu faisais.",
             "els": [{"type": "progress", "x": 540, "y": 900, "label": "📚 Concentration", "resets": [0.3, 0.55, 0.8], "pop": False}],
             "sfx": [{"at": 0.3, "type": "notif"}, {"at": 0.55, "type": "notif"}, {"at": 0.8, "type": "notif"}]},
            {"title": ["UNE AUTRE PIÈCE,", ["UNE HEURE.", "o"]],
             "voice": "L'astuce : mets ton téléphone dans une autre pièce pendant une heure. Loin des yeux, loin du cerveau. Abonne-toi pour comprendre ton cerveau.",
             "els": [{"type": "door", "x": 780, "y": 950, "s": 0.7, "pop": False},
                     {"type": "emoji", "char": "📱", "x": 280, "y": 880, "size": 110, "move": {"at": 0.18, "dur": 0.12, "x": 780, "y": 950}, "out": 0.32},
                     {"type": "timer", "x": 300, "y": 960, "from": 3600, "speed": 25, "s": 0.85, "at": 0.4, "sfx": "pop"},
                     SUB]},
        ],
    },
    {
        "slug": "05-effet-projecteur",
        "caption": "Tu as l'impression que tout le monde a vu ta tache sur ton pull ? 👀\n\nC'est l'effet projecteur : on se voit au centre de la scène, alors que les autres sont dans leur propre film. Dans une expérience célèbre, des étudiants avec un t-shirt gênant pensaient qu'environ la moitié des gens l'avaient remarqué… en réalité, à peu près 1 sur 4.\n\nPersonne ne t'observe autant que toi.\n\nÇa t'est déjà arrivé ? 👇",
        "scenes": [
            {"title": ["TU CROIS QUE", "TOUT LE MONDE", ["TE REGARDE ?", "o"]],
             "voice": "Tu as l'impression que tout le monde te regarde ?",
             "els": [{"type": "spot", "x": 540, "y": 1330, "pop": False}, fig(540, 1330, 1.0, mood=-1),
                     {"type": "people", "x": 160, "y": 1330, "n": 1, "marks": "👀", "at": 0.1},
                     {"type": "people", "x": 920, "y": 1330, "n": 1, "marks": "👀", "at": 0.2}]},
            {"title": ["TOUT LE MONDE", ["L'A VU… ?", "o"]],
             "voice": "Une tache sur ton pull, une phrase ratée, une coiffure bizarre… et tu es sûr que tout le monde l'a remarqué.",
             "els": [{"type": "spot", "x": 540, "y": 1340, "pop": False}, fig(540, 1340, 0.95, pose="headhands", spot=True),
                     {"type": "people", "x": 540, "y": 880, "n": 5, "gap": 190, "marks": "!", "at": 0.3}]},
            {"title": ["L'EFFET", ["PROJECTEUR.", "o"]],
             "voice": "C'est l'effet projecteur : tu te vois au centre de la scène… alors que les autres sont dans leur propre film.",
             "els": [{"type": "spot", "x": 540, "y": 1340, "pop": False}, fig(540, 1340, 0.95, spot=True),
                     {"type": "people", "x": 540, "y": 880, "n": 5, "gap": 190, "phones": True, "at": 0.45, "sfx": "pop"}]},
            {"title": ["ILS PENSAIENT 50 %…", ["EN VRAI : 25 %.", "o"]],
             "voice": "Dans une expérience célèbre, des étudiants portaient un t-shirt gênant. Ils pensaient que la moitié des gens l'avaient remarqué. En réalité ? À peu près un sur quatre.",
             "els": [{"type": "bars", "x": 540, "y": 1180, "pop": False, "items": [
                 {"label": "Imaginé", "value": 0.5, "color": "r", "at": 0.3}, {"label": "Réalité", "value": 0.25, "color": "g", "at": 0.72}]}],
             "sfx": [{"at": 0.3, "type": "pop"}, {"at": 0.72, "type": "ding"}]},
            {"title": ["CHACUN PENSE…", ["À LUI.", "o"]],
             "voice": "Chacun est trop occupé à se demander ce que les autres pensent… de lui.",
             "els": [{"type": "people", "x": 540, "y": 1250, "n": 4, "gap": 230, "think": "Et moi ?", "color": "#C9C9D6", "pop": False}],
             "sfx": [{"at": 0.2, "type": "pop"}, {"at": 0.4, "type": "pop"}]},
            {"title": ["PERSONNE NE T'OBSERVE", ["AUTANT QUE TOI.", "o"]],
             "voice": "Alors la prochaine fois, souviens-toi : personne ne t'observe autant que toi. Abonne-toi pour comprendre ton cerveau.",
             "els": [fig(540, 1180, 1.0, pose="wave"), {"type": "sparkles", "x": 540, "y": 760, "at": 0.2, "sfx": "chime"}, SUB]},
        ],
    },
    {
        "slug": "06-biais-negativite",
        "caption": "10 compliments, 1 critique… et c'est la critique qui tourne en boucle. 💭\n\nC'est le biais de négativité : ton cerveau donne plus de poids au négatif qu'au positif. Pour nos ancêtres, rater un danger pouvait coûter cher. Ce n'est pas toi qui es trop sensible, c'est un vieux réflexe.\n\nL'astuce : chaque soir, note 3 choses positives de ta journée.\n\nC'est quoi, ton positif du jour ? 👇",
        "scenes": [
            {"title": ["10 COMPLIMENTS,", "1 CRITIQUE…", ["TU RETIENS QUOI ?", "o"]],
             "voice": "Dix compliments, une seule critique… et c'est la critique qui tourne en boucle.",
             "els": [{"type": "comments", "x": 540, "y": 960, "pop": False, "zoomBad": 0.62, "items": [
                 {"t": "💚 Trop bien ce post !", "at": 0.04}, {"t": "💚 Merci, ça m'aide", "at": 0.1},
                 {"t": "💚 Génial 🔥", "at": 0.16}, {"t": "💚 J'adore", "at": 0.22},
                 {"t": "🔴 Bof, c'est nul.", "at": 0.45, "bad": True}]}],
             "sfx": [{"at": 0.45, "type": "pop"}]},
            {"title": ["UNE REMARQUE", ["SUFFIT.", "o"]],
             "voice": "Ta journée peut être super : une seule remarque désagréable suffit à tout gâcher.",
             "els": [fig(540, 1330, 1.0, mood=-1, look=-1),
                     {"type": "cloud", "x": 540, "y": 800, "r": 170, "dark": True, "label": "« Bof… »", "color": "r", "size": 60, "at": 0.3, "sfx": "pop", "grow": {"from": 0.7, "to": 1.25, "at": 0.3, "end": 1}}],
             "shake": {"from": 0.5, "to": 1, "amp": 6}},
            {"title": ["LE BIAIS DE", ["NÉGATIVITÉ.", "o"]],
             "voice": "C'est le biais de négativité : ton cerveau donne plus de poids au négatif qu'au positif.",
             "els": [{"type": "scale", "x": 540, "y": 1020, "left": "1 🔴", "leftColor": "r", "right": "10 💚", "rightColor": "g", "tilt": 0.3, "tiltAt": 0.35, "pop": False}],
             "sfx": [{"at": 0.35, "type": "whoosh"}, {"at": 0.45, "type": "pop"}]},
            {"title": ["UN VIEUX", ["RÉFLEXE.", "o"]],
             "voice": "Pour nos ancêtres, rater un danger pouvait coûter la vie. Rater une bonne nouvelle, beaucoup moins. Le cerveau a gardé ce réflexe.",
             "els": [fig(330, 1320, 0.9, pose="shrug"),
                     {"type": "bubble", "text": "DANGER !", "color": "r", "x": 760, "y": 820, "at": 0.08, "sfx": "pop"},
                     {"type": "emoji", "char": "🐍", "x": 760, "y": 1150, "size": 150, "at": 0.12},
                     {"type": "emoji", "char": "🍓", "x": 330, "y": 760, "size": 100, "at": 0.5, "sfx": "pop"}]},
            {"title": ["TU N'ES PAS", ["TROP SENSIBLE.", "o"]],
             "voice": "Ce n'est pas toi qui es trop sensible : c'est ton cerveau qui exagère le négatif.",
             "els": [{"type": "brain", "x": 540, "y": 920, "s": 0.85, "pop": False},
                     {"type": "blob", "x": 540, "y": 930, "color": "r", "angry": True, "at": 0.08, "sfx": "pop"},
                     {"type": "bubble", "text": "ALERTE ROUGE !!!", "color": "r", "x": 540, "y": 650, "at": 0.3, "sfx": "pop"}]},
            {"title": ["3 CHOSES", ["POSITIVES.", "o"]],
             "voice": "L'astuce : chaque soir, note trois choses positives de ta journée. Ça entraîne ton cerveau à les remarquer aussi. Abonne-toi pour comprendre ton cerveau.",
             "els": [{"type": "checklist", "x": 540, "y": 880, "items": ["☕ Un bon café", "😂 Un fou rire", "🌇 Une belle lumière"], "checks": [0.2, 0.32, 0.44]}, SUB],
             "sfx": [{"at": 0.2, "type": "pop"}, {"at": 0.32, "type": "pop"}, {"at": 0.44, "type": "ding"}]},
        ],
    },
    {
        "slug": "07-effet-lundi",
        "caption": "« Je commence lundi. » On l'a tous dit. 📅\n\nC'est l'effet nouveau départ : une date symbolique (lundi, le 1er du mois, le 1er janvier) donne l'impression de tourner la page. Et ça aide vraiment à se lancer !\n\nLe piège : rater un jour… et attendre le lundi suivant.\n\nN'importe quel jour peut être un nouveau départ. Tu commences quoi, aujourd'hui ? 👇",
        "scenes": [
            {"title": ["POURQUOI TU", "COMMENCES TOUJOURS", ["« LUNDI » ?", "o"]],
             "voice": "Pourquoi tu commences toujours tout… lundi ?",
             "els": [{"type": "calendar", "x": 540, "y": 980, "head": "CETTE SEMAINE", "label": "LUNDI", "orange": True, "pop": False}]},
            {"title": ["« JE COMMENCE", ["LUNDI. »", "o"]],
             "voice": "Le sport, le régime, les économies… « je commence lundi ». Ou le premier du mois. Ou le premier janvier.",
             "els": [{"type": "card", "lines": [["🏃 Sport", "#111"]], "x": 270, "y": 650, "size": 42, "at": 0.04, "sfx": "pop"},
                     {"type": "card", "lines": [["🥗 Régime", "#111"]], "x": 800, "y": 650, "size": 42, "at": 0.14, "sfx": "pop"},
                     {"type": "card", "lines": [["💰 Économies", "#111"]], "x": 540, "y": 800, "size": 42, "at": 0.24, "sfx": "pop"},
                     {"type": "calendar", "x": 540, "y": 1130, "s": 0.75, "head": "JE COMMENCE…", "labels": ["LUNDI", "LE 1ER DU MOIS", "LE 1ER JANVIER"], "flip": 1.4, "orange": True, "at": 0.42, "sfx": "pop"}]},
            {"title": ["L'EFFET", ["NOUVEAU DÉPART.", "o"]],
             "voice": "C'est l'effet nouveau départ : une date symbolique donne l'impression de tourner la page. L'ancien toi reste dans le passé.",
             "els": [fig(300, 1320, 0.9, color="#6E6E82", out=0.62),
                     {"type": "emoji", "char": "➡️", "x": 540, "y": 1120, "size": 110, "at": 0.45},
                     fig(780, 1320, 0.9, pose="armsup", at=0.55),
                     {"type": "sparkles", "x": 780, "y": 900, "at": 0.58, "sfx": "chime"}]},
            {"title": ["ET ÇA", ["MARCHE !", "o"]],
             "voice": "Et ça marche : des études montrent qu'on se lance plus souvent juste après ces dates.",
             "els": [{"type": "bars", "x": 540, "y": 1180, "pop": False, "items": [
                 {"label": "Jour normal", "value": 0.3, "color": "#55556A", "at": 0.15, "top": " "},
                 {"label": "Après lundi", "value": 0.65, "color": "o", "at": 0.45, "top": "📈"}]}],
             "sfx": [{"at": 0.15, "type": "pop"}, {"at": 0.45, "type": "ding"}]},
            {"title": ["LE PIÈGE :", ["ATTENDRE LUNDI.", "o"]],
             "voice": "Le piège : si tu rates un jour, tu attends le prochain lundi… et tu perds une semaine entière.",
             "els": [{"type": "calendar", "x": 540, "y": 960, "head": "J'ATTENDS…", "labels": ["MARDI", "MERCREDI", "JEUDI", "VENDREDI", "SAMEDI", "DIMANCHE"], "flip": 0.6, "at": 0.25, "pop": False},
                     {"type": "text", "text": "⏳ 6 jours perdus", "color": "r", "size": 60, "x": 540, "y": 1300, "at": 0.78, "sfx": "pop"}],
             "sfx": [{"at": 0.25, "type": "tick", "to": 0.75}]},
            {"title": ["ET SI C'ÉTAIT", ["AUJOURD'HUI ?", "o"]],
             "voice": "L'astuce : n'importe quel jour peut être un nouveau départ. Même aujourd'hui. Même maintenant. Abonne-toi pour comprendre ton cerveau.",
             "els": [{"type": "calendar", "x": 540, "y": 900, "s": 0.85, "head": "NOUVEAU DÉPART", "label": "AUJOURD'HUI", "orange": True, "at": 0.05, "sfx": "pop"},
                     {"type": "sparkles", "x": 540, "y": 900, "s": 1.6, "at": 0.3, "sfx": "chime"}, SUB]},
        ],
    },
]


HOOKS = json.loads((DIR / "hooks.json").read_text()) if (DIR / "hooks.json").exists() else {}


def apply_hook(scene, slug):
    """Remplace le hook (titre + voix de la 1re scène) par la version de hooks.json."""
    if slug not in HOOKS:
        return scene
    lines, voice = HOOKS[slug]
    return {**scene, "title": [*lines[:-1], [lines[-1], "o"]], "voice": voice}


def write(reels):
    for r in reels:
        d = DIR / r["slug"]
        d.mkdir(exist_ok=True)
        old = d / "reel.json"
        durs = [s.get("dur") for s in json.loads(old.read_text())["scenes"]] if old.exists() else []
        scenes = []
        for i, s in enumerate(r["scenes"]):
            s = apply_hook(dict(s), r["slug"]) if i == 0 else dict(s)
            s["dur"] = durs[i] if i < len(durs) and durs[i] else max(3.0, len(s["voice"]) / 14 + 0.5)
            scenes.append(s)
        data = {"scenes": scenes}
        for k in ("music", "theme"):
            if k in r:
                data[k] = r[k]
        old.write_text(json.dumps(data, ensure_ascii=False, indent=1))
        (d / "legende.txt").write_text(r["caption"] + "\n\n" + TAGS + "\n")
    print(len(reels), "reels écrits")


def main():
    write(REELS)


if __name__ == "__main__":
    main()
