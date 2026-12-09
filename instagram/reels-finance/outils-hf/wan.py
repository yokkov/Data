import sys, os, shutil, time
from gradio_client import Client, handle_file
D="/home/user/Data/instagram/reels-finance/2026-12-09-cinq-euros-bonhomme"
OUT=D+"/clips-meche-longue"; os.makedirs(OUT, exist_ok=True)
base="Smooth 3D animation, static camera, slow gentle motion. The small glossy white character has a completely blank smooth face with no eyes, no mouth and no facial features, and a long golden tuft of hair on its head. It "
tail=" Keep the character faceless the whole time. The hair tuft sways gently."
P={1:base+"happily sips from its paper coffee cup and lifts its croissant, swaying a little from side to side."+tail,
2:base+"places the glowing gold coin on top of the coin stack, then steps back slightly; calendar pages flutter gently."+tail,
3:base+"holds its head in amazement in front of the huge mountain of gold euro coins, a few coins slide down and sparkle."+tail,
4:base+"looks at the five coin towers, which rise a little higher one after another, warm light shimmering on the coins."+tail,
5:base+"cuts the long paper receipt with golden scissors, small paper pieces fall to the floor."+tail}
c=Client("zerogpu-aoti/wan2-2-fp8da-aoti-faster")
for i in [int(x) for x in sys.argv[1:]]:
    dst=f"{OUT}/c{i}.mp4"
    if os.path.exists(dst): continue
    t=time.time()
    try:
        r=c.predict(input_image=handle_file(f"{D}/img-meche-longue/{i}.jpg"), prompt=P[i], steps=4, duration_seconds=4, randomize_seed=True, api_name="/generate_video")
    except Exception as e:
        print(i,"ERR",repr(e)[:400],flush=True); break
    v=r[0] if isinstance(r,(list,tuple)) else r
    if isinstance(v,dict): v=v.get("video") or v.get("path")
    shutil.copy(v,dst); print(i,"ok",round(time.time()-t),"s",flush=True)
