#!/usr/bin/env python3
"""Fabrique un Reel @le_25_du_mois à partir d'un seul fichier reel.json.

Usage (depuis n'importe où) :
  python3 reel.py nouveau  2026-12-16-budget-noel      crée le dossier + reel.json modèle
  python3 reel.py images   <dossier> [1 3 ...]          images FLUX.2 Klein (HF) -> img/N.jpg
  python3 reel.py clips    <dossier> [1 3 ...] [--strict]  clips Wan 4 s -> clips/cN.mp4
  python3 reel.py voix-code   <dossier> [1 3 ...]       code à coller dans le workbench Composio
  python3 reel.py voix-import <dossier> <url_zip>       télécharge les wav -> voix/cN.mp3
  python3 reel.py verif    <dossier> [images|clips|final]  planches de contrôle (verif/*.jpg)
  python3 reel.py montage  <dossier>                    overlay + fonds + voix -> reel-<slug>.mp4
  python3 reel.py legende  <dossier>                    écrit legende.md
  python3 reel.py publier  <dossier>                    arguments prêts pour Instagram (après push)

Le dossier peut être donné en chemin ou juste par son nom (ex. 2026-12-16-budget-noel).
"""
import json, os, re, shutil, subprocess, sys, tempfile, time, zipfile, urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
REELS = os.path.dirname(ICI)                                   # instagram/reels-finance
REPO = os.path.dirname(os.path.dirname(REELS))                 # racine du dépôt
REF = os.path.join(REELS, "2026-12-09-cinq-euros-bonhomme/img-meche-longue/1.jpg")
VOIX_FIN = os.path.join(REPO, "instagram/outils/fin-finance/voix-fin.mp3")
FIN = 4.6          # durée de l'écran « abonne-toi »
MARGE = 0.55       # silence ajouté après chaque voix
PINGPONG = 7.3     # au-delà, le clip fait un aller-retour au lieu d'un ralenti

K = (" The character must stay exactly like the reference: entirely glossy white including its hands, "
     "round head with a completely smooth blank face with NO mouth, NO eyes, NO nose, NO facial features "
     "at all, and the long golden tuft of hair curling at the tip. Same dark forest green background, same "
     "soft studio light, same 3D render style. No text, no numbers, no letters.")
B = ("Smooth 3D animation, static camera, subtle minimal motion. The small glossy white character has a "
     "completely blank smooth featureless head like an egg, with no eyes, no mouth, no nose and no facial "
     "features at any moment, and a long golden tuft of hair on its head. It ")
B_STRICT = ("Smooth 3D animation, static camera. The small glossy white character is completely motionless "
            "like a statue; its head is a perfectly smooth blank white egg with no eyes, no mouth, no nose, "
            "and a long golden tuft of hair on its head. ")
T = " The character never grows a face and stays standing in the same place. The hair tuft sways gently."

# Styles graphiques : "bonhomme" (défaut, historique) et "b2" (silhouettes noires brillantes, choisi le 18/12).
B2_SUFFIX = (" Keep the same glossy black stick figure look as the reference: smooth polished black figure with a round "
             "head and thin limbs, NO face, NO eyes, NO mouth at all. Dark charcoal background, warm golden spotlight "
             "from above, soft reflections on a glossy floor, cinematic 3D render. Vertical 9:16, the subject in the "
             "lower two thirds, empty dark space at the top for a title. No text, no numbers, no letters.")
STYLES = {
    "bonhomme": {"ref": REF, "img_suffix": K, "clip_base": B, "clip_strict": B_STRICT, "clip_tail": T,
                 "top_rgb": "20,41,29"},
    "b2": {"ref": os.path.join(ICI, "styles/b2-ref.jpg"), "img_suffix": B2_SUFFIX,
           "clip_base": ("Smooth 3D animation, static camera, subtle minimal motion. The glossy black stick figure has a "
                         "completely smooth featureless round head with no eyes, no mouth, no nose and no face at any "
                         "moment. It "),
           "clip_strict": ("Smooth 3D animation, static camera. The glossy black stick figure is completely motionless "
                           "like a statue; its head is a perfectly smooth blank black sphere with no face at all. "),
           "clip_tail": " The figure never grows a face and stays in the same place. Golden light glints softly.",
           "top_rgb": "8,8,8"},
}


