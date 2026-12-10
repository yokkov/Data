#!/usr/bin/env bash
# Montage pub UGC « In-cell vs Soft OLED » — 1080x1920, sans musique, voix off (vo/).
# Usage : VOIX=google|gemini bash build.sh   (google par défaut)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p txt out
F=/usr/share/fonts/opentype/inter
BLACK=$F/Inter-Black.otf
XB=$F/Inter-ExtraBold.otf
BG=0x0B1A3A          # bleu nuit (charte de l'affiche)
YEL=0xFFD84D
TOP=215              # hauteur du bandeau haut (la vidéo 1080x1490 est posée à y=215)
VDUR=36.8            # durée de la vidéo source
END=4.5              # durée de l'écran de fin

# Textes (fichiers pour éviter les problèmes d'échappement)
printf '%s' "IN-CELL vs SOFT OLED"            > txt/t1.txt
printf '%s' "TEST 1 : LES COULEURS"           > txt/t2.txt
printf '%s' "TEST 2 : LA LUMINOSITÉ"          > txt/t3.txt
printf '%s' "Même iPhone, seul l'écran change" > txt/b1.txt
printf '%s' "Regarde bien la différence..."   > txt/b2.txt
printf '%s' "In-cell : couleurs ternes, délavées" > txt/b3.txt
printf '%s' "Soft OLED : couleurs vives et fidèles" > txt/b4.txt
printf '%s' "Mesure au luxmètre"              > txt/b5.txt
printf '%s' "Soft OLED ≈ 1000 lux | In-cell ≈ 830 lux" > txt/b6.txt
printf '%s' "+20 % de luminosité en Soft OLED" > txt/b7.txt
printf '%s' "Couleurs plus vives,"            > txt/s1.txt
printf '%s' "dégradés plus naturels"          > txt/s2.txt
printf '%s' "SOFT OLED"                       > txt/l1.txt
printf '%s' "IN-CELL"                         > txt/l2.txt
printf '%s' "Passe au SOFT OLED"              > txt/e1.txt
printf '%s' "Envoie-nous un MP"               > txt/e2.txt

# fondu d'apparition (0,25 s) pour un texte affiché entre $1 et $2
fade() { echo "alpha='if(lt(t,$1+0.25),(t-$1)/0.25,1)':enable='between(t,$1,$2)'"; }

dt() { # dt fichier police taille couleur x y debut fin [extra]
  echo "drawtext=fontfile=$2:textfile=txt/$1:fontsize=$3:fontcolor=$4:x=$5:y=$6:$(fade $7 $8)${9:+:$9}"
}

SHADOW="shadowcolor=black@0.6:shadowx=3:shadowy=3"
BOXB="box=1:boxcolor=black@0.55:boxborderw=22"

FC="
[0:v]setpts=PTS-STARTPTS,fps=30,format=yuv420p[src];
[src]split[a][b];
[b]crop=760:120:160:1225,boxblur=20:2[blur];
[a][blur]overlay=160:1225:enable='between(t,7.6,23.5)'[v0];
color=c=$BG:s=1080x1920:r=30:d=$VDUR[bg];
[bg][v0]overlay=0:$TOP:shortest=1,
drawbox=x=150:y=$((TOP+238)):w=300:h=84:color=0x16A34A:t=fill,
drawbox=x=655:y=$((TOP+238)):w=230:h=84:color=0xDC2626:t=fill,
drawtext=fontfile=$BLACK:textfile=txt/l1.txt:fontsize=50:fontcolor=white:x=150+(300-tw)/2:y=$((TOP+254)),
drawtext=fontfile=$BLACK:textfile=txt/l2.txt:fontsize=50:fontcolor=white:x=655+(230-tw)/2:y=$((TOP+254)),
$(dt t1.txt $BLACK 84 white '(w-tw)/2' 66 0 8),
$(dt t2.txt $BLACK 78 $YEL '(w-tw)/2' 70 8 26),
$(dt t3.txt $BLACK 78 $YEL '(w-tw)/2' 70 26 $VDUR),
$(dt b1.txt $XB 54 white '(w-tw)/2' 1782 0 3.5),
$(dt b2.txt $XB 54 white '(w-tw)/2' 1782 3.5 8),
$(dt b3.txt $XB 52 white '(w-tw)/2' 1782 8 16),
$(dt b4.txt $XB 52 $YEL '(w-tw)/2' 1782 16 26),
$(dt b5.txt $XB 54 white '(w-tw)/2' 1782 26 29.5),
$(dt b6.txt $XB 50 white '(w-tw)/2' 1782 29.5 33.5),
$(dt b7.txt $BLACK 58 $YEL '(w-tw)/2' 1778 33.5 $VDUR expansion=none),
$(dt s1.txt $XB 50 white '(w-tw)/2' 1440 8 23.5 "$SHADOW"),
$(dt s2.txt $XB 50 white '(w-tw)/2' 1500 8 23.5 "$SHADOW"),
setsar=1[main];

[1:v]scale=1080:1080,setsar=1,loop=loop=-1:size=1:start=0,fps=30,trim=duration=$END,setpts=PTS-STARTPTS[aff];
color=c=$BG:s=1080x1920:r=30:d=$END[bg2];
[bg2][aff]overlay=0:420,
$(dt e1.txt $BLACK 90 white '(w-tw)/2' 200 0 $END),
$(dt e2.txt $BLACK 80 $YEL '(w-tw)/2' 1600 0.4 $END),
fade=t=in:st=0:d=0.3,setsar=1[endc];

[main][endc]concat=n=2:v=1:a=0,format=yuv420p[v]
"

# Voix off : une réplique par séquence, posée à l'instant indiqué (secondes)
VO_START=(0.1 8.4 16.3 26.2 37.5)
VOIX=${VOIX:-google}
if [ "$VOIX" = google ]; then
  VO_FILES=(vo/gvo_1.mp3 vo/gvo_2.mp3 vo/gvo_3.mp3 vo/gvo_4.mp3 vo/gvo_5.mp3)
  VO_TEMPO=1.2   # la voix Google Traduction est lente
else
  VO_FILES=(vo/vo_1.wav vo/vo_2.wav vo/vo_3.wav vo/vo_4.wav vo/vo_5.wav)
  VO_TEMPO=1.0
fi
AFC=""; AMIX=""
for i in 0 1 2 3 4; do
  ms=$(echo "${VO_START[$i]} * 1000 / 1" | bc)
  AFC+="[$((i+2)):a]aresample=48000,aformat=channel_layouts=stereo,atempo=${VO_TEMPO},adelay=${ms}|${ms}[vo$i];"
  AMIX+="[vo$i]"
done
AFC+="${AMIX}amix=inputs=5:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,apad,atrim=0:$(echo "$VDUR + $END" | bc)[a]"

ffmpeg -v error -y -i src/video.mp4 -i src/affiche.jpg \
  $(printf -- "-i %s " "${VO_FILES[@]}") \
  -filter_complex "$FC;$AFC" -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 19 -profile:v high -pix_fmt yuv420p \
  -c:a aac -b:a 160k -ar 48000 -movflags +faststart \
  out/pub_incell_vs_soft_oled_voix_${VOIX}.mp4
echo OK
