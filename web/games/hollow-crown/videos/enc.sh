#!/bin/sh
# $1 = cutscene id. VP9, good quality, two threads.
ffmpeg -y -loglevel error -framerate 20 -i frames_$1/%05d.jpg -c:v libvpx-vp9 -b:v 0 -crf 30 -deadline good -cpu-used 4 -row-mt 1 -threads 2 -pix_fmt yuv420p hollow-crown-$1.webm && ls -la hollow-crown-$1.webm
