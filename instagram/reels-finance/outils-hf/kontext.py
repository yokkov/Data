# Usage: python3 -I kontext.py <image_source> <dossier_sortie> <prompts.json> [numéros...]
# Space black-forest-labs/FLUX.1-Kontext-Dev : 70 s de quota ZeroGPU par image.
# Ne pas passer de token au Client : le proxy injecte celui de l'utilisateur.
import sys, json, shutil, time
from gradio_client import Client, handle_file
src, out, pj = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(pj))
c = Client("black-forest-labs/FLUX.1-Kontext-Dev")
for k in (sys.argv[4:] or list(P)):
    t = time.time()
    try:
        r = c.predict(input_image=handle_file(src), prompt=P[k], seed=0, randomize_seed=True,
                      guidance_scale=2.5, steps=28, api_name="/infer")
    except Exception as e:
        print(k, "ERR", repr(e)[:300], flush=True); break
    v = r[0]; v = v.get("path") if isinstance(v, dict) else v
    shutil.copy(v, f"{out}/raw{k}" + (".webp" if str(v).endswith("webp") else ".png"))
    print(k, "ok", round(time.time() - t), "s", flush=True)