def style(cfg):
    return STYLES[cfg.get("style", "bonhomme")]


# ---------- utilitaires ----------
def dossier(arg):
    p = arg if os.path.isdir(arg) else os.path.join(REELS, arg)
    if not os.path.isdir(p):
        sys.exit(f"Dossier introuvable : {arg}")
    return os.path.abspath(p)


def charger(d):
    return json.load(open(os.path.join(d, "reel.json"), encoding="utf-8"))


def sh(cmd, **kw):
    return subprocess.run(cmd, shell=isinstance(cmd, str), check=True, text=True,
                          capture_output=True, **kw).stdout.strip()


def duree(f):
    return float(sh(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))


def numeros(args, n):
    v = [a for a in args if a.isdigit()]
    return [int(a) for a in v] or list(range(1, n + 1))


def durees_scenes(d, cfg):
    D = []
    for i in range(1, len(cfg["scenes"]) + 1):
        f = os.path.join(d, f"voix/c{i}.mp3")
        if not os.path.exists(f):
            sys.exit(f"Voix manquante : voix/c{i}.mp3 (fais voix-code puis voix-import)")
        D.append(round(round((duree(f) + MARGE) * 20) / 20, 2))
    return D


# ---------- nouveau ----------
def cmd_nouveau(args):
    nom = args[0]
    d = os.path.join(REELS, nom)
    os.makedirs(d, exist_ok=False)
    m = re.match(r"(\d{4}-\d{2}-\d{2})-(.+)", nom)
    modele = {
        "titre": "TITRE DU REEL",
        "date": m.group(1) if m else "",
        "slug": m.group(2) if m else nom,
        "scenes": [
            {"image": "The small white character from the reference ... (ce qu'on voit, en anglais)",
             "mouvement": "slowly raises its hand ... (le mouvement du clip, en anglais, phrase sans sujet)",
             "voix": "Texte lu par la voix off, en français.",
             "textes": [{"html": "HOOK EN<br><g>MAJUSCULES</g>", "top": 180, "taille": 130,
                         "anim": "pop", "t": -0.3},
                        {"html": "sous-titre court", "top": 460, "taille": 52, "petit": True,
                         "anim": "show", "t": 3.6}]}
        ] * 5,
        "legende": "Première ligne = hook…\n\nCorps.\n\n✅ L'astuce : …\n\nEt toi ? 👇\n\n📌 Enregistre ce Reel…\n\n#argent #budget #le25dumois"
    }
    json.dump(modele, open(os.path.join(d, "reel.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Créé :", os.path.relpath(d, REPO), "→ remplis reel.json")


# ---------- images ----------
def cmd_images(args):
    from PIL import Image
    d = dossier(args[0]); cfg = charger(d)
    os.makedirs(os.path.join(d, "img"), exist_ok=True)
    st = style(cfg)
    P = {str(i): s["image"] + st["img_suffix"] for i, s in enumerate(cfg["scenes"], 1)}
    pj = os.path.join(d, "prompts-images.json")
    json.dump(P, open(pj, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    nums = [str(n) for n in numeros(args[1:], len(P))]
    with tempfile.TemporaryDirectory() as tmp:   # -I + cwd neutre : rien d'inattendu n'est importé
        r = subprocess.run([sys.executable, "-I", os.path.join(REELS, "outils-hf/klein.py"), st["ref"],
                            os.path.join(d, "img"), pj] + nums, cwd=tmp, text=True)
    for n in nums:
        raw = [f for f in os.listdir(os.path.join(d, "img")) if f.startswith(f"raw{n}.")]
        if raw:
            im = Image.open(os.path.join(d, "img", raw[0])).convert("RGB")
            im.resize((1080, 1920), Image.LANCZOS).save(os.path.join(d, f"img/{n}.jpg"), quality=92)
            print(f"img/{n}.jpg ok")
        else:
            print(f"img/{n} : échec")


# ---------- clips ----------
def cmd_clips(args):
    d = dossier(args[0]); cfg = charger(d)
    strict = "--strict" in args
    fixe = "--fixe" in args   # plan fixe : zoom lent sur l'image, sans animation IA (aucun risque de visage)
    os.makedirs(os.path.join(d, "clips"), exist_ok=True)
    for n in numeros(args[1:], len(cfg["scenes"])):
        out = os.path.join(d, f"clips/c{n}.mp4")
        if os.path.exists(out):                                   # garde l'ancienne version
            os.makedirs(os.path.join(d, "clips/v1"), exist_ok=True)
            shutil.move(out, os.path.join(d, f"clips/v1/c{n}-{int(time.time())}.mp4"))
        if fixe:
            sh(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(d, f"img/{n}.jpg"), "-vf",
                "scale=1080:1920,zoompan=z='min(zoom+0.0006,1.12)':x='iw/2-(iw/zoom/2)':y='ih*0.62-(ih/zoom/2)'"
                ":d=120:s=540x960:fps=30", "-t", "4", "-an", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", out])
            print(f"c{n} fixe ok")
            continue
        st = style(cfg)
        p = (st["clip_strict"] if strict else st["clip_base"]) + cfg["scenes"][n - 1]["mouvement"] + st["clip_tail"]
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run([sys.executable, "-I", os.path.join(REELS, "outils-hf/wan1.py"),
                                os.path.join(d, f"img/{n}.jpg"), out, p], cwd=tmp, text=True,
                               capture_output=True)
        print(f"c{n}", (r.stdout or r.stderr).strip()[-200:])


# ---------- voix ----------
def cmd_voix_code(args):
    d = dossier(args[0]); cfg = charger(d)
    nums = numeros(args[1:], len(cfg["scenes"]))
    slug = cfg["slug"]
    txt = {n: cfg["scenes"][n - 1]["voix"] for n in nums}
    print("# --- À coller dans COMPOSIO_REMOTE_WORKBENCH, un bloc par appel (2 voix max par appel) ---")
    for i in range(0, len(nums), 2):
        lot = nums[i:i + 2]
        print(f"\n# Bloc {i // 2 + 1}")
        print("import base64, os, time")
        print(f"T={json.dumps({n: txt[n] for n in lot}, ensure_ascii=False)}")
        print(f"os.makedirs('/mnt/files/{slug}',exist_ok=True)")
        print("for i,(k,t) in enumerate(T.items()):\n"
              "    if i: time.sleep(21)\n"
              "    r,e=run_composio_tool('GEMINI_GENERATE_CONTENT',{'model':'gemini-3.8-flash-tts','voice_name':'Charon','prompt':t},account='gemini_maru-recast')\n"
              "    a=(r or {}).get('data',{}).get('audio_data')\n"
              f"    print(k, 'ok' if a else ('ERR '+str(e)[:200]))\n"
              f"    a and open(f'/mnt/files/{slug}/c{{k}}.wav','wb').write(base64.b64decode(a))")
    print(f"\n# Bloc final (zip + lien)\nimport zipfile,os\nz=zipfile.ZipFile('/mnt/files/{slug}.zip','w')\n"
          f"[z.write(f'/mnt/files/{slug}/'+f,f) for f in os.listdir('/mnt/files/{slug}')];z.close()\n"
          f"print(upload_local_file('/mnt/files/{slug}.zip'))")


def cmd_voix_import(args):
    d = dossier(args[0]); url = args[1]
    os.makedirs(os.path.join(d, "voix"), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        z = os.path.join(tmp, "v.zip")
        subprocess.run(["curl", "-sSL", "-o", z, url], check=True)
        with zipfile.ZipFile(z) as zf:
            for name in zf.namelist():
                m = re.fullmatch(r"c(\d+)\.wav", os.path.basename(name))
                if not m:
                    continue
                w = os.path.join(tmp, f"c{m.group(1)}.wav")
                open(w, "wb").write(zf.read(name))
                mp3 = os.path.join(d, f"voix/c{m.group(1)}.mp3")
                sh(["ffmpeg", "-v", "error", "-y", "-i", w, "-c:a", "libmp3lame", "-b:a", "160k", mp3])
                print(f"voix/c{m.group(1)}.mp3", round(duree(mp3), 2), "s")


# ---------- vérif ----------
def planche(images, cols, out, w=270, h=480):
    from PIL import Image
    rows = (len(images) + cols - 1) // cols
    g = Image.new("RGB", (cols * w, rows * h))
    for i, f in enumerate(images):
        g.paste(Image.open(f).convert("RGB").resize((w, h)), ((i % cols) * w, (i // cols) * h))
    g.save(out, quality=85)
    print(out)


def cmd_verif(args):
    d = dossier(args[0]); cfg = charger(d)
    quoi = args[1] if len(args) > 1 else "images"
    v = os.path.join(d, "verif"); os.makedirs(v, exist_ok=True)
    n = len(cfg["scenes"])
    if quoi == "images":
        planche([os.path.join(d, f"img/{i}.jpg") for i in range(1, n + 1)], n, os.path.join(v, "images.jpg"))
    elif quoi == "clips":
        with tempfile.TemporaryDirectory() as tmp:
            fr = []
            for i in range(1, n + 1):
                c = os.path.join(d, f"clips/c{i}.mp4"); L = duree(c)
                for j in range(6):
                    f = os.path.join(tmp, f"{i}-{j}.png")
                    sh(["ffmpeg", "-v", "error", "-y", "-ss", str(L * j / 6), "-i", c, "-frames:v", "1", f])
                    fr.append(f)
            planche(fr, 6, os.path.join(v, "clips.jpg"), 180, 312)
    else:
        mp4 = os.path.join(d, f"reel-{cfg['slug']}.mp4"); L = duree(mp4)
        with tempfile.TemporaryDirectory() as tmp:
            fr = []
            for j, t in enumerate([0.4] + [L * k / 8 for k in range(1, 8)]):
                f = os.path.join(tmp, f"{j}.png")
                sh(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", mp4, "-frames:v", "1", f]); fr.append(f)
            planche(fr, 4, os.path.join(v, "final.jpg"))
        print("volume :", sh(f"ffmpeg -i '{mp4}' -af volumedetect -f null - 2>&1 | grep -E 'mean|max' | sed 's/.*] //'"))


# ---------- montage ----------
CSS = open(os.path.join(ICI, "style.css"), encoding="utf-8").read()


def html_overlay(cfg, D):
    def conv(h):
        return h.replace("<g>", '<span class="gold">').replace("</g>", "</span>") \
                .replace("<r>", '<span style="color:#E8736B">').replace("</r>", "</span>")
    sc, js = [], []
    for i, s in enumerate(cfg["scenes"], 1):
        divs, anims = [], []
        for j, t in enumerate(s["textes"]):
            id_ = f"s{i}_{j}"
            cls = "c small" if t.get("petit") else ("c gold" if t.get("or") else "c")
            divs.append(f'<div class="{cls}" id="{id_}" style="top:{t["top"]}px;font-size:{t["taille"]}px;'
                        f'line-height:{t.get("interligne", 1.05)}">{conv(t["html"])}</div>')
            dt = 0.6 if t.get("anim", "show") == "pop" else 0.4
            f = "pop" if t.get("anim") == "pop" else "show"
            anims.append(f"{f}($('{id_}'),(lt-({t.get('t', 0)}))/{dt}" + (",30)" if f == "show" else ")"))
        sc.append(f'<div class="sc" id="s{i}">' + "".join(divs) + "</div>")
        js.append(f"if(k==={i - 1}){{{';'.join(anims)}}}")
    n = len(cfg["scenes"])
    return f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>{CSS.replace("20,41,29", style(cfg)["top_rgb"])}</style></head>
<body><div id="stage"><div id="top"></div><div id="end"></div><div class="brand" id="brand">LE 25 DU MOIS</div>
{''.join(sc)}
<div class="sc" id="s{n + 1}">
<img id="logo" src="../../../outils/fin-finance/profil.jpg" style="position:absolute;left:390px;top:600px;width:300px;height:300px;border-radius:150px;border:8px solid #F0D77A;object-fit:cover">
<div class="c" id="fa" style="top:960px;font-size:84px;line-height:1.1">ABONNE-TOI</div>
<div class="c small" id="fb" style="top:1070px;font-size:50px;line-height:1.3">pour que le 25 du mois<br>ne soit plus la galère</div>
<div class="c gold" id="fc" style="top:1260px;font-size:70px">@le_25_du_mois</div></div></div>
<script>
const D={json.dumps(D + [FIN])};const S=[];let acc=0;for(const d of D){{S.push(acc);acc+=d}}window.TOTAL=acc;const N={n};
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));const eo=x=>1-Math.pow(1-cl(x),3);
const back=x=>{{x=cl(x);const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)}};
const $=id=>document.getElementById(id);
function show(el,p,dy=50){{el.style.opacity=cl(p);el.style.transform=`translateY(${{(1-eo(p))*dy}}px)`}}
function pop(el,p){{el.style.opacity=cl(p*3);el.style.transform=`scale(${{0.3+0.7*back(p)}})`}}
window.render=function(t){{let k=0;for(let i=0;i<S.length;i++)if(t>=S[i])k=i;const lt=t-S[k],d=D[k],fin=k===N;
$('end').style.opacity=fin?cl(lt/0.4):0;$('top').style.opacity=fin?0:1;$('brand').style.opacity=fin?0:1;
for(let i=0;i<=N;i++)$('s'+(i+1)).style.display=i===k?'block':'none';
$('s'+(k+1)).style.opacity=fin?1:cl((d-lt)/0.25);
{chr(10).join(js)}
if(fin){{pop($('logo'),lt/0.6);show($('fa'),(lt-0.3)/0.4);show($('fb'),(lt-0.6)/0.4);show($('fc'),(lt-1.2)/0.4);}}}};
</script></body></html>"""


def cmd_montage(args):
    d = dossier(args[0]); cfg = charger(d)
    D = durees_scenes(d, cfg); n = len(D); total = round(sum(D) + FIN, 2)
    av = os.path.join(d, "anim-video"); os.makedirs(av, exist_ok=True)
    open(os.path.join(av, "index.html"), "w", encoding="utf-8").write(html_overlay(cfg, D))
    shutil.copy(os.path.join(ICI, "render.js"), os.path.join(av, "render.js"))
    print("durées", D, "total", total)
    with tempfile.TemporaryDirectory() as W:
        env = dict(os.environ, NODE_PATH=sh("npm root -g"))
        print(sh(["node", "render.js", os.path.join(W, "f")], cwd=av, env=env))
        VF = "fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,tpad=stop_mode=clone:stop_duration=16"
        lst = []
        for i in range(1, n + 1):
            c = os.path.join(d, f"clips/c{i}.mp4"); cd = duree(c)
            dur = D[i - 1] + (FIN if i == n else 0)               # le dernier fond couvre l'écran de fin
            o = os.path.join(W, f"b{i}.mp4")
            if dur > PINGPONG:
                fc = f"[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[p];[p]setpts=PTS*({dur}/{2 * cd}),{VF}"
                sh(["ffmpeg", "-v", "error", "-y", "-i", c, "-filter_complex", fc, "-t", str(dur), "-an",
                    "-c:v", "libx264", "-crf", "18", o])
            else:
                sh(["ffmpeg", "-v", "error", "-y", "-i", c, "-vf", f"setpts=PTS*({dur}/{cd}),{VF}", "-t", str(dur),
                    "-an", "-c:v", "libx264", "-crf", "18", o])
            lst.append(f"file '{o}'")
        open(os.path.join(W, "list.txt"), "w").write("\n".join(lst))
        sh(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(W, "list.txt"),
            "-c", "copy", os.path.join(W, "bg.mp4")])
        ins, fl = [], ""
        for i in range(1, n + 1):
            ins += ["-i", os.path.join(d, f"voix/c{i}.mp3")]
            fl += f"[{i - 1}:a]aresample=44100,aformat=channel_layouts=mono,adelay=250,apad,atrim=0:{D[i - 1]}[a{i}];"
        ins += ["-i", VOIX_FIN]
        fl += (f"[{n}:a]aresample=44100,aformat=channel_layouts=mono,adelay=150,apad,atrim=0:{FIN}[a{n + 1}];"
               + "".join(f"[a{i}]" for i in range(1, n + 2)) + f"concat=n={n + 1}:v=0:a=1[a]")
        sh(["ffmpeg", "-v", "error", "-y"] + ins + ["-filter_complex", fl, "-map", "[a]", os.path.join(W, "voix.wav")])
        out = os.path.join(d, f"reel-{cfg['slug']}.mp4")
        sh(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(W, "bg.mp4"), "-framerate", "30", "-i",
            os.path.join(W, "f/f%05d.png"), "-i", os.path.join(W, "voix.wav"), "-filter_complex",
            "[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]", "-map", "[v]", "-map", "2:a", "-t", str(total),
            "-c:v", "libx264", "-crf", "19", "-preset", "medium", "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart", out])
    print(os.path.relpath(out, REPO), round(duree(out), 2), "s")
    cmd_verif([d, "final"])


# ---------- légende / publication ----------
def cmd_legende(args):
    d = dossier(args[0]); cfg = charger(d)
    jj = "/".join(reversed(cfg["date"].split("-")[1:])) if cfg.get("date") else ""
    open(os.path.join(d, "legende.md"), "w", encoding="utf-8").write(
        f"# Légende — Reel {jj} « {cfg['titre']} »\n\n{cfg['legende'].strip()}\n")
    print("legende.md écrite")


def cmd_publier(args):
    d = dossier(args[0]); cfg = charger(d)
    rel = os.path.relpath(os.path.join(d, f"reel-{cfg['slug']}.mp4"), REPO)
    sha = sh(["git", "-C", REPO, "rev-parse", "HEAD"])
    if sh(["git", "-C", REPO, "status", "--porcelain", "--", rel]):
        sys.exit("La vidéo n'est pas commitée : commit + push d'abord.")
    remote = sh(["git", "-C", REPO, "remote", "get-url", "origin"])
    m = re.search(r"github\.com[/:]([^/]+/[^/.]+)", remote)
    url = f"https://raw.githubusercontent.com/{m.group(1)}/{sha}/{rel}"
    leg = open(os.path.join(d, "legende.md"), encoding="utf-8").read().split("\n", 2)[2].strip()
    print(json.dumps({"ig_user_id": "29333763639608452", "media_type": "REELS", "video_url": url,
                      "share_to_feed": True, "thumb_offset": 1500, "caption": leg}, ensure_ascii=False))


CMDS = {"nouveau": cmd_nouveau, "images": cmd_images, "clips": cmd_clips, "voix-code": cmd_voix_code,
        "voix-import": cmd_voix_import, "verif": cmd_verif, "montage": cmd_montage,
        "legende": cmd_legende, "publier": cmd_publier}

if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in CMDS:
        sys.exit(__doc__)
    CMDS[sys.argv[1]](sys.argv[2:])
