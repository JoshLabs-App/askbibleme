#!/bin/zsh
W=~/Desktop/APP/00AIMODEL/teochew-tts/fuxingtang/work; cd $W
touch sent.txt
started=0
while true; do
  python3 make_units.py >> pipe.log 2>&1
  new=()
  for f in units/*.flac units/*.txt.json; do grep -qxF "$f" sent.txt || new+=$f; done
  if (( ${#new} )); then scp -q $new win2:fxt/units/ && printf '%s\n' $new >> sent.txt; echo "sent ${#new}" >> pipe.log; fi
  if (( !started )); then ssh win2 'schtasks /create /tn fxt_align /tr "%USERPROFILE%\fxt\align.bat" /sc once /st 23:59 /f >nul & schtasks /run /tn fxt_align' >> pipe.log 2>&1; started=1; fi
  nb=$(ls units/*.units.json | wc -l)
  if [ $nb -ge 66 ]; then ssh win2 'type nul > %USERPROFILE%\fxt\ALLSENT'; echo PIPEDONE >> pipe.log; break; fi
  grep -q ALLDONE ../dl.log && [ $nb -lt 66 ] && { echo "dl done but only $nb books" >> pipe.log; }
  sleep 60
done
