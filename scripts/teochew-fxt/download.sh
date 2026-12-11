#!/bin/zsh
cd ~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang
for i in 1 2 3 4 5 6 7 8; do
  yt-dlp --no-update -f ba -a urls.txt -o 'raw/%(id)s.%(ext)s' --write-info-json --download-archive raw/archive.txt \
    --retries 20 --fragment-retries 20 --continue --no-overwrites --sleep-requests 1 --ignore-errors >> dl.log 2>&1
  n=$(wc -l < raw/archive.txt 2>/dev/null || echo 0)
  echo "pass $i done: $n archived" >> dl.log
  [ "$n" -ge 66 ] && break
  sleep 60
done
echo ALLDONE >> dl.log
