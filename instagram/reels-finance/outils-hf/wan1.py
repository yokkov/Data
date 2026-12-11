import sys, shutil
from gradio_client import Client, handle_file
img, out, prompt = sys.argv[1:4]
c=Client("zerogpu-aoti/wan2-2-fp8da-aoti-faster")
try:
    r=c.predict(input_image=handle_file(img), prompt=prompt, steps=4, duration_seconds=4, randomize_seed=True, api_name="/generate_video")
    v=r[0] if isinstance(r,(list,tuple)) else r
    v=v.get("video") or v.get("path") if isinstance(v,dict) else v
    shutil.copy(v,out); print("ok")
except Exception as e: print("ERR",repr(e)[:300])
