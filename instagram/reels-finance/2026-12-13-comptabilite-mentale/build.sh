#!/bin/bash
# Montage du Reel "comptabilité mentale" : fonds Wan + overlay PNG + voix.
set -e
cd "$(dirname "$0")"
W=/tmp/claude-0/s/772114428709/scratchpad/cm-build; rm -rf $W; mkdir -p $W
D=(7.45 11.95 11.4 9.95 13.9)   # le dernier fond couvre aussi l'écran de fin (9.3+4.6)
(cd anim-video && NODE_PATH=$(npm root -g) node render.js $W/f)
VF="fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,tpad=stop_mode=clone:stop_duration=16"
for i in 0 1 2 3 4; do n=$((i+1)); d=${D[$i]}
  if [ $n != 1 ]; then  # aller-retour pour éviter un ralenti trop fort
    ffmpeg -v error -y -i clips/c$n.mp4 -filter_complex "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[p];[p]setpts=PTS*(${d}/8.1),$VF" -t $d -an -c:v libx264 -crf 18 $W/b$n.mp4
  else
    cd_=$(ffprobe -v error -show_entries format=duration -of csv=p=0 clips/c$n.mp4)
    dd=$d; [ $n = 5 ] && dd=6.4
    ffmpeg -v error -y -i clips/c$n.mp4 -vf "setpts=PTS*(${dd}/${cd_}),$VF" -t $d -an -c:v libx264 -crf 18 $W/b$n.mp4
  fi
  echo "file '$W/b$n.mp4'" >> $W/list.txt
done
ffmpeg -v error -y -f concat -safe 0 -i $W/list.txt -c copy $W/bg.mp4
A=(7.45 11.95 11.4 9.95 9.3 4.6)
ins=""; fl=""
for i in 1 2 3 4 5; do ins="$ins -i voix/c$i.mp3"; fl="$fl[$((i-1)):a]aresample=44100,aformat=channel_layouts=mono,adelay=250,apad,atrim=0:${A[$((i-1))]}[a$i];"; done
ins="$ins -i ../../outils/fin-finance/voix-fin.mp3"
fl="$fl[5:a]aresample=44100,aformat=channel_layouts=mono,adelay=150,apad,atrim=0:4.6[a6];[a1][a2][a3][a4][a5][a6]concat=n=6:v=0:a=1[a]"
ffmpeg -v error -y $ins -filter_complex "$fl" -map "[a]" $W/voix.wav
ffmpeg -v error -y -i $W/bg.mp4 -framerate 30 -i $W/f/f%05d.png -i $W/voix.wav \
  -filter_complex "[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v]" -map "[v]" -map 2:a \
  -t 54.65 -c:v libx264 -crf 19 -preset medium -c:a aac -b:a 160k -movflags +faststart reel-comptabilite-mentale.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 reel-comptabilite-mentale.mp4
