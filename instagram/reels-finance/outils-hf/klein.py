# Usage: python3 -I klein.py <image_source> <dossier_sortie> <prompts.json> [numéros...]
# Space black-forest-labs/FLUX.2-klein-4B (Gradio 6) : 95 s de quota ZeroGPU par image.
# Ne pas passer de token au Client : le proxy injecte celui de l'utilisateur.
import sys, json, shutil, time
from gradio_client import Client, handle_file
src, out, pj = sys.argv[1], sys.argv[2], sys.argv[3]
P = json.load(open(pj))
c = Client("black-forest-labs/FLUX.2-klein-4B")
for k in (sys.argv[4:] or list(P)):
    t = time.time()
    try:
        r = c.predict(prompt=P[k], input_images=[{"image": handle_file(src), "caption": None}],
                      mode_choice="Distilled (4 steps)", seed=0, randomize_seed=True,
                      width=576, height=1024, num_inference_steps=4, guidance_scale=1.0,
                      prompt_upsampling=False, api_name="/infer")
    except Exception as e:
        print(k, "ERR", repr(e)[:300], flush=True); break
    v = r[0] if isinstance(r, (list, tuple)) else r
    v = v.get("path") if isinstance(v, dict) else v
    shutil.copy(v, f"{out}/raw{k}" + (".webp" if str(v).endswith("webp") else ".png"))
    print(k, "ok", round(time.time() - t), "s", flush=True)
