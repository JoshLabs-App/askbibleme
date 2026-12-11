import json,subprocess,sys
groups=json.loads(sys.argv[1])
for g in groups:
    b=g[0].split('-')[0]; p=f'units/{b}.units.json'; J=json.load(open(p))
    us=[u for u in J['units'] if u['unit'] in g]; assert len(us)==len(g),g
    name=g[0].replace('-u','-m'); off=us[0]['offset']; dur=round(sum(u['dur'] for u in us),2)
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','s16le','-ar','16000','-ac','1','-ss',str(off),'-to',str(off+dur),'-i',f'wav16/{b}.s16','-c:a','flac',f'units/{name}.flac'],check=True)
    items=sum((json.load(open(f'units/{u["unit"]}.txt.json')) for u in us),[])
    json.dump(items,open(f'units/{name}.txt.json','w'),ensure_ascii=False)
    i=J['units'].index(us[0]); J['units']=[u for u in J['units'] if u['unit'] not in g]
    J['units'].insert(i,dict(unit=name,offset=off,dur=dur,chapters=sum((u['chapters'] for u in us),[]),merged=g))
    json.dump(J,open(p,'w'),ensure_ascii=False,indent=1); print(name,dur)
